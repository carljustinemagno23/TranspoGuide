# TranspoGuide — Phase 8.0 Integration Audit

- Audit date: 2026-12-16
- Inspected branch: `feature/data-api` at `5ca5b6a` (latest integrated tip)
- Base for audit: `feature/data-api` (contains Phase 1–7 + read-only data API)
- Method: read repository, ran `npm install`, `npm run lint`, `npm run validate:data`, `npm test`, `npm run build`

## 1. Repository and Git state

| Ref | Commit | Notes |
|---|---|---|
| `main` | `a77e312` | Base app only. No phase work merged. |
| `dev` | `a77e312` | Same as `main`. Phases 1–7 are NOT in `dev`. |
| `feature/phase-2-data-foundation` | `331105f` | Parent `a77e312`. Unmerged. |
| `feature/phase-3-route-finder` | `f79e55d` | Parent `331105f`. Unmerged. |
| `feature/phase-4-chatbot` | `537002f` | Parent `f79e55d`. Unmerged. |
| `feature/phase-5-map` | `8b2b19b` | Parent `537002f`. Map feature. Unmerged. |
| `feature/phase-5-data-completeness` | `ac06f48` | Parent `20fb058`. Unmerged. |
| `feature/phase-6-route-finder` | `dfd89be` | Parent `ac06f48`. Unmerged. |
| `feature/phase-7-chatbot` | `4096bf8` | Parent `dfd89be`. Unmerged. |
| `feature/route-finder-autocomplete` | `123e85d` | Parent `4096bf8`. Unmerged. |
| `feature/data-api` | `5ca5b6a` | Parent `123e85d`. Read-only Netlify Function API. Unmerged. |

Findings:
- `dev` equals `main` and is behind the phase stack. The Phase 8 instruction "branches originate from `dev`" cannot be followed as written without losing Phases 1–7.
- The repository `AGENTS.md` says `main` is the only long-lived branch and work branches are cut from `main`. Phase branches in this repo stack on `main` (each parent is the previous phase commit). This matches the established pattern.
- Recommendation: cut Phase 8 branches from `feature/data-api` (latest integrated tip) so Phases 1–7 and the data API are preserved. Report this to the owner before merging.
- No agent merges, force-pushes or history rewrites. Owner merges by hand.

## 2. Architecture assessment

| Area | Finding | Severity |
|---|---|---|
| Frontend framework | React 19 + Vite 8 + Tailwind 4, TypeScript strict via `tsc --noEmit`. | OK |
| Routing | No router. `App.tsx` holds `activePage` in state. URL query state exists for route finder only (`routeUrlState.ts`). | Medium |
| Data access | `databaseService.ts` validates the full dataset at module load and throws `DatasetValidationError` on broken data. Data is bundled JSON. | OK |
| Runtime validation | Zod schemas in `src/schemas/databaseSchemas.ts` cover every dataset. Relational checks in `validationService.ts`. | OK |
| Statistics | Derived from records in `statisticsService.ts`. | OK |
| Route matching | `routeFinderService.ts` + `routeMatchesQuery` in `databaseService.ts`. Direction-aware. | OK |
| Chatbot | Deterministic, trilingual (en/fil/kar), 15 intents, bounded context added in Phase 7. | OK |
| Separation of concerns | Pages, components, services, schemas, types, data separated. | OK |
| Backend | One read-only Netlify Function (`netlify/functions/api.ts`) serving bundled JSON. No database. | Gap |
| Authentication | None. No login, roles, sessions. | Gap |
| Realtime | None. | Gap |
| Passenger reporting | None. | Gap |
| Service alerts | None. | Gap |
| Verification dashboard | None. About page shows verification info only. | Gap |
| Map | Exists only on unmerged `feature/phase-5-map` branch (`MapPage`, `MapCanvas`, `mapService`). Not in `feature/data-api`. | Gap |
| Dependencies | `zod`, `react`, `react-dom`, `vite`, `tailwindcss`, `lucide-react`, `motion`. `@google/genai`, `express`, `dotenv` present but unused by deterministic app. | Low |

## 3. Actual database and data structures

There is no database. Data lives in JSON files under `src/data/` and is validated at load.

| File | Purpose |
|---|---|
| `src/data/municipalities.json` | 18 municipalities of Antique |
| `src/data/transportationTypes.json` | 6 transportation types |
| `src/data/transportRecords.json` | operators, routes, schedules, fares, terminals |
| `src/data/faqs.json` | 14 FAQs (trilingual) |
| `src/data/dataSources.json` | 5 registered sources |
| `src/data/datasetVersion.json` | schema version marker (v2) |

