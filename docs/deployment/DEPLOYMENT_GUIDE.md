# TranspoGuide Antique — Deployment Guide

## Target

Static Vite single-page app deployed on Netlify with one read-only Netlify Function for the data API (`/api`). No API key is required. The chatbot is deterministic and runs in the browser.

## Local build

```bash
npm install
npm run lint
npm test
npm run validate:data
npm run build
```

Build output goes to `dist/`.

## Netlify

`netlify.toml` sets the build command, publish directory, Node version, SPA fallback and cache headers. It also rewrites `/api` and `/api/*` to `/.netlify/functions/api` before the SPA fallback rule. Netlify picks up the function from `netlify/functions/` automatically. See [the Data API guide](../api/DATA_API.md).

1. Netlify → Add new site → Import an existing project → GitHub → `carljustinemagno23/TranspoGuide`.
2. Keep the detected settings; `netlify.toml` overrides them.
3. Deploy. Pushes to the connected production branch redeploy automatically.

## Environment

- Node.js 22 or newer for local development.
- No `.env` values are required. `.env.example` stays free of secrets.
- Never commit tokens, keys or private contact details.

## Branching and release

- The repository owner manually merges reviewed feature branches.
- No agent merges, force-pushes or rewrites published history.
- Routes URL parameters (`?origin=...&destination=...`) work with the SPA fallback.

## Verification after deploy

1. Open the home page and all navigation tabs.
2. Run a Route Finder search and refresh the URL.
3. Ask the chatbot a route, fare and schedule question.
4. Confirm missing information is labelled, not estimated.
5. Open `https://<your-site>/api/health` and confirm `status` is `ok` and `errors` is `0`.
6. Open `https://<your-site>/api/routes?origin=MUN-12&destination=MUN-06` and confirm routes return.

## Supabase (Phase 8.1)

Set these environment variables in the Netlify site settings (and locally in `.env`):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

For server-side Netlify Functions (later phases):

- `SUPABASE_SERVICE_ROLE_KEY` — server-side only, never in `VITE_*`.

See `docs/supabase/SETUP.md`. When the `VITE_*` variables are missing the app
keeps using its bundled, read-only dataset and makes no Supabase requests.
