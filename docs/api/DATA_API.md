# Data API

TranspoGuide exposes a small, read-only JSON API through one Netlify Function:
`netlify/functions/api.ts`. It reads the same validated dataset that the
website uses. It does not add, estimate or change any record.

- Endpoint root: `/api`
- Methods: `GET` and `OPTIONS` only. Write methods return `405`.
- Sample/demo records (`is_sample_demo: true`) are excluded.
- Errors use `{ "error": "...", "message": "..." }`.

## Endpoints

| Method and path | Query parameters | Returns |
|---|---|---|
| `GET /api` or `GET /api/health` | none | Dataset version, validation status and record counts |
| `GET /api/municipalities` | `zone` (optional) | All 18 municipalities, or one zone |
| `GET /api/municipalities/:id` | none | One municipality with its routes, terminals, FAQs, available types and source; `404` if unknown |
| `GET /api/transportation-types` | none | Transportation types |
| `GET /api/operators` | none | Operators with their verification status |
| `GET /api/routes` | `origin`, `destination`, `type` (all optional) | Production routes, enriched with origin, destination, type, operator, schedule, fare and source |
| `GET /api/routes/:id` | none | One enriched route; `404` if unknown |
| `GET /api/fares` | `route_id` (optional) | Production fare records |
| `GET /api/schedules` | `route_id` (optional) | Production schedule records |
| `GET /api/terminals` | `municipality_id` (optional) | Production terminal records |

List responses use `{ "count": <number>, "data": [...] }`. Single-record
responses use `{ "data": {...} }`.

When both `origin` and `destination` are given, `/api/routes` applies the same
direction rule as the Route Finder: a reverse trip appears only when the record
declares `direction: "bidirectional"`. Missing fields stay `null` or empty and
are never filled with estimates.

## Example

```bash
curl "https://<your-site>.netlify.app/api/routes?origin=MUN-12&destination=MUN-06"
curl "https://<your-site>.netlify.app/api/fares?route_id=RTE-SJB-CUL-BUS"
```

## Local use

`npm run dev` serves the same function under `/api` through a small Vite
middleware, so local URLs match production:

```bash
npm run dev
curl http://127.0.0.1:3000/api/health
```

The Vite preview server (`npm run preview`) does not run the function. Use
`npm run dev` or `npx netlify dev`.

## Deploy notes

- `netlify.toml` rewrites `/api` and `/api/*` to `/.netlify/functions/api`
  before the SPA fallback rule. Redirect rules are checked top to bottom.
- The data is bundled from `src/data/*.json` at deploy time. To change routes,
  fares or schedules, edit those files, run `npm run validate:data`, and
  redeploy. No site rebuild is needed just to call the API, but a deploy is
  required for data changes to appear. Live edits without a deploy would need
  a separate data store.
- No environment variables, tokens or extra packages are required.
- The website itself still reads the bundled copy of the data. It does not
  call `/api` yet, so a deploy is needed for website changes too.

## Tests

`src/tests/dataApi.test.ts` calls the function handler directly and checks
status codes, counts, filtering, the rewrite path and error cases. It runs as
part of `npm test`.
