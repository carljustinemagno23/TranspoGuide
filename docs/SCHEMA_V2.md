# TranspoGuide — Schema V2

Schema v2 upgrades the read-only v1 JSON model without deleting or rewriting any
existing record. It adds independent verification dimensions, structured
fares/schedules, structured contacts, explicit route direction, ordered stops and
nullable geographic fields.

Nothing in this schema asserts a real-world fact. Unknown values are `null` or an
empty array, and are collected through the templates in
[`docs/data-collection/`](./data-collection/).

- Schema version: **2**
- Marker file: `src/data/datasetVersion.json`
- Migration script: `scripts/migrate-v2.mjs`
- Runtime validator: `src/schemas/databaseSchemas.ts` + `src/services/validationService.ts`
- Datasets: `src/data/*.json`

## 1. Verification model

A single `Verified` badge conflated three different claims. v2 keeps the legacy
`verification_status` field for compatibility but adds three independent
dimensions on every route:

| Dimension | Question it answers |
|---|---|
| `corridor` | Is the connection between the two places established by evidence? |
| `operational` | Are mode, operator, boarding point, drop-off, direction, stops and schedule field-verified? |
| `tariff` | Has the fare been checked against an authoritative tariff? |

```json
"verification": {
  "corridor":    { "status": "Verified", "evidence": { "source_id": "SRC-LTFRB-R6", "notes": "...", "verified_by": null, "verified_on": "2026-11-25" } },
  "operational": { "status": "Pending verification", "evidence": { "source_id": "SRC-LTFRB-R6", "notes": "...", "verified_by": null, "verified_on": null } },
  "tariff":      { "status": "Unverified", "evidence": { "source_id": null, "notes": "No fare record exists for this route.", "verified_by": null, "verified_on": null } }
}
```

Allowed states: `Verified`, `Pending verification`, `Unverified`, `Outdated`,
`Not applicable`.

Rules:

1. A dimension is `Verified` only when it has supporting evidence
   (`evidence.source_id`) and a verification date.
2. Dimensions never imply each other. A verified corridor does **not** make
   operational details or fares verified.
3. UI must render the three badges separately (`VerificationBadges.tsx`) and must
   never collapse them into one "Verified" label.
4. `verified_by` identifies an institution or role, never a private individual.

### Migration mapping (v1 → v2)

| v2 dimension | Source in v1 |
|---|---|
| `corridor` | legacy `route.verification_status` |
| `operational` | forced to `Pending verification` — v1 never captured it |
| `tariff` | the route's v1 fare record status, or `Unverified` when no fare exists |

This mapping can only preserve or lower confidence; it never upgrades a record.

## 2. RouteRecord (v2 additions)

| Field | Type | Meaning |
|---|---|---|
| `direction` | `origin_to_destination \| bidirectional \| circular \| intra_municipality` | Explicit direction. Reverse lookups require `bidirectional`. |
| `stops` | `RouteStop[]` | Ordered stops (origin first, destination last). |
| `distance_km` | `number \| null` | Road distance, null until measured. |
| `travel_time_min` | `number \| null` | Typical travel time, null until measured. |
| `frequency` | `string \| null` | Service frequency note. |
| `origin_barangay` / `destination_barangay` | `string \| null` | Barangay-level endpoints. |
| `origin_latitude` / `origin_longitude` / `destination_latitude` / `destination_longitude` | `number \| null` | Endpoint coordinates. |
| `geometry` | `{ type: 'LineString', coordinates: [lng, lat][] } \| null` | Route polyline (GeoJSON order). |
| `verification` | `RouteVerification` | Three dimensions (above). |
| `verified_by` / `verified_on` | `string \| null` | Corridor-level evidence summary. |

`RouteStop`: `sequence` (1-based, strictly increasing), `name`,
`municipality_id`, `barangay`, `latitude`, `longitude`,
`kind` (`origin | intermediate | destination | transfer`).

**Direction semantics.** v1 mirrored every route automatically. v2 does not:
`findRoutesBetween(origin, destination)` only returns a reverse record when
`direction === 'bidirectional'`. Today **no** record claims bidirectionality, so
return trips must be collected as their own records.

