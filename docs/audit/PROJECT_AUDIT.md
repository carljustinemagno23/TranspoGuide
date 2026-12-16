# TranspoGuide Antique — Project Audit (Phase 1)

- Audit date: 2026-12-15
- Inspected remote: `carljustinemagno23/TranspoGuide`
- Baseline: `feature/phase-4-chatbot` at `537002f` (includes Phase 2 `331105f` and Phase 3 `f79e55d`)
- Method: read the repository, ran `npm install`, `npm run lint`, `npm test`, `npm run build` on the Phase 4 branch

## 1. Repository and Git state

| Ref | Commit | Notes |
|---|---|---|
| `main` | `a77e312` | Base app only. No phase work. |
| `dev` | `a77e312` | Same as `main`. Phases 2–4 are NOT in `dev`. |
| `feature/phase-2-data-foundation` | `331105f` | Parent `a77e312`. Unmerged. |
| `feature/phase-3-route-finder` | `f79e55d` | Parent `331105f`. Unmerged. |
| `feature/phase-4-chatbot` | `537002f` | Parent `f79e55d`. Unmerged. |
| `feature/phase-5-map` | `8b2b19b` | Parent `537002f`. Map feature, not the Phase 5 data work in the master prompt. Unmerged. |
| `chore/netlify-deploy` | `fd9e0b7` | Merged into `main` at `a77e312`. |

- There are no pull requests.
- All phase branches form one stack on `main`. `dev` is behind the stack.
- The repository `AGENTS.md` says `main` is the only long-lived branch and UI work is on hold. The master prompt says `dev` is the integration branch and asks for UI work. The owner confirmed the master prompt wins.
- The repository owner performs every merge. No agent merges or force-pushes.

## 2. Architecture assessment

| Area | Finding | Severity |
|---|---|---|
| Separation of concerns | Pages, components, services, schemas, types and data are separated cleanly. Business logic sits in `src/services/*`. | OK |
| Data access | `databaseService.ts` validates the full dataset at module load and throws `DatasetValidationError` on broken data. | OK |
| Runtime validation | Zod schemas in `src/schemas/databaseSchemas.ts` cover every dataset. Relational checks live in `validationService.ts`. | OK |
| Duplicate logic | Statistics live in `statisticsService.ts`. Route matching lives in `routeFinderService.ts` and is reused by the chatbot. | OK |
| Routing | No URL router. `App.tsx` holds `activePage` in React state. No back/forward, refresh or direct links. | High |
| Chat context | `processChatbotQuery(text, language)` has no context argument. Follow-ups cannot reuse the previous origin and destination. | High |
| Chat history | `ChatbotModal.tsx` writes all messages to `localStorage` with no size limit. No message timestamps. | Medium |
| Verification states | Schema v2 has `Verified`, `Pending verification`, `Unverified`, `Outdated`, `Not applicable`. `Rejected` and `Needs re-verification` are missing. | Medium |
| Dependencies | `zod` is used for runtime validation. `@google/genai`, `express` and `dotenv` look unused by the deterministic chatbot. | Low |
| Docs layout | Docs use flat names (`docs/CHATBOT.md`, `docs/ROUTE_FINDER.md`). The prompt asks for subfolders. | Low |
| UI design | Clean, responsive Tailwind interface. No big redesign needed. Big redesigns need an approved design artifact first. | Info |

## 3. Feature assessment

| Feature | State | Evidence |
|---|---|---|
| 18 municipalities in search | Implemented | Selects group all 18 municipalities by zone |
| Transportation search | Implemented | `searchService.ts`, `GlobalSearchBar.tsx` |
| Direct routes | Implemented | `routeFinderService.searchRoutes` |
| Transfer routes | Partially implemented | Two legs only |
| Route directions | Implemented | One-way records never mirrored; intra-municipality ferry preserved |
| Fare information | Implemented, honest about gaps | 0 verified fares, 0 numeric amounts |
| Schedule information | Implemented, honest about gaps | 1 verified schedule, 0 structured departure arrays |
| Municipality information | Implemented | `MunicipalitiesPage.tsx` |
| Chatbot | Implemented | 15 intents, deterministic modules, `docs/CHATBOT.md` |
| Language handling | Implemented | English, Filipino, Kinaray-a, typos and mixed language |
| Chatbot follow-up context | Missing | No context parameter in engine or modal |
| Navigation | State only | `App.tsx` uses `useState`; no router |
| Mobile responsiveness | Implemented | Tailwind responsive classes |
| Error handling | Implemented | Validation, error panel, empty states, honest unavailable text |
| Phase 2 data foundation | Implemented | Schema v2, Zod, triple verification, 40 data tests |
| Phase 5 data completeness report | Missing | No report and no completeness script |
| Phase 6 URL search state | Missing | No URL or History API usage |
| Phase 7 chat history cap and timestamps | Missing | No cap, no timestamp field |

