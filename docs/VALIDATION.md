# TranspoGuide — Validation

Every dataset is validated twice: a Zod schema pass checks shape and primitive
types, then a relational pass checks identifiers and cross-references. Both run
automatically when the app boots (`src/services/databaseService.ts` imports
`assertValidDatasets`), so a broken bundle fails loudly instead of rendering a
half-empty card.

- Schemas: `src/schemas/databaseSchemas.ts`
- Relational checks: `src/services/validationService.ts`
- CLI: `npm run validate:data` (`scripts/validate-data.ts`)
- Machine-readable marker: `src/data/datasetVersion.json`

## What is checked

### Shape (Zod)

| Rule | Severity |
|---|---|
| Identifier and name fields are non-empty strings | error |
| Enums stay inside their domain (verification state, availability, direction, stop kind, passenger category, district zone, visual theme, chatbot intent, icon key) | error |
| Latitude ∈ [-90, 90], longitude ∈ [-180, 180] | error |
| `stops` has at least two entries; stop `sequence` is a positive integer | error |
| Geometry, when present, is a `LineString` with at least two `[lng, lat]` pairs | error |
| Structured fare/schedule/contact blocks are present with the declared types | error |
| `datasetVersion.schema_version` is exactly `2` | error |

### Relations (custom checks)

| Rule | Severity |
|---|---|
| Duplicate identifier inside a collection | error |
| `municipality.source_id` resolves | error |
| `operator.transportation_type_id` resolves | error |
| Every route field (`origin_municipality_id`, `destination_municipality_id`, `transportation_type_id`, `operator_id`, `source_id`) resolves | error |
| Route stop `municipality_id`, when present, resolves | error |
| Every schedule `route_id` and `operator_id` resolves | error |
| Every fare `route_id` and `operator_id` resolves; `source_id`, when present, resolves | error |
| Every terminal `municipality_id`, `transportation_type_id` and `source_id` resolves | error |
| Every FAQ `source_id` resolves; optional `municipality_id`, `related_route_id`, `related_terminal_id` resolve when present | error |
| Self-route (origin equals destination) must use `direction: 'intra_municipality'` | error |
| `direction: 'intra_municipality'` requires identical endpoints | error |
| Stops must start with `origin`, end with `destination`, and have strictly increasing sequences | error |
| A `Verified` dimension without `evidence.source_id` | warning |
| Latitude present without longitude (or vice versa) | warning |
| Numeric fare `amount` without `currency` | warning |
| Demo flag mismatch between a route and its fare/schedule | warning |

Warnings never block a build; errors do.

## Failing loudly

- `assertValidDatasets()` throws `DatasetValidationError` with up to 25 formatted
  issues when any error exists.
- `enrichRoute()` throws when a route references a missing record rather than
  returning a card with blank fields.
- Nothing in the load path silently drops a malformed record or substitutes
  `null` for a broken foreign key.

## Running validation

```bash
npm run validate:data   # prints counts, errors and warnings; exits 1 on error
npm test               # includes negative tests: duplicates, missing field,
                       # broken FKs, wrong self-route direction
```

Expected output on the shipped data: **0 errors**. Warnings, if any, are printed
with their record path.

## Negative tests

`src/tests/phase2.test.ts` clones the real datasets and mutates one record at a
time to prove validation catches:

1. a duplicated route identifier,
2. a deleted required field (`terminal_name`),
3. a route pointing at a non-existent operator,
4. a schedule pointing at a non-existent route,
5. a self-route declared `origin_to_destination`.

## Adding a collection

1. Add a Zod schema in `src/schemas/databaseSchemas.ts`.
2. Add its identifier and foreign-key checks to `validationService.ts`.
3. Register it in `ValidationReport['counts']`.
4. Add a happy-path and a negative test.
5. Document it in `SCHEMA_V2.md`.