**Intra-municipality routes.** When origin equals destination the record must use
`direction: 'intra_municipality'`. `RTE-CUL-MAL-FERRY` (Culasi → Mararison Island,
a barangay of Culasi) is the only such record; it is a legitimate local sea
crossing, not a data-entry error.

## 3. FareRecord (v2 additions)

| Field | Type | Meaning |
|---|---|---|
| `amount` | `number \| null` | Numeric amount, `null` while unverified. |
| `currency` | `'PHP' \| null` | Currency, null until amount is verified. |
| `fare_matrix` | `FareMatrixEntry[] \| null` | Per-category amounts. |
| `passenger_categories` | `PassengerCategory[]` | Categories covered. |
| `discount_conditions` | `string[]` | Discount rules. |
| `source_id` | `string \| null` | Authoritative tariff source. |
| `verification_date` | `string \| null` | Date the tariff was confirmed. |
| `verification` | `VerificationDimension` | Tariff dimension for this record. |

`FareMatrixEntry`: `passenger_category`, `amount`, `discount_conditions`.
Legacy prose (`fare_amount`, `fare_type`, `effective_date`) is preserved verbatim.

## 4. TransportationSchedule (v2 additions)

| Field | Type | Meaning |
|---|---|---|
| `departure_times` | `string[]` | Machine-readable departure times. |
| `first_departure` / `last_departure` | `string \| null` | Service window. |
| `operating_days` | `string[]` | Machine-readable days. |
| `operating_days_note` | `string` | Original v1 prose, preserved. |
| `departure_frequency` | `string \| null` | Headway / fill-up note. |
| `seasonal_availability` | `string \| null` | Seasonal constraints. |
| `verification` | `VerificationDimension` | Schedule verification. |

## 5. Contacts

`Operator.contact` and `TerminalRecord.contact` are:

```ts
{ phone: string | null; email: string | null; office_hours: string | null }
```

Legacy free-text `contact_information` is preserved. No phone, email or office
hours are fabricated; all are `null` until collected.

## 6. Geography

Municipalities and terminals gained `latitude`, `longitude`, plus
`poblacion_barangay` (municipality) and `barangay` (terminal). Every value is
`null` today. Coordinate pairs are validated for range and for being present as a
pair.

## 7. Relationships

```
DataSource ─┬─ Municipality
            ├─ TransportationType (implicit)
            ├─ Route ──┬── Schedule (0..n)
            │          └── Fare (0..1 per route in practice)
            ├─ Terminal
            └─ FAQ
Municipality ── Route (origin/destination) / Terminal / FAQ
Operator ── Route / Schedule / Fare
TransportationType ── Operator / Route / Terminal
```

Exactly one dataset may hold a given identifier. `migrate-v2.mjs` never deletes
records; demos stay in the bundle flagged `is_sample_demo`.

## 8. Validation rules

Validation runs automatically at module load (`databaseService` imports
`assertValidDatasets`) and fails the build/runtime loudly.

| Rule | Severity |
|---|---|
| Zod schema: required fields, primitive types, enum domains, coordinate ranges | error |
| Duplicate IDs within a collection | error |
| Broken foreign keys (route/terminal/faq/fare/schedule/operator/source) | error |
| Self-route not declared `intra_municipality` | error |
| `intra_municipality` with different endpoints | error |
| Stop sequence not starting with `origin` / ending with `destination` / not increasing | error |
| Verified dimension without `evidence.source_id` | warning |
| Latitude present without longitude (or vice versa) | warning |
| Fare amount without currency | warning |
| Demo flag mismatch between route and its fare/schedule | warning |

Run it directly:

```bash
npm run validate:data
```

Diagnostics contain record paths and reasons only. `enrichRoute()` throws instead
of silently returning `null`, so a broken relation can never render a half-empty
card.

## 9. Migration process

1. Work on a feature branch.
2. Add the new optional fields to the schema and Zod definitions first.
3. Run `npm run migrate:v2` (idempotent; skips records that already carry
   `direction`).
4. Run `npm run validate:data` — must report 0 errors.
5. Run `npm test` and `npm run build`.
6. Update `docs/known-gaps.md` if the migration changes what is missing.

The migration writes only null/empty defaults. It never guesses a value.

## 10. Known gaps after migration

See [`docs/known-gaps.md`](./known-gaps.md).