Core types (see `src/types/database.ts`):
- `Municipality`, `TransportationType`, `Operator`, `RouteRecord`, `FareRecord`, `TransportationSchedule`, `TerminalRecord`, `FAQRecord`, `DataSource`, `DatasetVersion`.
- `RouteRecord` carries direction, stops, distance_km, travel_time_min, coordinates (nullable), geometry (nullable), 3-dimension verification.
- `RouteVerification` = corridor / operational / tariff, each with status + evidence (source_id, notes, verified_by, verified_on).
- `VerificationState` includes Verified, Pending verification, Unverified, Outdated, Rejected, Needs re-verification, Not applicable.

Counts (from `npm run validate:data`, 2026-12-16):
- municipalities = 18
- transportationTypes = 6
- operators = 7 (1 demo)
- routes = 22 (21 production + 1 demo)
- schedules = 6
- fares = 4
- terminals = 8
- faqs = 14
- dataSources = 5
- Errors: 0, Warnings: 0

Verified counts (from known-gaps and statistics): verified corridors 15, verified operational 0, verified tariffs 0, verified schedules 1, terminals 8 (3 verified), coordinates present 0.

## 4. Existing Netlify Functions

One function: `netlify/functions/api.ts` (v2 Web Request/Response).
- Read-only. GET and OPTIONS only. Other methods return 405 with `Allow: GET, OPTIONS`.
- Endpoints: `/api` (index), `/api/health`, `/api/municipalities` (`?zone=`), `/api/municipalities/:id`, `/api/transportation-types`, `/api/operators`, `/api/routes` (`?origin=&destination=&type=`), `/api/routes/:id`, `/api/fares` (`?route_id=`), `/api/schedules` (`?route_id=`), `/api/terminals` (`?municipality_id=`).
- Excludes sample/demo records. Responses: lists `{count, data}`, single `{data}`, errors `{error, message}`. CORS `*`.
- Imports `src/services/databaseService`, so it bundles the JSON data at deploy time.
- Dev: Vite middleware in `vite.config.ts` serves `/api` locally. `npm run preview` does NOT run it.
- `netlify.toml` rewrites `/api` and `/api/*` to `/.netlify/functions/api` before the SPA fallback, `force = true`.
- Tests: `src/tests/dataApi.test.ts` (7 tests), part of `npm test`.

Limits:
- Data changes need a redeploy (data is bundled at build).
- No live edits, no auth, no writes, no realtime.
- Frontend does not call `/api`; it still reads bundled JSON.
- Not tested on a live Netlify deploy (no CLI/login used).

## 5. Feature assessment (Phase 1–7)

| Feature | State | Evidence |
|---|---|---|
| 18 municipalities | Implemented | `municipalities.json`, selects group by zone |
| Transportation search | Implemented | `searchService.ts`, `GlobalSearchBar.tsx` |
| Direct routes | Implemented | `routeFinderService.searchRoutes` |
| Transfer routes (2 legs) | Implemented | `routeFinderService` |
| Route directions | Implemented | explicit direction; no implicit reverse |
| Fare information | Implemented, honest gaps | 0 verified fares, 0 numeric amounts |
| Schedule information | Implemented, honest gaps | 1 verified schedule, 0 structured departure arrays |
| Municipality details | Implemented | `getMunicipalityDetails` |
| Chatbot | Implemented | 15 intents, trilingual, bounded context/history |
| Language handling | Implemented | en/fil/kar, typos, mixed language |
| URL search state | Implemented | `routeUrlState.ts`, back/forward |
| Municipality autocomplete | Implemented | `MunicipalityCombobox.tsx` |
| Shareable route detail links | Implemented | `?route=...` |
| Verification display | Implemented | 3 independent dimensions |
| Mobile responsiveness | Implemented | Tailwind responsive classes |
| Error handling / empty states | Implemented | validation, error panel, honest unavailable text |
| Data validation | Implemented | Zod + relational + `npm run validate:data` |
| Data completeness report | Implemented | `dataCompletenessService.ts`, `scripts/data-completeness-report.ts` |
| Map | Not in this branch | unmerged `feature/phase-5-map` |
| Verification dashboard | Not implemented | About page only |
| Service alerts | Not implemented | none |
| Passenger reporting | Not implemented | none |
| Authentication / roles | Not implemented | none |
| Realtime | Not implemented | none |
| Supabase | Not implemented | none |

## 6. Missing functionality and risks for Phase 8