## 4. Previously reported issues — current status

| Issue | Status | Evidence |
|---|---|---|
| Incorrect verified-data statistics | Fixed in Phase 2 | `statisticsService.ts` derives counts from records; tests recount manually |
| Missing verified fares | Still open (real data gap) | 0 verified fares; no fare record has an amount |
| Missing verified schedules | Still open (real data gap) | 1 verified schedule; structured times are empty |
| Missing route information | Still open (real data gap) | 0 routes with distance, duration, geometry or coordinates |
| Incomplete direction records | Honest | Every route declares a direction; 0 bidirectional; returns need records |
| Missing runtime validation | Fixed in Phase 2 | Zod and relational validation at load, plus `npm run validate:data` |
| Static data weaknesses | Partly fixed | Data-driven availability; demo records excluded from production |
| Missing URL navigation | Still open | No router or History API usage |
| Hardcoded transportation availability | Fixed in Phase 2 | Availability comes from route records |
| Unbounded chatbot history | Still open | `localStorage` write has no cap |
| Incomplete tests | Improved | 129 tests pass on Phase 4 |
| Missing documentation | Partly fixed | Phase 2–4 docs exist; Phase 5–7 docs and folders do not |

## 5. Data quality

- 18 municipalities, 6 transportation types, 22 routes (21 production + 1 demo).
- Verified corridors: 15. Verified operational details: 0. Verified tariffs: 0. Verified schedules: 1.
- 16 of 21 production routes start in San Jose de Buenavista. Coverage is uneven.
- 8 terminals in 5 municipalities; 13 municipalities have no terminal record.
- All coordinates, barangays, distance, travel time, geometry and structured contacts are `null`.
- Fares are legacy prose only. No numeric amount exists. This is accurate and must not be filled by guesswork.

## 6. Security and privacy

| Finding | Severity |
|---|---|
| No secrets in the repository. | OK |
| No authentication or user accounts. | OK |
| No unsafe HTML rendering found in source. | OK |
| Chat history in `localStorage` has no cap and never expires. | Medium |
| `@google/genai` is declared but not used by the deterministic engine. | Low |

## 7. Performance

- Production build succeeds in about 1.7 s. Vite warns about a chunk larger than 500 kB.
- Chatbot computation is local and synchronous with a 320 ms visual delay.
- Route search is synchronous over 22 routes and is fast.
- Image assets are about 1 MB each. Compression can wait; accuracy comes first.

## 8. Testing

- `npm run lint`: pass.
- `npm test`: 129 tests pass, 0 fail (legacy 12, Phase 2 23, Route Finder 43, Phase 4 51).
- `npm run build`: pass.
- Missing coverage: URL search state, chatbot follow-up context, bounded history, data completeness report, new verification states.

## 9. Dependency analysis

- Runtime: React 19, Vite 8, Tailwind 4, lucide-react, motion, zod. Dev: tsx, TypeScript 7.
- `@google/genai`, `express`, `dotenv` appear unused by the deterministic chatbot. Removal is a separate decision for the owner.
- No new dependencies are needed for Phases 5–7.

## 10. Issues by severity

- Critical: none in the Phase 4 code. Checks pass and data is honest.
- High: H1 Phases 2–4 are not in `dev` (process blocker; owner merges). H2 No URL routing. H3 No chatbot follow-up context.
- Medium: M1 Unbounded chat history and no timestamps. M2 Missing `Rejected` and `Needs re-verification` states. M3 Transfers are two legs only. M4 Phase 5–7 docs and data report missing.
- Low: L1 Doc folder layout differs from the prompt. L2 Bundle chunk warning. L3 Unused declared dependencies. L4 Large images.

## 11. Prioritised plan

1. Keep Phase 1 audit and gap matrix in `docs/audit/`.
2. Phase 2 follow-up: add `Rejected` and `Needs re-verification` states with tests. Keep data unchanged.
3. Phase 5: add data completeness service and report generator, generated report and docs under `docs/data/`. Never fill missing values.
4. Phase 6: add URL search state and back/forward support with tests. Keep existing Route Finder behaviour.
5. Phase 7: add bounded chat history, timestamps, follow-up context with switch/reset rules, tests and docs under `docs/chatbot/`.
6. Add remaining docs (`docs/routes/`, `docs/testing/`, `docs/deployment/`) and update `README.md`.
7. After each phase: lint, test, build, report, and stop for owner review. The owner merges.

## 12. Branch strategy used for this work

`dev` does not contain Phases 2–4 and the owner merges by hand. New work is stacked on `feature/phase-4-chatbot` in small branches. Each branch builds on the previous one and is pushed for owner review. Nothing is merged by an agent.
