# Migration Validation Report (Phase 8.2)

## Source of truth

JSON datasets under `src/data/` (Schema v2), validated by
`npm run validate:data` (0 errors, 0 warnings).

## Expected counts

| Table | Expected |
|---|---|
| data_sources | 5 |
| municipalities | 18 |
| transportation_types | 6 |
| operators | 7 |
| routes | 22 |
| route_stops | flattened from route stops |
| schedules | 6 |
| fares | 4 |
| terminals | 8 |
| faqs | 14 |
| dataset_versions | 1 |

## Validation steps

1. Run `npm run validate:data` (must pass with 0 errors).
2. Run `npm run lint` (must pass).
3. Run `npm test` (all suites pass).
4. Run `npx tsx scripts/migrate-to-supabase.ts --dry-run` and confirm counts.
5. Review `supabase/seed/seed_data.sql` if generated.
6. After applying to a non-production Supabase project, verify counts with:

```sql
select 'municipalities' as t, count(*) from municipalities
union all select 'routes', count(*) from routes
union all select 'operators', count(*) from operators;
```

## Automated tests

`src/tests/phase8DatabaseFoundation.test.ts` checks transform counts, ID
preservation, verification-state preservation, and SQL seed well-formedness.

## Known limitations

- No live database was modified in Phase 8.2.
- Authentication, RLS, realtime, reporting, and UI are deferred to later phases.
- The Ireland Supabase project is untouched.
