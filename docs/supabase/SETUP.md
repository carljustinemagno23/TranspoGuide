# Supabase Setup (Phase 8.1)

TranspoGuide uses Supabase as its backend database and authentication provider.
The frontend connects with the **publishable (anon) key only**.

## Environment variables

Set these in your local `.env` (copy from `.env.example`) and in Netlify:

| Variable | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | Frontend (Vite) and Netlify build | Supabase project URL, e.g. `https://<ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend (Vite) and Netlify build | Publishable (anon) key. Safe for the browser. |
| `SUPABASE_SERVICE_ROLE_KEY` | Netlify Functions only (server-side) | Never expose to frontend or `VITE_*`. Used by later phases. |

Never commit real keys. `.env*` is gitignored except `.env.example`.

## Project

- Use the Singapore project (`ap-southeast-1`).
- Preserve the existing Ireland project. Do not overwrite or delete data.

## Frontend client

`src/services/supabaseClient.ts` reads the two `VITE_*` variables and creates a
client only when both are present. When they are missing the client is `null`
and the app keeps using its bundled, read-only dataset. No Supabase request is
made.

## Security rules

- No service-role key in frontend code or `VITE_*` variables.
- Role checks must be enforced by Supabase Row Level Security (RLS), not by
  frontend code alone (Phase 8.3).
- Public users may view published information and submit reports.
- Admin and Reviewer accounts are assigned by the project owner.

## Verification

1. Copy `.env.example` to `.env` and fill in the Singapore project values.
2. Run `npm run dev`.
3. The app starts normally; Supabase is configured when `isSupabaseConfigured()`
   returns `true`. With no values set, it stays `false` and uses bundled data.

## Migrations (Phase 8.2)

- Schema: `supabase/migrations/0001_initial_schema.sql`
- Seed data: run `npx tsx scripts/migrate-to-supabase.ts` (dry-run by default).
  Add `--apply` to write (prints target URL and requires `APPLY`).
  Requires `SUPABASE_SERVICE_ROLE_KEY`. Use `--sql-out` to generate SQL only.
- A reviewable seed file can be generated with `--sql-out supabase/seed/seed_data.sql`.

See `docs/database/SCHEMA_DESIGN.md` and `docs/database/ROLLBACK.md`.
