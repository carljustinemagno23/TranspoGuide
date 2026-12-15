# TranspoGuide Antique — Testing Guide

## Commands

| Command | Purpose |
|---|---|
| `npm run lint` | Strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Automated tests with `node:test` via `tsx` |
| `npm run validate:data` | Zod and relational validation of every dataset |
| `npm run report:data` | Regenerate `docs/data/DATA_COMPLETENESS_REPORT.md` |
| `npm run build` | Production Vite bundle |

Run all of them before pushing.

## Test files

| File | Coverage |
|---|---|
| `src/tests/chatbotAndDb.test.ts` | Legacy chatbot and database behaviour (12 tests) |
| `src/tests/phase2.test.ts` | Schema validation, foreign keys, verification dimensions, statistics, demo separation, direction, missing data, coordinates, verification workflow states |
| `src/tests/phase5Data.test.ts` | Data completeness inventory, missing-field coverage, source counts, report determinism |
| `src/tests/phase6RouteUrl.test.ts` | Route Finder URL state serialisation, parsing, defaults, partial state |
| `src/tests/routeFinder.test.ts` | Route validation, direct routes, transfers, filters, missing-data honesty, all 324 ordered municipality pairs |
| `src/tests/chatbotAndDb.test.ts`, `src/tests/phase4Chatbot.test.ts` | Intent catalogue, language detection, English/Filipino/Kinaray-a answers, honesty rules |
| `src/tests/phase7Chatbot.test.ts` | Follow-up context, context switching and reset, Kinaray-a follow-up, bounded history |

Fixtures live in `src/tests/fixtures/datasetFixture.ts`.

## Rules

- Tests must not weaken assertions or skip failures.
- Tests never assert invented transportation facts.
- Demo records must stay excluded from production counts and search results.
- Unverified fares must never be rendered as a peso amount.
- Every new data field should add validation and a missing-value test.
- Run `npm run report:data` after dataset changes and commit the regenerated report.

## Manual checks

- Start the app with `npm run dev` (port 3000).
- Routes page: run a search, refresh the page, use Back and Forward, copy the URL into a new tab, clear the search.
- Chatbot: ask "How can I travel from San Jose to Sibalom?", then "How much is the fare?", then "What is the schedule?", then "Hello!" (context must clear). Reload the page and confirm the last 40 messages and context restore.
- Check mobile width around 360 px and a tablet width around 820 px.
