# Rollback (Phase 8.2)

## Schema rollback

To remove the Phase 8.2 schema from a database (development only, never
production without approval):

```sql
drop table if exists dataset_versions cascade;
drop table if exists faqs cascade;
drop table if exists terminals cascade;
drop table if exists fares cascade;
drop table if exists schedules cascade;
drop table if exists route_stops cascade;
drop table if exists routes cascade;
drop table if exists operators cascade;
drop table if exists transportation_types cascade;
drop table if exists municipalities cascade;
drop table if exists data_sources cascade;
drop function if exists set_updated_at();
```

## Data rollback

The migration script is idempotent (upserts by primary key). To re-seed from
the JSON source of truth, run:

```bash
npx tsx scripts/migrate-to-supabase.ts
```

To inspect changes without writing:

```bash
npx tsx scripts/migrate-to-supabase.ts --dry-run
```

## Notes

- Do not apply schema or data changes to production without explicit owner
  approval.
- The existing Ireland Supabase project must not be modified or deleted.
