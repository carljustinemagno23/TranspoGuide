# TranspoGuide — Route Finder (Phase 3)

The Route Finder answers one question: **which recorded corridors connect two
Antique municipalities?** It never guesses. If a fare, schedule, duration,
distance, terminal or intermediate stop is missing, the result says so.

- Page: `src/pages/RoutesPage.tsx`
- Matching service: `src/services/routeFinderService.ts`
- Result components: `src/components/route-finder/`
- Interactive design preview: [`docs/preview/route-finder-preview.html`](./preview/route-finder-preview.html)
- Tests: `src/tests/routeFinder.test.ts`

## Search flow

1. The user picks an origin and destination from the 18 municipalities.
2. `validateRouteQuery()` rejects missing, unknown or identical municipalities,
   unknown transportation types and an empty result-mode selection.
3. `searchRoutes()` normalises the query and builds directed legs from the
   production routes (demo records excluded).
4. Exact origin → destination legs become **direct routes**.
5. Two-leg journeys are built only when leg 1 ends exactly where leg 2 begins.
6. The type filter and the five result filters are applied to every leg.
7. Results render as direct route cards and connecting-journey cards.

## Direction rules

A leg is searched in the direction it was recorded. A reverse leg is generated
**only** when `direction === 'bidirectional'`. No record currently declares
bidirectionality, so:

- San Jose → Culasi returns two direct options.
- Culasi → San Jose returns none, plus a notice explaining that a reverse record
  was not assumed.

`intra_municipality` routes (Culasi → Mararison Island) are not returned for a
municipality pair. They appear on the Transportation page and in the browse data.

## Transfers

A journey has exactly two legs (Phase 3 scope). It is valid when:

- leg 1 starts at the requested origin,
- leg 1 ends at a transfer municipality that is neither endpoint,
- leg 2 starts at that transfer municipality,
- leg 2 ends at the requested destination,
- the legs are different route records.

Current real examples:

| Journey | Transfer | Legs |
|---|---|---|
| San Jose de Buenavista → San Remigio | Sibalom | Jeepney/Tricycle + Jeepney |
| San Jose de Buenavista → Caluya | Culasi | Bus/Van + Ferry |
| San Jose de Buenavista → Valderrama | Bugasong | Bus + Jeepney |
| San Jose de Buenavista → Libertad | Pandan | Bus + Van (alternative to the direct bus) |

Total cost and total duration are shown **only** when both legs have verified,
numeric values. Today every total is reported as unavailable, because no fare is
verified and no duration is recorded.

## Filters

| Filter | Rule |
|---|---|
| Transportation type | Applies to every leg; a transfer must use the chosen type on both legs. Types with zero route records are disabled. |
| Direct routes | Include / hide direct cards. |
| Routes with transfers | Include / hide connecting journeys. Turning both off is a validation error. |
| Verified corridors only | Keeps legs whose **corridor** dimension is `Verified`. Operational and tariff dimensions stay independent. |
| Has fare record | Keeps legs with a fare record. The fare's own status (pending/unavailable) is still shown on the card. |
| Has schedule record | Keeps legs with a usable schedule record; records that explicitly report "Information unavailable" are excluded. |

When filters hide every documented option, the page says how many options exist
and offers a one-click "Clear filters and search again".

## Missing data

| Situation | Display |
|---|---|
| No fare record | "No fare record" |
| Fare recorded but unverified | "Fare not verified" + the original dataset note |
| No schedule record | "No schedule record" |
| Schedule explicitly unavailable | "Departure times are unavailable" |
| Schedule recorded but unverified | Times shown, marked pending |
| No duration / distance | "Not recorded" |
| No structured intermediate stops | "No structured intermediate stops recorded" |
| No terminal for that mode | "No terminal record for {mode} in {municipality}" |

Terminal matching requires both the municipality **and** the transportation type
to match, so a bus terminal is never presented as a ferry terminal.

## Search handling

- **Validation:** inline field errors with `aria-invalid`, plus a summary list.
- **Duplicate search prevention:** the Search button is disabled and labelled
  "Results shown" when the draft query equals the displayed query; the service
  also compares queries with `queriesEqual()`.
- **Loading:** skeleton cards and `aria-busy`; a short timeout is used so the
  transition is visible even though the computation is local.
- **Error:** a failure panel with a retry action.
- **Empty states:** separate messages for "no documented corridor", "filters hid
  everything", and "no route starts/ends in this municipality".
- **Clear search:** resets both municipalities, type, filters, results and
  validation.

## Components

| File | Role |
|---|---|
| `src/services/routeFinderService.ts` | Normalisation, validation, matching, transfers, fare/schedule summaries, browse list |
| `src/pages/RoutesPage.tsx` | Search form, filters, state machine, results, browse list |
| `src/components/route-finder/RouteOptionCard.tsx` | Direct route card with timeline, metrics, fare, schedule, terminals and source |
| `src/components/route-finder/TransferJourneyCard.tsx` | Two-leg journey with transfer point and honest totals |
| `src/components/route-finder/RouteTimeline.tsx` | Origin → stops → destination |
| `src/components/route-finder/TransportTypeIcon.tsx` | Mode icons |

## Tests

`npm test` runs 43 Route Finder tests (83 total in the suite):

- validation: missing, same, unknown, bad type, no modes,
- direct matching and endpoint integrity,
- one-way direction enforcement,
- demo-record exclusion,
- type, verified, fare and schedule filters,
- transfer validity, dedupe, transfer-point exclusion and totals,
- absent data never promoted to a value,
- terminal mode matching,
- verification independence,
- browse-list completeness and query equality.

## Known limitations

- No corridor is recorded as bidirectional, so most return searches are empty.
- 16 of 21 production routes originate in San Jose de Buenavista; coverage is
  uneven.
- No structured intermediate stops, coordinates, geometry, distance or duration
  exists yet.
- No fare is verified, so no total cost can be shown.
- Only two-leg journeys are supported; three-leg chains are out of scope.
- The finder does not rank by travel time or price, because neither is recorded.
- The shared site header scrolls horizontally below roughly 420 px (pre-existing,
  affects every page). The Route Finder body itself fits 390 px without overflow.
