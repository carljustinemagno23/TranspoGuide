# Chatbot — Phase 4

Deterministic, rule-based multilingual FAQ assistant for the 18 municipalities of
Antique Province. It answers in **English**, **Filipino** and **Kinaray-a** from
predefined intents, a keyword/synonym dictionary, localized response templates
and the schema v2 datasets. It does **not** use an LLM, NLP model, local
inference, embeddings or any external AI service.

## Contents

- [Module map](#module-map)
- [Intent catalog](#intent-catalog)
- [Keyword and synonym dictionary](#keyword-and-synonym-dictionary)
- [Multilingual response dataset](#multilingual-response-dataset)
- [Matching pipeline and priority rules](#matching-pipeline-and-priority-rules)
- [Database integration and honesty rules](#database-integration-and-honesty-rules)
- [Chatbot UI](#chatbot-ui)
- [Testing report](#testing-report)
- [Known limitations](#known-limitations)

## Module map

| File | Responsibility |
|---|---|
| `src/services/chatbotEngine.ts` | Public façade: `processChatbotQuery`, `SUGGESTED_QUESTIONS`, re-exported helpers and types. Keeps the legacy API used by pages, search and the test suite. |
| `src/services/chatbot/normalize.ts` | `normalizeText`, tokenisation, Levenshtein distance, bounded typo tolerance, `findPhrase` / `containsWord`. |
| `src/services/chatbot/lexicon.ts` | Predefined vocabulary: municipality aliases and misspellings, transportation-type synonyms, named places, out-of-scope places, filler words, language markers. |
| `src/services/chatbot/intents.ts` | Single source of truth for intents: id, priority, labels and example questions in three languages, trigger phrases. |
| `src/services/chatbot/responses.ts` | Every sentence the bot can emit, authored per language (`RESPONSE_TEXT`) plus `template()`. |
| `src/services/chatbot/analyze.ts` | Language detection, entity extraction, direction-aware origin/destination ordering, intent scoring and confidence. |
| `src/services/chatbot/answers.ts` | One handler per intent. Reuses the Phase 3 route finder as the database layer. |
| `src/services/chatbot/types.ts` | Shared `ChatbotResponse`, `StructuredChatbotCard` and follow-up types. |
| `src/components/ChatbotModal.tsx` | Chat interface. |
| `src/tests/phase4Chatbot.test.ts` | Phase 4 automated suite (46 tests). |
| `src/tests/runSuite.ts` | Legacy T01–T12 suite, kept passing unchanged. |

`processChatbotQuery(rawMessage, language)` returns:

```ts
{
  id, language, intent, text,
  matchedFaqId, detectedMunicipalities, detectedTransportTypes,
  structuredCards, terminals, verificationStatus, sourceNote, timestamp,
  confidence, detectedLanguage, answerKind, followUps,
  meta: { direct, transfers, hiddenByFilters }
}
```

## Intent catalog

The catalog lives in `src/services/chatbot/intents.ts`. Priorities break score
ties; higher wins. Unknown input is handled by the separate `fallback` path,
whose id is kept as `fallback` (legacy suite T10 asserts it) and documented here
as the **unknown question** intent.

| Priority | Intent id | Meaning | Example (EN / FIL / KAR) | Answer source |
|---:|---|---|---|---|
| 60 | `greetings` | Hello, good morning, thanks | Hello! / Kumusta! / Mayad nga adlaw! | Guidance template |
| 58 | `help_request` | What the bot can do | What can you do? / Paano ka makakatulong? / Paano ka makabulig? | Guidance template |
| 57 | `travel_time_inquiry` | Trip duration / distance | How long does it take from San Jose to Culasi? | `route.travel_time_min`, `distance_km` (currently `null`) |
| 55 | `fare_inquiry` | Fare / pamasahe / plete | How much is the fare from San Jose to Sibalom? | Fares dataset via route finder |
| 54 | `schedule_inquiry` | Departure times / first and last trip | What time is the first trip to Culasi? | Schedules dataset via route finder |
| 53 | `pickup_location_inquiry` | Boarding / pickup point | Where do I board the bus to Culasi? | Route boarding points |
| 52 | `terminal_location` | Terminal / port / station | Where is the bus terminal in San Jose? | Terminals dataset |
| 51 | `alternative_route_inquiry` | Other routes or ways | Is there an alternative route to Caluya? | Direct + two-leg journeys |
| 45 | `transportation_availability` | Vehicle types and availability | What transportation is available in Tibiao? | Transportation types + recorded routes |
| 44 | `destination_inquiry` | Named attractions / islands | How can I travel to Malalison Island? | Curated FAQ + gateway route |
| 40 | `route_inquiry` | Travel between two municipalities | How do I travel from San Jose to Culasi? | Route finder (direct + transfers) |
| 30 | `travel_instructions` | Step-by-step / transfer wording | What are the steps to reach San Remigio? | Same route handler as `route_inquiry` |
| 20 | `municipality_information` | About one municipality | Tell me about Tibiao. / Tungkol sa Tibiao. | Municipality profile |
| 10 | `general_faq` | General transport FAQ, verification, scope | Are metered taxis available in Antique? | Curated FAQs / verification counts |
| 0 | `fallback` | Unknown question | Where can I rent a helicopter? | Honest fallback template |

Every entry also carries `labels` and `examples` in `en`, `fil` and `kar`.
`GUIDANCE_INTENTS` selects the categories listed in the unknown-question reply.

## Keyword and synonym dictionary

All vocabulary is static and reviewable in `src/services/chatbot/lexicon.ts`
and `src/services/chatbot/intents.ts`.

### Municipalities and aliases

- The 18 municipality names and aliases come from `src/data/municipalities.json`.
- `EXTRA_MUNICIPALITY_PHRASES` adds colloquial spellings and variants, for
  example `sanjose`, `sjb`, `san hose`, `san jose de buena vista` (San Jose de
  Buenavista), `bugason` (Bugasong), `sibalo` / `sibalon` (Sibalom), `hamtik`
  (Hamtic), `valderama` (Valderrama), `aniniy` (Anini-y), `lawa-an` (Laua-an).
- Matching is token-based and word-bounded; short words must match exactly.

### Transportation types

`TYPE_SYNONYMS` extends the dataset aliases per type:

| Type | Example terms |
|---|---|
| Jeepneys | `jeepney`, `jeep`, `jeepny`, `dyip`, `dyipni`, `puj` |
| Public Buses | `bus`, `buses`, `buss`, `ceres`, `coach`, `aircon bus`, `provincial bus` |
| Tricycles | `tricycle`, `trike`, `traycicle`, `traysikol`, `traysikel`, `potpot`, `pedicab` |
| Passenger Vans | `van`, `passenger van`, `commuter van`, `uv express`, `v hire`, `vhire`, `shuttle`, `fx` |
| Taxis | `taxi`, `cab`, `metered taxi`, `meter taxi` |
| Ferries & Water Transport | `ferry`, `boat`, `banca`, `motorbanca`, `pumpboat`, `roro`, `barko`, `water transport` |

`GENERIC_TYPE_TERMS` removes generic vehicle words (`sakayan`, `sasakyan`,
`sakyan`, `transport`, `transportasyon`, …) even when a dataset alias contains
them. `transportationTypes.json` lists `sakayan` as a ferry alias, but in
Filipino/Kinaray-a it simply means “ride”; treating it as ferry evidence would
make every “may sasakyan ba…” question claim a boat exists. There is an
automated test for this.

### Named destinations (`PLACES`)

| Place | Gateway municipality | Curated FAQ |
|---|---|---|
| Mararison (Malalison) Island | Culasi | `FAQ-09-MALALISON` |
| Sira-an Hot Spring, Nogas Island | Anini-y | `FAQ-14-ANINIY` |
| Malumpati Cold Spring / Bugang River | Pandan | `FAQ-07-PANDAN` |
| Bugtong Bato Falls, Tibiao Kawa Hot Bath, Seco Island | Tibiao | `FAQ-04-TIBIAO` |
| Aningalan Highlands | San Remigio | `FAQ-13-SAN-REMIGIO` |
| Lipata Port | Culasi | `FAQ-12-CALUYA` |

### Other lists

- `OUT_OF_SCOPE_PLACES`: Iloilo, Boracay, Caticlan, Kalibo, Roxas, Manila, Cebu,
  Bacolod, Guimaras, Capiz, Aklan, Panay Island — trigger the scope guard.
- `FILLER_WORDS`: function words ignored by greeting detection.
- `LANGUAGE_MARKERS` / `LANGUAGE_MARKER_WEIGHTS`: distinctive words used only
  for the informational `detectedLanguage` field (`en` 1.0, `fil` 1.4, `kar`
  2.0). The user’s selected language always determines the reply language.
- `THANKS_TERMS`: thank-you phrases that produce the thanks reply.

### Trigger phrases

`INTENT_CATALOG[].triggers` holds the English, Filipino and Kinaray-a phrases
for each intent (for example `how much`, `magkano`, `tagpira`, `pira ang plete`
for fares; `where do i board`, `saan ako sasakay`, `diin magsakay` for pickup
points). Phrases with two or more words score 3, single words score 1.5, and all
matching is typo-tolerant.

## Multilingual response dataset

`src/services/chatbot/responses.ts` contains `RESPONSE_TEXT`, a map of template
ids to `{ en, fil, kar }` sentences. Coverage includes:

- welcome, greeting, thanks, help, empty input;
- route intro (all modes / filtered type), transfer intro, no-route and
  reverse-direction honesty notes;
- fare verified / pending / unavailable / not recorded / no route / global
  aggregate / missing endpoints;
- schedule verified / pending / unavailable / not recorded / transfer note /
  global aggregate / missing endpoints;
- type overview, unavailable type, type-in-municipality, type-touching and
  not-in-municipality;
- terminal found / none / overview / overview by type / none for type;
- pickup found / missing / needs origin / needs origin when destination known /
  transfer / from municipality;
- destination curated / gateway / unknown;
- travel time recorded / missing / global;
- alternatives found / none / needs endpoints;
- municipality overview, verification overview, transfer markers;
- unknown-question intro, category list heading, example heading, closing;
- scope guard, language-mismatch note, status labels, follow-up prompts.

Sentences were written per language rather than translated word-for-word.
**Kinaray-a is a community draft** and must be reviewed by a competent local
Kinaray-a speaker before formal publication; the interface carries an amber
review notice whenever Kinaray-a is selected.

A test asserts every template id is non-empty in all three languages.

## Matching pipeline and priority rules

1. **Normalize** (`normalizeText`): Unicode NFKD, strip diacritics, lowercase,
   remove punctuation, collapse whitespace.
2. **Detect language** from distinctive markers (informational only).
3. **Extract entities**:
   - municipalities with aliases/misspellings;
   - two municipalities are ordered as `[origin, destination]` using directional
     markers around them (`from`, `galing`, `halin`, `mula` vs `to`, `papunta`,
     `papuntang`, `paagto`, `pakadto`, …), so “to Culasi from San Jose” works;
   - single municipality gets a role (`origin`, `destination`, or unknown) used
     by pickup/route handlers;
   - transportation types (with generic-word exclusion);
   - named places and out-of-scope places.
4. **Score intents** from trigger hits (multi-word 3, single-word 1.5), plus:
   - two municipalities: +0.6 to every already-matched travel intent
     (route, fare, schedule, travel time, pickup, alternative, instructions);
   - a named place: +6 to `destination_inquiry`, +0.5 to `route_inquiry`;
   - a transportation type: +1.5 to `transportation_availability`, +2 more for
     question frames (`is there`, `are there`, `may`, `meron`, `mayroon`,
     `available`, `pwede`, `pwedeng`);
   - one municipality: +0.5 to `municipality_information`;
   - bare two-municipality input with no trigger phrases (for example
     “San Jose to Culasi”) becomes a route inquiry (2.5);
   - bare single-municipality input with no trigger phrases or entities becomes
     municipality information (2.5);
   - a greeting is deleted when any other topic scored, so “Hello, how much is
     the fare…” is a fare question.
5. **Select** the highest score; ties go to the higher-priority intent.
6. **Threshold**: below 1.5 → `fallback`.
7. **Confidence**: winner / (winner + runner-up), rounded to two decimals.
8. **Answer** through the matching handler and assemble cards, terminals,
   verification status, source note and localized follow-up prompts.

### Typo tolerance

`normalize.ts` uses bounded Levenshtein distance: exact for tokens ≤ 3
characters, 1 edit for 4–6 characters, 2 edits for 7+, and different initial
letters are never treated as the same word. This resolves examples such as
`Sibalo → Sibalom`, `Culas → Culasi`, `pumnta → pumunta`, `jeepny → jeepney`,
`barko → ferry`, while avoiding `hi` matching unrelated short words. Explicit
aliases cover variants that edit distance should not guess (`San Hose`).

## Database integration and honesty rules

`answers.ts` delegates every route, fare, schedule, boarding-point, travel-time
and alternative question to the Phase 3 `routeFinderService` (`searchRoutes`,
`getDocumentedCorridors`, `DEFAULT_FILTERS`), so the chatbot and the Route
Finder page cannot disagree:

- Demo route `RTE-DEMO-01` and demo fares/schedules are never returned.
- One-way records are never mirrored; a reverse-direction notice is shown when
  only an opposite-direction record exists.
- The intra-municipal `RTE-CUL-MAL-FERRY` never appears as an inter-town route.
- Unverified fares are never converted to a peso amount (`fare_verified` is
  only used when the tariff dimension is `Verified`).
- Unverified schedules are labelled pending; explicitly unavailable times are
  labelled unavailable.
- Missing travel time, distance, fare or schedule records are labelled
  `Not recorded` / “no record”; no value is estimated.
- Two-leg journeys are shown as two cards carrying `transferVia`, and totals are
  not summed unless verified.
- Terminal records are filtered by both municipality and vehicle type.
- A named destination first answers with its curated FAQ, then gives the
  gateway municipality and checks the origin-to-gateway route (if an origin was
  supplied).
- Unknown input and missing endpoints produce guidance and example questions;
  out-of-province places trigger the scope guard.

Response cards carry `origin`, `destination`, `transportationType`,
`operatorName`, `routeDescription`, `directionLabel`, `fareText`,
`fareStatus`, `fareNote`, `scheduleText`, `scheduleStatus`, `scheduleNote`,
`travelTimeText`, `distanceText`, `boardingPoint`, `dropoffPoint`,
`intermediateStops`, `verificationStatus`, `verification`, `sourceName`,
`lastVerifiedDate` and optional `transferVia`.

## Chatbot UI

`src/components/ChatbotModal.tsx` provides:

- welcome message in the selected language;
- language selector (English / Filipino / Kinaray-a) with `aria-pressed`;
- persisted chat history (`localStorage`, key `antique_transit_chat_history_v1`);
- suggested questions sidebar (10 bilingual/trilingual prompts);
- input, send button, and a brief accessible loading indicator with spinner
  (`role="status"`, `aria-live="polite"`);
- clear-conversation button;
- follow-up chips for the latest answer;
- structured route cards with transfer marker, fare/schedule status chips,
  travel time, distance, direction, boarding/drop-off, stops, operator, source;
- terminal cards with verification badge and contact;
- verification badge, answer-kind chip, source note, rule-match percentage,
  detected-language note when it differs from the selected language;
- localized card labels and feedback controls;
- Kinaray-a review notice.

## Testing report

### Commands and results (this branch)

| Check | Command | Result |
|---|---|---|
| TypeScript (strict) | `npm run lint` | Pass — 0 errors |
| Automated tests | `npm test` | **129 / 129 pass**, 28 suites, 0 fail |
| Dataset validation | `npm run validate:data` | Pass — 0 errors, 0 warnings |
| Production build | `npm run build` | Pass (pre-existing warning: bundle > 500 kB, caused by zod) |

The Phase 4 suite (`src/tests/phase4Chatbot.test.ts`) adds **46 tests** in 7
groups; the 12 legacy T01–T12 chatbot/database tests and the Phase 2 and Phase 3
suites remain green.

### Phase 4 suite coverage

| Group | Tests | What is covered |
|---|---:|---|
| Intent catalog and response dataset | 4 | all 15 intents documented once, trilingual labels/examples, every response template non-empty in `en`/`fil`/`kar`, generic vehicle words excluded from ferry evidence, place-to-gateway mapping |
| Normalisation, entities, language detection | 5 | punctuation/case normalisation, municipality aliases and typos, vehicle synonym/typo resolution, direction-aware origin/destination ordering (“to Culasi from San Jose”, “mula San Jose”), Kinaray-a detection with selected-language reply |
| Route and destination answers | 8 | English/Filipino/Kinaray-a routes, cards and metadata, destination-only asks origin, origin-only asks destination, missing corridor honesty, two-leg transfers with `transferVia`, Malalison curated answer, Malalison + origin gateway cards |
| Fare, schedule, travel-time honesty | 7 | no peso amount for unverified fares, Kinaray-a `wara pa ma-verify`, no-route fare, global fare aggregate, global pending schedules, corridor pending schedule, missing schedule, travel time reported as not recorded |
| Transport types, terminals, boarding points | 8 | taxis unavailable, ferry request not substituted with a bus, type overview, bus-only terminal filter, municipality without terminals, destination-only boarding asks origin, boarding with both endpoints, boarding from origin only |
| Alternatives, greeting, help, fallback | 8 | documented alternatives, honest no-alternative reply, greeting and thanks, help categories, English fallback guidance/examples, Kinaray-a fallback, out-of-province scope guard, empty input |
| Priority, mixed language, suggestions | 5 | fare/schedule/pickup/travel-time/alternative priorities, greeting inside a real question, mixed Filipino-English fare, all 10 suggestions × 3 languages recognised, follow-up prompts round-trip in all three languages |

### Sample verification matrix

| Input | Selected | Intent / kind | Observed behaviour |
|---|---|---|---|
| How can I travel from San Jose to Culasi? | en | `route_inquiry` / database | 2 recorded direct options, cards with pending fare/schedule status |
| Paano pumunta sa Culasi mula San Jose? | fil | `route_inquiry` / database | Filipino intro and follow-ups |
| Paano ako makaagto sa Culasi halin sa San Jose? | kar | `route_inquiry` / database | Kinaray-a intro, `plete` follow-up |
| How do I get to Culasi from San Jose? | en | `route_inquiry` / database | origin/destination reordered by `to`/`from` |
| Pano pumnta sa culasi galing san jose | fil | `route_inquiry` / database | typos tolerated, direction fixed |
| How much is the fare from San Hose to Sibalom? | en | `fare_inquiry` / database | alias fix, pending fare, no peso figure |
| Tagpira ang plete halin sa San Jose paagto sa Sibalom? | kar | `fare_inquiry` / database | contains `wara pa ma-verify` |
| How long does it take from San Jose to Culasi? | en | `travel_time_inquiry` / database | “No travel time or distance is recorded” |
| Where do I board the bus to Culasi? | en | `pickup_location_inquiry` / guidance | asks for origin municipality |
| Where do I board from San Jose to Culasi? | en | `pickup_location_inquiry` / database | lists recorded boarding points + cards |
| Is there a ferry from San Jose to Culasi? | en | `transportation_availability` / database | says no ferry record, lists bus/van modes, does not substitute |
| Are metered taxis available in Antique? | en | `transportation_availability` / database | `Information unavailable` |
| Where can I find the bus terminal? | en | `terminal_location` / database | only `TYPE-BUS` terminals |
| Where is the terminal in Libertad? | en | `terminal_location` / database | no terminal record, shows recorded boarding points |
| Paano pumunta sa Malalison Island? | fil | `destination_inquiry` / curated FAQ | `FAQ-09-MALALISON`, mentions Culasi and Malalison |
| How do I travel from Culasi to Anini-y? | en | `route_inquiry` / database | no corridor record; explains dataset gap |
| Is there an alternative route from San Jose to Caluya? | en | `alternative_route_inquiry` / database | 2 documented options, transfer cards |
| Any other route from San Jose to Tibiao? | en | `alternative_route_inquiry` / database | honest “no alternative route is recorded” |
| Where can I rent a helicopter or hot air balloon? | en | `fallback` / fallback | no guess, categories + examples, `Information unavailable` |
| Diin pwede mag-arkila kang helicopter? | kar | `fallback` / fallback | Kinaray-a unknown-question reply |
| How do I travel from Iloilo City to Boracay? | en | `general_faq` / scope | 18-municipality scope guard |
| Magkano ang pamasahe from San Jose to Culasi? | fil | `fare_inquiry` / database | mixed language understood, reply in Filipino |

### Requirement checklist

| Requirement | Status |
|---|---|
| No NLP/LLM/external AI | Met — matching is token/phrase rules and bounded edit distance; no network or model calls |
| Required intents (route, fare, schedule, type, terminal, pickup, destination, travel time, alternative, FAQ, greeting, help, unknown) | Met — 15 catalog entries, unknown handled by `fallback` |
| Normalisation, keywords/phrases, synonyms, spelling variations, language patterns, municipality and type recognition, priority rules | Met — see pipeline above; tested |
| Database-backed honest answers; no invented routes/fares/times | Met — route finder reuse; missing data labelled; tests assert no peso figures |
| Predefined multilingual responses, natural wording, Kinaray-a review notice | Met — Kinaray-a still needs native-speaker validation |
| Unknown question politely explains, lists categories, gives examples, does not invent | Met |
| UI: welcome, language selector, history, suggestions, input, send, loading, clear | Met, plus follow-ups, status/answer-kind chips, detected-language note |
| Tests: varied structures, misspellings, EN/FIL/KAR and mixed, unknown, missing records | Met — 46 Phase 4 tests + 83 existing tests |
| Deliverables: intent catalog, dictionary, response dataset, engine, DB integration, UI, report | Met — this document is the report |

## Known limitations

- **No production fare or operational detail is verified yet**, so live
  answers always take the pending/unavailable/not-recorded branches. Templates
  and card fields exist for verified data and will switch automatically when
  the datasets are updated.
- **Travel time and distance are not collected** anywhere in the dataset, so the
  travel-time intent always explains the gap rather than estimating.
- **Kinaray-a wording needs native-speaker review** before formal publication;
  it is shipped as a clearly labelled community draft.
- **Malalison/Mararison and Lipata are aliases of Culasi in
  `municipalities.json`.** A mention therefore yields both the named place and
  the gateway municipality; the destination handler treats Culasi as the
  gateway, which is intentional.
- **No browser end-to-end automation** is configured in this repository; UI
  behaviour is covered by TypeScript checking, production build and the shared
  service tests, not by a headless browser.
- Pre-existing app-wide layout defect documented in Phase 3: the shared header
  scrolls horizontally below ~420 px. The chatbot modal itself is responsive.
- `RTE-DEMO-01` and demo fares/schedules remain excluded from every production
  query and chatbot answer.
