# TranspoGuide Antique — Verification Guide (Phase 5)

## Independent dimensions

Each route keeps three verification dimensions. They never imply each other.

| Dimension | Question it answers |
|---|---|
| `corridor` | Is the connection between the two places established by evidence? |
| `operational` | Are mode, operator, boarding/drop-off, direction, stops and schedule field-verified? |
| `tariff` | Has the fare been checked against an authoritative tariff? |

Fare records and schedule records also carry their own `verification` dimension.

## States

| State | Meaning | Counts as verified? |
|---|---|---|
| `Verified` | Evidence exists and has a source id and date | Yes |
| `Pending verification` | Evidence suggested but not confirmed | No |
| `Unverified` | No check has been done | No |
| `Outdated` | Once verified, now stale | No |
| `Rejected` | Checked and rejected | No |
| `Needs re-verification` | Evidence changed or expired; re-check needed | No |
| `Not applicable` | Dimension does not apply (for example, a free service) | No |

Legacy `verification_status` values remain for compatibility (`Verified`, `Pending verification`, `Information unavailable`). New code must read the `verification` dimensions.

## Source tracking

Every verified dimension must record:

- `source_id` — must exist in `src/data/dataSources.json`
- `verified_by` — an institution or role, never a private individual
- `verified_on` — ISO date `YYYY-MM-DD`
- `notes` — what was checked

`npm run report:data` counts verified dimensions with a source id, a date and `verified_by` in `docs/data/DATA_COMPLETENESS_REPORT.md`.

## Rules

1. Never mark a record as verified without evidence.
2. Never upgrade a record during migration.
3. Never fill a missing fare, schedule, distance, time, coordinate, operator or terminal by guesswork.
4. Demo records (`is_sample_demo: true`) are excluded from production counts and search results.
5. Pending and unverified buckets are independent from corridor status.

## Protected verification workflow

No administrative interface is exposed to ordinary users. Verification is a maintainer workflow:

1. Confirm the evidence against a registered source.
2. Update the record in `src/data/*.json` on a feature branch.
3. Set the matching dimension status and evidence fields. Change only the dimension that was checked.
4. Run `npm run validate:data`, `npm test`, `npm run report:data`, `npm run build`.
5. Open the branch for owner review. The owner merges by hand.

Any future data-management interface must stay behind an authenticated, separately protected route and must never ship in the public bundle. That interface does not exist yet.
