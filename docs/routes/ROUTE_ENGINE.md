# TranspoGuide Antique — Route Engine (Phases 3 and 6)

Implementation: `src/services/routeFinderService.ts`. Data source: validated Schema v2 bundle in `src/services/databaseService.ts`.

## Pipeline

1. **Normalise** — trim ids, default missing filters, copy query without mutating the caller object.
2. **Validate** — missing origin/destination, same origin and destination, unknown ids, unknown type, no modes selected.
3. **Index directed legs** — every production route yields one `origin -> destination` leg. A route marked `bidirectional` also yields the reverse leg. One-way routes are never mirrored.
4. **Match direct routes** — legs whose origin and destination equal the query pair.
5. **Find transfers** — two consecutive recorded legs where leg 1 ends at a municipality and leg 2 starts at the same municipality. Intermediate transfers through the origin or destination are rejected. Results are deduplicated.
6. **Apply filters** — transportation type, direct/transfer toggle, verified corridor only, fare record, usable schedule record. Hidden counts are reported.
7. **Rank results** — direct routes before transfers; within each group a stable order is kept. No invented duration or cost is used.
8. **Summarise honestly** — fare, schedule, terminals, distance, duration, stops and verification come from records. Missing values are labelled. Transfer totals are shown only when both legs have verified fare data or recorded durations.

## Direction rules

- `origin_to_destination` — matches only the recorded direction.
- `bidirectional` — matches both directions.
- `circular` — handled as recorded.
- `intra_municipality` — allowed when both endpoints share a municipality (for example Culasi to Mararison Island).

## Limits

- Transfers are limited to two legs. Three or more legs are not generated.
- Terminal summaries require both municipality and transportation type to match.
- Demo records (`is_sample_demo: true`) never appear in results or counts.

## Tests

`npm test` runs 43 Route Finder tests (all ordered municipality pairs, direction, transfers, filters, missing-data honesty) and the Phase 6 URL state tests.
