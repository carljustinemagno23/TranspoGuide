# TranspoGuide — Known Gaps

Snapshot of what the dataset does **not** know, as of schema v2 (2026-12-14).
These are fieldwork tasks, not bugs: no value below has been guessed or filled in
by an agent.

## Route coverage

| Metric | Value |
|---|---|
| Routes (total) | 22 |
| Production routes | 21 |
| Demo routes | 1 (`RTE-DEMO-01`) |
| Verified corridors | 15 |
| Verified operational details | 0 |
| Verified tariffs | 0 |
| Verified schedules | 1 |

- 16 of 21 production routes originate in **San Jose de Buenavista** (`MUN-12`).
  Northern and southern corridors are under-represented.
- 5 of 21 production routes have a schedule record; 16 have none.
- 3 of 21 production routes have a fare record; 18 have none. None of the fares is verified.
- **0 of 21** routes have field-verified operational details (boarding bay,
  dispatch point, stops, direction).
- **0 routes** declare `direction: 'bidirectional'`. Return trips must be
  collected as their own records.
- No route has a `distance_km`, `travel_time_min`, `geometry` or endpoint
  coordinates.

## Fares

| Metric | Value |
|---|---|
| Fare records | 4 |
| Verified | 0 |
| With numeric amount | 0 |

All fare text is legacy prose (`fare_amount` remains a string such as
"₱40–₱60 (estimate)"). Numeric `amount`, `currency`, `fare_matrix`,
`passenger_categories` and `discount_conditions` are empty pending an
authoritative LTFRB/LGU tariff.

## Schedules

| Metric | Value |
|---|---|
| Schedule records | 6 |
| Verified | 1 |
| Structured `departure_times` populated | 0 |

Legacy prose is preserved in `operating_days_note`; arrays stay empty until
someone confirms the actual days and times.

## Transit types

6 types recorded: jeepney, bus, tricycle, van, ferry, taxi.

- Taxi is `Information unavailable` with 0 routes. The chatbot already answers
  honestly when asked.
- Tricycle has one production route but no verified corridor record, so it never
  appears as a verified mode (availability and the map are data-driven).

## Terminals

| Metric | Value |
|---|---|
| Terminals | 8 |
| Verified | 3 |
| Municipalities with a terminal | 5 of 18 |
| With coordinates | 0 |
| With phone/email/office hours | 0 |

13 municipalities have no terminal record: Anini-y, Barbaza, Belison, Bugasong,
Caluya, Hamtic, Laua-an, Libertad, Patnongon, San Remigio, Sebaste, Tobias Fornier,
Valderrama. See `docs/data-collection/missing-terminals.csv`.

## Municipalities

- 18/18 have `latitude`, `longitude` and `poblacion_barangay` set to `null`.
- All 18 have a source record, but no coordinate evidence.

## Map layers

- Municipality markers use OSM place/label points as a display fallback. These
  are **not** poblacion coordinates and do not fill the `null` dataset fields.
- All 6 supported-mode terminal records lack coordinates, so they render at
  municipality precision with a dashed marker and a disclosure notice.
- 0 of 18 supported-mode production routes have `geometry`, so the map draws no
  route lines; selecting a route highlights its municipalities and lists stops.
- Landmarks in `nearby_destinations` have no coordinates; the map links them to
  their municipality instead of placing a pin.
- Boundaries are a simplified OSM snapshot (2026-12-15), not a cadastral survey,
  and may include mapped municipal waters. See `docs/MAP.md`.

## Operators

| Metric | Value |
|---|---|
| Operators | 7 (1 demo) |
| With structured phone | 0 |
| With structured email | 0 |
| With office hours | 0 |

Legacy `contact_information` is free text; the structured `contact` block is
empty for every operator.

## FAQs

| Metric | Value |
|---|---|
| FAQs | 14 |
| Verified | 10 |
| Municipalities referenced | 8 of 18 |

10 municipalities have no municipality-specific FAQ. General FAQ content still
covers the province.

## Verification

- Corridor verification is inherited from v1 and has not been re-checked against
  current sources.
- Operational verification does not exist anywhere yet.
- Tariff verification does not exist anywhere yet.
- No dimension carries `verified_by`; all are `null`.

## Data sources

5 sources are registered. No source has been reviewed for freshness beyond the
migration date; check `verification_date` before relying on one.

## Deliberate non-gaps

- `RTE-CUL-MAL-FERRY` looks like a self-route only because both endpoints are in
  Culasi. Mararison (Malalison) Island is a barangay of Culasi, so this is a
  legitimate `intra_municipality` sea crossing.
- The demo route, fare and schedule are intentional fixtures, excluded from every
  production count and search result.

## Next collection priorities

1. Authoritative fares for the bus and van corridors (LTFRB Region VI tariff).
2. Terminals and dispatch points for the 13 uncovered municipalities.
3. Operational confirmation of boarding/drop-off for the 15 verified corridors.
4. Poblacion coordinates and barangay names for all 18 municipalities.
5. Return-trip records for one-way corridors, with explicit direction.
6. Public dispatcher contacts for the 6 production operators.
