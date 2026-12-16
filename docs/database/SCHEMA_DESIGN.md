# Database Schema Design (Phase 8.2)

TranspoGuide uses PostgreSQL via Supabase. The schema normalizes the existing
JSON dataset (Schema v2) without inventing any transportation fact. Original
string IDs are retained as primary keys. Verification states and source
attribution are stored verbatim.

## Tables

| Table | Purpose |
|---|---|
| `data_sources` | Source attribution records. |
| `municipalities` | Municipality master data. |
| `transportation_types` | Transportation type master data. |
| `operators` | Operators, linked to a type. |
| `routes` | Routes with direction, stops (via `route_stops`), distance/time, geometry, and three verification dimensions. |
| `route_stops` | Ordered stops per route. |
| `schedules` | Schedule records per route/operator. |
| `fares` | Fare records per route/operator. |
| `terminals` | Terminal records. |
| `faqs` | Chatbot FAQ records. |
| `dataset_versions` | Tracks the loaded dataset version. |

## Key design choices

- Primary keys are the original text IDs (e.g. `MUN-01`, `RTE-...`).
- Foreign keys preserve the relationships validated by `validationService.ts`.
- `is_sample_demo` flags are kept; demo records are not deleted.
- All nullable fields from the JSON schema stay nullable in PostgreSQL.
- Verification dimensions (corridor/operational/tariff) are stored as columns on
  `routes`; schedule and fare verification are stored on their own tables.
- `geometry` is stored as `jsonb` (GeoJSON LineString).
- `fare_matrix` is stored as `jsonb`.
- Arrays (`aliases`, `keywords_*`, `operating_days`, etc.) are PostgreSQL arrays.
- `created_at`/`updated_at` timestamps on every table; `updated_at` maintained
  by the `set_updated_at()` trigger.

## Indexes

Indexes exist on foreign-key columns and common filter columns
(origin/destination/type/operator/source/municipality).

## Constraints

- `CHECK` constraints on enum-like domains (district zone, visual theme, icon key,
  route direction, stop kind, currency).
- `UNIQUE (route_id, sequence)` on `route_stops`.
- `NOT NULL` only where the JSON schema requires a value.

## Data preservation rules

- No route, operator, fare, schedule, terminal, coordinate, or verification
  value is invented.
- Unknown values remain `null` or empty arrays.
- Verification states are copied verbatim from the JSON data.
- Source attribution (`source_id`) is preserved.

## Review against Schema v2

All 11 tables were reviewed against `src/schemas/databaseSchemas.ts` and
`src/types/database.ts`. Columns, constraints, and nullability match the JSON
Schema v2 dataset. No field is invented; nullable fields remain nullable.

## Idempotency

- `data_sources`, `municipalities`, `transportation_types`, `operators`, `routes`,
  `schedules`, `fares`, `terminals`, `faqs`: upsert by primary key.
- `route_stops`: upsert by `(route_id, sequence)`; no blanket deletion; unrelated
  stops are preserved.
- `dataset_versions`: unique `(schema_version, migration)`; upsert prevents
  duplicate version records.

## Authorization

- Dry-run is the default. Writes require `--apply`.
- `--sql-out` never connects to Supabase.
- The target project URL is printed and confirmation is required before applying.
- Credentials are read from the environment and never logged.
