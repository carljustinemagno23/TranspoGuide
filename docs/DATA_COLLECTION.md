# TranspoGuide — Geographic Data Collection

Every coordinate, barangay, contact and terminal in the dataset is currently
`null`. Nothing has been guessed. This folder holds the fieldwork templates used
to fill those gaps.

Regenerate the templates after a migration:

```bash
node scripts/generate-collection-templates.mjs
```

| File | Rows | Purpose |
|---|---|---|
| `municipality-coordinates.csv` | 18 | Poblacion point for each of the 18 municipalities |
| `terminal-coordinates.csv` | 8 | Location and contact for the 8 recorded terminals |
| `missing-terminals.csv` | 13 | Municipalities with **no** terminal record at all |

## Collection rules

1. **One pair, one source.** Every latitude/longitude pair needs a
   `coordinate_source` (e.g. a survey GPS reading, an official LGU map, or a
   named mapping service) and a `verified_by` role.
2. **Decimal degrees, WGS84.** Latitude first in the CSV, decimal point, at least
   five decimals. Do not paste DMS.
3. **Poblacion, not town hall.** The municipality point represents the public
   market / poblacion transport cluster, not an arbitrary building.
4. **Terminals are surveyed, not inferred.** A terminal row exists only after
   someone confirms the place on site. Do not create a terminal because a route
   mentions a stop.
5. **No private numbers.** Terminal and operator contacts must be public office
   or dispatcher lines, recorded with the role that supplied them.
6. **Barangay names come from the LGU**, spelled as the municipality spells them.

## Municipality template

| Column | Notes |
|---|---|
| `municipality_id` | Prefilled, do not change |
| `municipality_name`, `district_zone` | Prefilled for reference |
| `poblacion_barangay` | Barangay containing the poblacion |
| `latitude`, `longitude` | Decimal degrees, WGS84 |
| `coordinate_source` | Survey / map / LGU document |
| `verified_by` | Institution or role |
| `verified_on` | `YYYY-MM-DD` |

## Terminal template

| Column | Notes |
|---|---|
| `terminal_id`, `terminal_name`, `municipality_id`, `address_or_location` | Prefilled |
| `barangay` | Surveyed |
| `latitude`, `longitude` | Decimal degrees, WGS84 |
| `contact_phone`, `contact_email`, `office_hours` | Public office/dispatcher only |
| `source_id` | Must already exist in `dataSources.json` |
| `verified_by`, `verified_on` | Who confirmed it, and when |

## Municipalities without a terminal record (13)

`missing-terminals.csv` lists Anini-y, Barbaza, Belison, Bugasong, Caluya,
Hamtic, Laua-an, Libertad, Patnongon, San Remigio, Sebaste, Tobias Fornier and
Valderrama. Only San Jose de Buenavista, Culasi, Sibalom, Pandan and Tibiao
currently have terminal records (7 production terminals plus 1 demo record).

## Importing collected data

1. Fill a copy of the CSV — never the template itself.
2. Add or confirm the `source_id` in `src/data/dataSources.json` first.
3. Apply the values to `src/data/municipalities.json` or
   `src/data/transportRecords.json`.
4. Update the matching verification dimension to `Verified` with the evidence.
5. Run `npm run validate:data`, `npm test`, `npm run build`.

## Not collected yet

- Route geometry (`LineString`) for any corridor.
- Road distance and travel time for any route.
- Barangay-level endpoints for any route.
- Any terminal in 13 of 18 municipalities.
- Any operator phone, email or office hours.
