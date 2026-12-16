# TranspoGuide Antique — Data Schema (Schema v2)

Authoritative field reference: [`docs/SCHEMA_V2.md`](../SCHEMA_V2.md). This page is the Phase 5 quick reference.

## Datasets (`src/data/`)

| File | Contents | Production / demo |
|---|---|---|
| `municipalities.json` | 18 Antique municipalities, zones, aliases, optional coordinates and poblacion barangay | All production |
| `transportationTypes.json` | 6 transportation types with data-driven availability notes | All production |
| `transportRecords.json` | `operators`, `routes`, `schedules`, `fares`, `terminals` | Demo records flagged with `is_sample_demo` |
| `faqs.json` | Multilingual FAQ records linked to intents and optionally to a municipality | All production |
| `dataSources.json` | Registered sources with collection and verification dates | All production |
| `datasetVersion.json` | Schema version marker (`schema_version: 2`) | Metadata |

## Record groups

- **Route** — `route_id`, origin/destination municipality and optional barangay/coordinates, transportation type, operator, `direction`, ordered `stops`, distance, travel time, frequency, geometry, source, and a three-dimension `verification` block.
- **Fare** — `fare_id`, `route_id`, operator, legacy prose `fare_amount`, optional numeric `amount`, `currency`, `fare_matrix`, `passenger_categories`, `discount_conditions`, `source_id`, `verification_date`, and a `verification` dimension.
- **Schedule** — `schedule_id`, `route_id`, operator, legacy prose `departure_time` and `operating_days_note`, structured `operating_days`, `departure_times`, `first_departure`, `last_departure`, `departure_frequency`, `seasonal_availability`, and a `verification` dimension.
- **Operator** — name, type, legacy contact text and structured `contact` (`phone`, `email`, `office_hours`).
- **Terminal** — name, municipality, location, type, source, optional coordinates, barangay and structured `contact`.
- **Verification** — `VerificationDimension { status, evidence { source_id, notes, verified_by, verified_on } }`.

## Optional fields and honesty

Unknown values are `null` or `[]`. They are never required and never guessed. A record with missing data still validates; it is reported as missing in [`DATA_COMPLETENESS_REPORT.md`](./DATA_COMPLETENESS_REPORT.md).

## Validation

- Runtime schemas: `src/schemas/databaseSchemas.ts` (Zod).
- Relational checks: `src/services/validationService.ts` (foreign keys, duplicate IDs, stop order, direction, coordinates, self-routes).
- Commands: `npm run validate:data`, `npm run lint`, `npm test`, `npm run build`.
- Validation runs at app startup and throws `DatasetValidationError` on blocking errors.

## Changing the schema

1. Add optional fields to `src/types/database.ts` and `src/schemas/databaseSchemas.ts` first.
2. Write a new migration script (do not edit `scripts/migrate-v2.mjs` in place).
3. Never mark a dimension `Verified` during a migration.
4. Update docs and run `npm run validate:data`, `npm test`, `npm run build`.
