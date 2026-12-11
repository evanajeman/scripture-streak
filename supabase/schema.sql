-- Scripture Streak Supabase schema
-- Run this entire file in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,18}$'),
  display_name text not null default '' check (char_length(display_name) <= 32),
  created_at timestamptz not null default now()
);

create table if not exists public.reading_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{"days":[],"places":{}}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.friend_connections (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  constraint no_self_friend check (sender_id <> recipient_id),
  constraint unique_friend_pair unique (sender_id,recipient_id)
);
create index if not exists friend_connections_recipient_idx on public.friend_connections(recipient_id,status);
create index if not exists friend_connections_sender_idx on public.friend_connections(sender_id,status);

create table if not exists public.friend_reminders (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default 'Time to read scripture!' check (char_length(message) <= 80),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint reminder_not_self check (sender_id <> recipient_id)
);
create index if not exists friend_reminders_recipient_idx on public.friend_reminders(recipient_id,created_at desc);

alter table public.profiles enable row level security;
alter table public.reading_progress enable row level security;
alter table public.friend_connections enable row level security;
alter table public.friend_reminders enable row level security;

drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);

drop policy if exists "Users manage own reading progress" on public.reading_progress;
create policy "Users manage own reading progress" on public.reading_progress for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

drop policy if exists "Participants view friend connections" on public.friend_connections;
create policy "Participants view friend connections" on public.friend_connections for select to authenticated using (auth.uid()=sender_id or auth.uid()=recipient_id);
drop policy if exists "Users send friend requests" on public.friend_connections;
create policy "Users send friend requests" on public.friend_connections for insert to authenticated with check (auth.uid()=sender_id and status='pending');
drop policy if exists "Recipients respond to friend requests" on public.friend_connections;
create policy "Recipients respond to friend requests" on public.friend_connections for update to authenticated using (auth.uid()=recipient_id and status='pending') with check (auth.uid()=recipient_id and status in ('accepted','declined'));
drop policy if exists "Participants remove connections" on public.friend_connections;
create policy "Participants remove connections" on public.friend_connections for delete to authenticated using (auth.uid()=sender_id or auth.uid()=recipient_id);

drop policy if exists "Participants read reminders" on public.friend_reminders;
create policy "Participants read reminders" on public.friend_reminders for select to authenticated using (auth.uid()=recipient_id or auth.uid()=sender_id);
drop policy if exists "Recipients mark reminders read" on public.friend_reminders;
create policy "Recipients mark reminders read" on public.friend_reminders for update to authenticated using (auth.uid()=recipient_id) with check (auth.uid()=recipient_id);

-- Create the public profile from signup metadata. The email is never copied to profiles.
create or replace function public.create_scripture_profile()
returns trigger language plpgsql security definer set search_path=public
as $$
declare uname text;
begin
  uname := lower(coalesce(new.raw_user_meta_data->>'username',''));
  if uname !~ '^[a-z0-9_]{3,18}$' then
    raise exception 'A valid username is required (3-18 lowercase letters, numbers, or underscores).';
  end if;
  insert into public.profiles(id,username,display_name)
  values(new.id,uname,left(coalesce(new.raw_user_meta_data->>'display_name',''),32));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_scripture_profile on auth.users;
create trigger on_auth_user_created_scripture_profile
after insert on auth.users for each row execute procedure public.create_scripture_profile();

-- Reminder RPC verifies the accepted friendship and enforces a 12-hour cooldown.
create or replace function public.send_friend_reminder(recipient uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  if recipient=auth.uid() then raise exception 'You cannot remind yourself.'; end if;
  if not exists (
    select 1 from public.friend_connections
    where status='accepted'
      and ((sender_id=auth.uid() and recipient_id=recipient)
        or (sender_id=recipient and recipient_id=auth.uid()))
  ) then raise exception 'You can only remind an accepted friend.'; end if;
  if exists (
    select 1 from public.friend_reminders
    where sender_id=auth.uid() and recipient_id=recipient
      and created_at > now() - interval '12 hours'
  ) then raise exception 'You can send this friend another reminder after 12 hours.'; end if;
  insert into public.friend_reminders(sender_id,recipient_id)
  values(auth.uid(),recipient);
end;
$$;

grant execute on function public.send_friend_reminder(uuid) to authenticated;

-- Prevent clients from changing who a friendship/reminder belongs to.
create or replace function public.protect_social_record_identity()
returns trigger language plpgsql
as $$
begin
  if tg_table_name='friend_connections' then
    if new.sender_id is distinct from old.sender_id
       or new.recipient_id is distinct from old.recipient_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Friend request participants and creation time cannot be changed.';
    end if;
    if old.status <> 'pending' or new.status not in ('accepted','declined') then
      raise exception 'Only a pending request can be accepted or declined.';
    end if;
  elsif tg_table_name='friend_reminders' then
    if new.sender_id is distinct from old.sender_id
       or new.recipient_id is distinct from old.recipient_id
       or new.message is distinct from old.message
       or new.created_at is distinct from old.created_at then
      raise exception 'Reminder details cannot be changed.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_friend_connection_identity on public.friend_connections;
create trigger protect_friend_connection_identity before update on public.friend_connections
for each row execute procedure public.protect_social_record_identity();

drop trigger if exists protect_friend_reminder_identity on public.friend_reminders;
create trigger protect_friend_reminder_identity before update on public.friend_reminders
for each row execute procedure public.protect_social_record_identity();
