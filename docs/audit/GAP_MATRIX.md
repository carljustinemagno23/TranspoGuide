# TranspoGuide Antique — Gap Matrix (Phases 1–7)

Baseline: `feature/phase-4-chatbot` at `537002f` (includes Phase 2 and Phase 3).
Status values: Implemented correctly · Implemented but defective · Partially implemented · Missing · Optional enhancement.

| ID | Phase | Gap | Severity | Existing Code | Required Action |
|---|---|---|---|---|---|
| G-01 | 1 | No `docs/audit/PROJECT_AUDIT.md` | High | None | Add audit document (done on this branch) |
| G-02 | 1 | No gap matrix | Medium | None | Add gap matrix (done on this branch) |
| G-03 | 2 | Verification states lack `Rejected` and `Needs re-verification` | Medium | `src/types/database.ts`, `src/schemas/databaseSchemas.ts` | Add states, keep data unchanged, add tests |
| G-04 | 2 | Duplicate route-record detection beyond duplicate IDs | Low | `validationService.ts` | Review; add only if a real conflict rule is safe |
| G-05 | 2 | Phase 2 not merged to `dev` | High | `feature/phase-2-data-foundation` | Owner merges by hand |
| G-06 | 3 | Phase 3 not merged to `dev` | High | `feature/phase-3-route-finder` | Owner merges by hand |
| G-07 | 3 | Transfers limited to two legs | Medium | `routeFinderService.ts` | Keep two legs unless real data supports more; document limit |
| G-08 | 3 | No URL search state or browser history | High | `RoutesPage.tsx`, `App.tsx` | Add URL query sync, back/forward and tests |
| G-09 | 4 | Phase 4 not merged to `dev` | High | `feature/phase-4-chatbot` | Owner merges by hand |
| G-10 | 4 | No follow-up context (origin/destination memory) | High | `chatbotEngine.ts`, `analyze.ts`, `answers.ts` | Add bounded context with deterministic update rules |
| G-11 | 4 | Unbounded `localStorage` chat history | Medium | `ChatbotModal.tsx` | Cap stored messages, trim on load/save |
| G-12 | 4 | No message timestamps | Medium | `ChatbotModal.tsx` | Add timestamp field and display |
| G-13 | 4 | No `docs/chatbot/CHATBOT_IMPROVEMENTS.md` or architecture doc in required folder | Medium | `docs/CHATBOT.md` | Add required docs |
| G-14 | 5 | No data completeness report | High | `statisticsService.ts`, `docs/known-gaps.md` | Add completeness service, generator and report |
| G-15 | 5 | No `docs/data/` schema and verification guides | Medium | `docs/SCHEMA_V2.md`, `docs/VERIFICATION.md` | Add required docs in `docs/data/` |
| G-16 | 5 | No verification management workflow | Medium | None | Document the protected maintenance workflow; do not expose admin UI |
| G-17 | 5 | Verified fares, schedules, coordinates and terminals missing | High (data) | Datasets | Report as gaps; do not fabricate. Needs fieldwork |
| G-18 | 6 | No origin/destination autocomplete or place search | Medium | Selects in `RoutesPage.tsx` | Improve later; selects cover all 18 municipalities |
| G-19 | 6 | No route detail page or direct link | Medium | Result cards | Add URL state first; detail view optional |
| G-20 | 6 | No `docs/routes/ROUTE_ENGINE.md` | Low | `docs/ROUTE_FINDER.md` | Add doc in required folder |
| G-21 | 7 | Contextual follow-ups not supported | High | `processChatbotQuery` | Done with G-10 |
| G-22 | 7 | No tests for context switching and history bounds | Medium | `src/tests/phase4Chatbot.test.ts` | Add Phase 7 tests |
| G-23 | 7 | No testing and deployment guides in required folders | Low | README | Add docs |
| G-24 | all | No `dev` integration of phases | High | Git branches | Owner merges by hand; agents stack branches |
