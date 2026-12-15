# TranspoGuide — Migration Process

The v1 → v2 migration is contained in `scripts/migrate-v2.mjs`. It is additive,
idempotent and never invents data.

## Guarantees

- **Nothing is deleted.** Every v1 record survives; demos stay flagged.
- **Nothing is upgraded.** A verification state can only stay the same or drop.
  A record marked `Verified` in v1 is not automatically verified in every v2
  dimension.
- **No facts are invented.** Unknown values become `null` or `[]`, never a guess.
- **Re-running is a no-op.** Routes that already carry `direction` are skipped.
- **Legacy fields are preserved.** `verification_status`, prose `fare_amount`,
  `departure_time`, `operating_days` text and `contact_information` remain
  readable next to the structured fields.

## What it changes

| Collection | Added |
|---|---|
| `municipalities.json` | `latitude`, `longitude`, `poblacion_barangay` (all `null`) |
| `transportationTypes.json` | untouched — already valid under v2 |
| `transportRecords.json` → operators | `contact` with three `null` fields |
| `transportRecords.json` → routes | `direction`, `stops`, `distance_km`, `travel_time_min`, `frequency`, origin/destination barangays and coordinates, `geometry`, `verification` (3 dimensions), `verified_by`, `verified_on` |
| `transportRecords.json` → fares | `amount`, `currency`, `fare_matrix`, `passenger_categories`, `discount_conditions`, `source_id`, `verification_date`, `verification` |
| `transportRecords.json` → schedules | `operating_days` as an array, `operating_days_note` (original prose), `departure_times`, `first_departure`, `last_departure`, `departure_frequency`, `seasonal_availability`, `verification` |
| `transportRecords.json` → terminals | `latitude`, `longitude`, `barangay`, `contact` |
| `datasetVersion.json` | schema marker (new file) |

`faqs.json` and `dataSources.json` are not rewritten.

## Verification mapping

| v2 dimension | v1 source | Result |
|---|---|---|
| `corridor` | `route.verification_status` | `Verified` stays verified; pending stays pending |
| `operational` | none | always `Pending verification`, with a note explaining why |
| `tariff` | the route's fare `verification_status` | verified only if the fare was verified; `Unverified` when no fare record exists |

`RTE-CUL-MAL-FERRY` (Culasi → Mararison Island) has identical origin and
destination municipality IDs. It is a real intra-municipality sea crossing, so it
is migrated as `direction: 'intra_municipality'` and **not** deleted or edited.

## Procedure

```bash
# 1. branch
git switch main && git switch -c feature/<name>

# 2. install
npm install

# 3. migrate (additive)
npm run migrate:v2

# 4. validate
npm run validate:data

# 5. test and build
npm test
npm run build
```

## Rolling forward from v2

1. Add new optional fields to `src/types/database.ts` and
   `src/schemas/databaseSchemas.ts` first.
2. Write a new `scripts/migrate-v3.mjs` (do not edit the v2 script in place).
3. Never mark a dimension `Verified` as part of a migration.
4. Update `datasetVersion.json`, `docs/SCHEMA_V2.md` and `docs/known-gaps.md`.

## Verifying a migration

- `git diff --stat` should show only additive changes to the five JSON files.
- `npm run validate:data` must exit 0.
- `npm test` must pass, including the count assertions (21 production routes, 1
  demo, 15 verified corridors, 0 verified operations, 0 verified tariffs).
- Spot-check one route, one fare, one schedule and one terminal for preserved
  legacy text.
