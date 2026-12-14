# TranspoGuide — Verification Rules

TranspoGuide records three independent verification dimensions for every route.
They answer different questions and are never collapsed into a single badge.

| Dimension | Question | Stored at |
|---|---|---|
| Corridor | Does this connection between two places exist? | `route.verification.corridor` |
| Operational | Are mode, operator, boarding point, drop-off, direction, stops and schedule confirmed on the ground? | `route.verification.operational` |
| Tariff | Has the fare been checked against an authoritative tariff? | `route.verification.tariff` (and `fare.verification`) |

## States

| State | Meaning | UI label |
|---|---|---|
| `Verified` | An authoritative source supports the claim, and the evidence carries a source and a date. | Verified |
| `Pending verification` | A plausible claim exists but has not been confirmed. | Pending |
| `Unverified` | Nothing supports the claim yet. | Unverified |
| `Outdated` | Once verified, but the evidence is older than the review window. | Outdated |
| `Not applicable` | The dimension does not apply (e.g. a fare dimension for a free service). | N/A |

## Rules

1. **No general "Verified" badge.** The UI renders three badges
   (`src/components/VerificationBadges.tsx`). A route with a verified corridor
   still shows pending operations and unverified tariffs.
2. **Evidence is required.** A dimension marked `Verified` must reference a
   `source_id` in `dataSources.json` and carry `verified_on`. Missing evidence is
   a validation warning and must be fixed before publishing.
3. **Dimensions do not imply each other.** Confirming that a bus corridor exists
   says nothing about its schedule, boarding bay or fare.
4. **Counts are per dimension.** The dashboard reports *verified corridors*,
   *verified operations*, *verified fares* and *verified schedules* separately.
   It never reports "verified routes".
5. **Demos are excluded.** Records flagged `is_sample_demo` never appear in
   production views, production counts or search results.
6. **Never upgrade without evidence.** A record may move to `Verified` only when
   a new source is added to `dataSources.json` and cited in the evidence block.
   Migration code must never raise a status.

## What "Verified" does *not* mean

- It does not mean the fare is correct — check the tariff dimension.
- It does not mean a vehicle departs at a given time — check the schedule record
  and the operational dimension.
- It does not mean the coordinates are known — geography is a separate, currently
  empty field set.

## Verified `verified_by` values

`verified_by` names an institution or role (for example `LTFRB Region VI` or
`Culasi Tourism Office`), never a private individual. It is `null` for every
record today.

## Current status (schema v2, 2026-12-14)

| Dimension | Verified | Notes |
|---|---|---|
| Corridors | 15 of 21 production routes | Inherited from the v1 route status. |
| Operational | 0 of 21 | v1 never captured this; all are `Pending verification`. |
| Tariffs | 0 of 21 | No fare record is verified. |
| Schedules | 1 of 6 schedule records | All others are pending. |

## Reviewing a claim

1. Find the record in `src/data/*.json`.
2. Identify the dimension the claim belongs to.
3. Add or confirm the source in `dataSources.json` (`source_id`,
   `verification_date`).
4. Update the dimension's `status`, `evidence.source_id`, `evidence.verified_on`
   and (optionally) `evidence.notes`.
5. Run `npm run validate:data`, `npm test` and `npm run build`.
