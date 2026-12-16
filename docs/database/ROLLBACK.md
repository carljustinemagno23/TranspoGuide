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

This removes tables, constraints, indexes, and triggers. It also removes all
data in those tables. Use only in development or with explicit owner approval.

## Data re-seeding (not a rollback)

The migration script is idempotent (upserts by primary key). To re-seed from
the JSON source of truth, run:

```bash
npx tsx scripts/migrate-to-supabase.ts --apply
```

This upserts current JSON values over existing rows. It does not remove rows
that are absent from the JSON source. It does not restore previous database
values. It is not a full rollback.

To inspect changes without writing:

```bash
npx tsx scripts/migrate-to-supabase.ts
```

## Restoring previous database values

To restore previous values, use a database backup or point-in-time recovery
provided by Supabase. The migration script cannot restore deleted or changed
values because it does not keep a history of prior rows.

## Rolling back a migration

A true migration rollback removes schema changes and restores the prior
database state. Upserts alone cannot do this. To roll back:

1. Restore the database from a backup taken before the migration.
2. Or run the schema rollback SQL above, then re-apply the previous schema
   version from version control.

## Notes

- Do not apply schema or data changes to production without explicit owner
  approval.
- The existing Ireland Supabase project must not be modified or deleted.
- Re-seeding is not a rollback. Upserts do not remove records absent from the
  source dataset.
