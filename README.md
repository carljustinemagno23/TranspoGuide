<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# TranspoGuide

Multilingual transportation directory and rule-based FAQ chatbot covering the 18
municipalities of Antique Province, Philippines (English, Filipino, Kinaray-a).

## Run Locally

**Prerequisites:** Node.js 22+

1. Install dependencies:
   `npm install`
2. Run the app:
   `npm run dev` (http://localhost:3000)

No API key is required — the chatbot engine is fully deterministic and runs in
the browser.

## Deploy on Netlify

The site is a static Vite SPA plus one read-only Netlify Function for the data
API (`/api`). `netlify.toml` already sets the build command, output directory,
Node version, SPA fallback, API rewrites, and cache headers.

1. Netlify → **Add new site** → **Import an existing project** → GitHub →
   `carljustinemagno23/TranspoGuide`
2. Leave the detected settings as-is (`netlify.toml` overrides them)
3. **Deploy** — every push to `main` redeploys automatically

Build locally to verify before pushing: `npm run build` (output in `dist/`).

## Data API

The Netlify Function `netlify/functions/api.ts` serves the validated dataset as
read-only JSON at `/api/health`, `/api/municipalities`, `/api/routes`,
`/api/fares`, `/api/schedules` and more. `npm run dev` serves the same `/api`
paths locally. The website still uses its bundled data copy.

See [docs/api/DATA_API.md](docs/api/DATA_API.md) for endpoints and deploy notes.

## Checks

```bash
npm run lint          # TypeScript (strict)
npm run validate:data # Zod + relational validation of every dataset
npm test              # automated data, verification and chatbot tests
npm run build         # production bundle
```

The app validates all datasets at startup. A broken foreign key, duplicate
identifier or malformed record fails loudly instead of rendering an empty card.

## Route Finder

The Routes page searches recorded corridors between any two of the 18
municipalities. It shows direct options and two-leg connecting journeys, applies
transportation-type and verification filters, and labels every missing value
(`Not recorded`, `No fare record`, `No schedule record`) instead of estimating.

The matcher never mirrors a one-way record. Return trips appear only when a
corridor is explicitly recorded as bidirectional (none are today), and transfer
totals are summed only when both fares are verified.

- [Route Finder rules](docs/ROUTE_FINDER.md)
- [Interactive design preview](docs/preview/route-finder-preview.html)
- Tests: `src/tests/routeFinder.test.ts` (43 tests)

## Chatbot

The chatbot answers route, fare, schedule, vehicle-type, terminal, boarding,
destination, travel-time, alternative-route and general questions in English,
Filipino and Kinaray-a. It is a deterministic rule-based engine: predefined
intents, a keyword/synonym dictionary, typo-tolerant phrase matching,
predefined multilingual templates and the same Route Finder data layer as the
Routes page. It never calls an LLM or external AI service, and it explicitly
labels unverified or missing records instead of inventing routes, fares or
times. Kinaray-a responses are community drafts awaiting native-speaker review.

- [Chatbot rules, intent catalog and testing report](docs/CHATBOT.md)
- Tests: `src/tests/phase4Chatbot.test.ts` (46 tests)

## Data model

Datasets live in `src/data/*.json` and follow **schema v2**, which records three
independent verification dimensions (corridor, operational, tariff) instead of a
single "Verified" badge. See:

- [Schema v2](docs/SCHEMA_V2.md)
- [Verification rules](docs/VERIFICATION.md)
- [Validation](docs/VALIDATION.md)
- [Migration process](docs/MIGRATION.md)
- [Geographic data collection](docs/DATA_COLLECTION.md)
- [Known gaps](docs/known-gaps.md)

No transportation fact, coordinate or contact detail in this repository is
invented. Unknown values are `null` and are tracked in
`docs/known-gaps.md`.


## Phase 5–7 additions

- Data completeness: `npm run report:data` regenerates `docs/data/DATA_COMPLETENESS_REPORT.md` from the shipped datasets.
- Route Finder search state is kept in the URL (`origin`, `destination`, `type`, filter flags).
- Chatbot follow-ups reuse the remembered origin and destination; chat history is capped at 40 messages and messages show a timestamp.

Docs:

- [Project audit](docs/audit/PROJECT_AUDIT.md) and [gap matrix](docs/audit/GAP_MATRIX.md)
- [Data schema](docs/data/DATA_SCHEMA.md), [verification guide](docs/data/VERIFICATION_GUIDE.md), [completeness report](docs/data/DATA_COMPLETENESS_REPORT.md)
- [Route engine](docs/routes/ROUTE_ENGINE.md) and [Route Finder](docs/routes/ROUTE_FINDER.md)
- [Chatbot architecture](docs/chatbot/CHATBOT_ARCHITECTURE.md) and [chatbot improvements](docs/chatbot/CHATBOT_IMPROVEMENTS.md)
- [Testing guide](docs/testing/TESTING_GUIDE.md) and [deployment guide](docs/deployment/DEPLOYMENT_GUIDE.md)