Supabase integration (Phase 8.1–8.8) requires:
- Environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in frontend; service-role key only in Netlify Functions/server, never in frontend.
- Database schema: municipalities, transportation types, operators, routes, route stops, terminals, fares, schedules, verification records, user profiles, passenger reports, service alerts, audit logs. Must preserve existing records; no fabricated data.
- Version-controlled SQL migrations.
- Authentication with roles: administrator, reviewer, public passenger. RLS policies. No frontend-only role checks.
- Verification workflow: independent statuses, source attribution, verified-by, last-verified timestamps, re-verification, expiration/freshness, reviewer approval, audit history. Passenger reports must never auto-change verified records.
- Realtime subscriptions for route availability, fares, schedules, service alerts, verification status, dashboard; with cleanup and reconnection.
- Passenger reporting: incorrect fare, schedule correction, route availability, suspended service, other corrections; enters review queue.
- Frontend integration into Route Finder, route details, chatbot, map, verification dashboard, service alerts, passenger reporting.
- Netlify production deployment verification.

Risks:
- Base branch confusion: `dev` == `main` and lacks phases. Cutting from `dev`/`main` would discard Phase 1–7. (See section 1.)
- Map feature lives on an unmerged branch. Phase 8 integration of "Interactive Antique map" depends on merging it first (owner decision).
- No verification dashboard or service alerts exist yet; Phase 8 must build them, but AGENTS.md says UI work is on hold. Owner approval needed before UI.
- Data is read-only bundled JSON. Moving to Supabase means migrating data without inventing values and keeping nulls.
- RLS must be enforced server-side; frontend role checks alone are unsafe.
- Realtime subscription cleanup matters for mobile browsers.
- Offline/connection-failure behavior must be preserved (app currently works offline).
- Must not overwrite existing Supabase projects or data.
- Must not deploy to production without owner approval.

## 7. Phase 8 implementation plan (proposed, pending owner approval)

Phase 8.0 (this audit) — inspection only. No code changes.
Phase 8.1 — Supabase connection: env vars, client setup, documentation.
Phase 8.2 — Database foundation: SQL migrations for all required tables; preserve existing records; no fabricated data.
Phase 8.3 — Authentication and security: Supabase Auth, roles, RLS.
Phase 8.4 — Live verification: workflow, approval, audit history.
Phase 8.5 — Realtime updates.
Phase 8.6 — Passenger reporting + review queue.
Phase 8.7 — Frontend integration (Route Finder, details, chatbot, map, dashboard, alerts, reporting).
Phase 8.8 — Netlify production deployment verification.

Each subphase delivers: summary, files created/modified, migrations, security, tests, limitations, commit hash, branch/push status.

## 8. Security considerations (current state)

- No secrets in repo. `.env*` gitignored except `.env.example`. `.env.example` has only `GEMINI_API_KEY` and `APP_URL` (no Supabase vars yet).
- No authentication exists. Any Phase 8 role check must be enforced via Supabase RLS, not frontend-only.
- Netlify Function is read-only and exposes only bundled JSON; no PII.
- Validation runs at load; broken data fails loudly.
- No service-role key may be exposed to frontend.

## 9. Tests executed and results (baseline on feature/data-api)

- `npm run lint` (`tsc --noEmit`): 0 errors.
- `npm run validate:data`: 0 errors, 0 warnings.
- `npm test`: 170 tests, 36 suites, all pass.
- `npm run build`: success; one pre-existing warning (chunk > 500 kB). Output `dist/`.

## 10. Known limitations (current)

- `dev` == `main` and lacks Phases 1–7. (See section 1.)
- Map feature unmerged (`feature/phase-5-map`).
- No verification dashboard, service alerts, passenger reporting, auth, realtime, Supabase.
- Data is bundled JSON; live edits need redeploy or a data store.
- Frontend does not call `/api`.
- No live Netlify deploy tested for the API.
- Coordinates, verified fares, verified schedules, structured contacts are missing (real data gaps, not bugs).

## 11. Decisions required from owner before Phase 8.1

1. Confirm base branch for Phase 8: recommend `feature/data-api` (preserves phases). If owner prefers `main`/`dev`, phases must be merged first.
2. Confirm whether to merge `feature/phase-5-map` before Phase 8 so the "Interactive Antique map" integration can proceed.
3. Confirm whether UI work (dashboard, alerts, reporting forms) is in scope now, given AGENTS.md says UI work is on hold.
4. Confirm Supabase project: use an existing project or create a new one. Do not overwrite existing projects or data. Phase 8.1 needs the project URL and publishable key.
5. Confirm reviewer/admin role model and who holds those roles.

Phase 8.1 will not start until the owner reviews and approves this audit.
