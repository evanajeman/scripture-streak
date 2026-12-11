# Scripture Streak

An independent React + Vite scripture-reading app.

## Run locally

1. Install Node.js 20 or newer.
2. Clone this repository.
3. Run `npm install`, then `npm run dev`.

For the full app locally, create a local `.env` file from `.env.example` and fill in the required values. Run `npx vercel dev` to use the server-side quiz endpoint. Do not commit `.env`. Build the frontend with `npm run build`.

## Current implementation

- Home screen with current streak and total reading days.
- Book of Mormon, Old Testament, and New Testament book catalogs.
- Four-verse reading sections and verse selection (up to four verses).
- Book of Mormon 1920 edition chapter text loaded from the Book of Mormon Editions Project, sourced from BYU OpenScripture.
- King James Version chapter text loaded from bible-api.com.
- Meaning-based multiple-choice quiz: one question per selected verse, four options, explanations, scoring, and retry of missed questions.
- Reading place and daily streak tracking stored locally when signed out, with merge-and-sync to the signed-in user account.

## Configure quiz generation

The meaning quiz uses the OpenAI API from a server-side Vercel function at `/api/quiz`.

1. Create an API key with an adult's help if needed.
2. Add `OPENAI_API_KEY` to Vercel's **server-side** Environment Variables.
3. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` for server-side session validation, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser. Follow [SUPABASE-SETUP.md](./SUPABASE-SETUP.md).
4. Optionally set `OPENAI_MODEL` (defaults to `gpt-4o-mini`).
5. Redeploy.

Never put the key in frontend code, a `VITE_*` variable, or a committed file. Generated questions can still make mistakes; compare answers with the verse.

## Accounts, cloud sync, and friends

Account registration/login, cloud progress sync, friend search/requests, and in-app reading reminders are implemented using Supabase. Follow [SUPABASE-SETUP.md](./SUPABASE-SETUP.md) and run [supabase/schema.sql](./supabase/schema.sql) before enabling these features. Friend reminders have a server-enforced 12-hour cooldown. There is no direct messaging, public email, or location sharing.

Automated tests and complete end-to-end verification remain outstanding.

## Data and privacy

When signed out, reading progress is stored only in this browser's local storage and can be erased by clearing browser data. When signed in and Supabase is configured, progress syncs to the account. Friend discovery exposes only usernames and display names; there is no direct messaging, public email, or location sharing.

## Scripture data attribution

See [SCRIPTURE-DATA.md](./SCRIPTURE-DATA.md). The Book of Mormon 1920 text is fetched from the upstream Book of Mormon Editions Project, which credits BYU OpenScripture. The KJV text is fetched from bible-api.com.
