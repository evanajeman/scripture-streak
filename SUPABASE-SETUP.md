# Supabase setup (required for accounts, cloud sync, and friends)

1. Create a Supabase project. If you're under 18, do this with a parent or guardian.
2. In Supabase, open **SQL Editor**, paste all of `supabase/schema.sql`, and run it.
3. In Supabase **Project Settings → API**, copy the Project URL and the public anon/publishable key.
4. In your hosting provider's environment variables, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL` (same project URL, for the quiz API)
   - `SUPABASE_ANON_KEY` (same public anon/publishable key, for server-side session validation)
5. Redeploy the app.

The public anon key is intended for browser use only because Row Level Security protects the tables. Never put a Supabase service-role key in frontend code or GitHub.

Email confirmation may be enabled in Supabase Auth. If it is, users must confirm their email before signing in. Configure the allowed redirect URLs for your deployed site.

The app stores only a username and display name in the public profile table. Email addresses stay in Supabase Auth. Friends can send an in-app reminder; there is no direct messaging, public location, or public email.
