import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSourceData, toRows, generateSeedSql, sqlText, sqlArray, sqlJson, validateSourceData, getCredentials, isApplyMode, parseArgs } from '../../scripts/migrate-to-supabase.ts';

test('Phase 8.2: transform preserves record counts', () => {
  const rows = toRows(loadSourceData());
  assert.equal(rows.data_sources.length, 5);
  assert.equal(rows.municipalities.length, 18);
  assert.equal(rows.transportation_types.length, 6);
  assert.equal(rows.operators.length, 7);
  assert.equal(rows.routes.length, 22);
  assert.equal(rows.schedules.length, 6);
  assert.equal(rows.fares.length, 4);
  assert.equal(rows.terminals.length, 8);
  assert.equal(rows.faqs.length, 14);
  assert.equal(rows.dataset_versions.length, 1);
});

test('Phase 8.2: route_stops flattened with preserved sequences', () => {
  const rows = toRows(loadSourceData());
  const bundle = loadSourceData();
  const expected = bundle.transportRecords.routes.reduce(
    (n: number, r: any) => n + (r.stops?.length ?? 0),
    0
  );
  assert.equal(rows.route_stops.length, expected);
  // every stop references an existing route
  const routeIds = new Set(rows.routes.map((r: any) => r.route_id));
  for (const s of rows.route_stops) assert.ok(routeIds.has(s.route_id));
});

test('Phase 8.2: original IDs preserved', () => {
  const bundle = loadSourceData();
  const rows = toRows(bundle);
  const srcIds = new Set(bundle.municipalities.map((m: any) => m.municipality_id));
  const dbIds = new Set(rows.municipalities.map((m: any) => m.municipality_id));
  assert.deepEqual(srcIds, dbIds);
  const srcRouteIds = new Set(bundle.transportRecords.routes.map((r: any) => r.route_id));
  const dbRouteIds = new Set(rows.routes.map((r: any) => r.route_id));
  assert.deepEqual(srcRouteIds, dbRouteIds);
});

test('Phase 8.2: verification states preserved verbatim', () => {
  const bundle = loadSourceData();
  const rows = toRows(bundle);
  const srcRoute = bundle.transportRecords.routes[0];
  const dbRoute = rows.routes.find((r: any) => r.route_id === srcRoute.route_id)!;
  assert.equal(dbRoute.corridor_status, srcRoute.verification.corridor.status);
  assert.equal(dbRoute.operational_status, srcRoute.verification.operational.status);
  assert.equal(dbRoute.tariff_status, srcRoute.verification.tariff.status);
});

test('Phase 8.2: SQL seed generator is well-formed', () => {
  const rows = toRows(loadSourceData());
  const sql = generateSeedSql(rows);
  assert.match(sql, /^-- TranspoGuide seed data/);
  assert.ok(sql.includes('begin;'));
  assert.ok(sql.includes('commit;'));
  assert.ok(sql.includes('insert into municipalities'));
  assert.ok(sql.includes('insert into routes'));
});

test('Phase 8.2: no service-role key in frontend client', async () => {
  // sanity: supabaseClient only reads VITE_ vars
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/services/supabaseClient.ts', 'utf8');
  assert.ok(!src.includes('SERVICE_ROLE'));
  assert.ok(!src.includes('service_role'));
});


test('Phase 8.2: repeated migration SQL is idempotent', () => {
  const rows = toRows(loadSourceData());
  const a = generateSeedSql(rows);
  const b = generateSeedSql(rows);
  assert.equal(a, b);
  assert.ok(a.includes('on conflict (route_id, sequence)'));
  assert.ok(a.includes('on conflict (schema_version, migration)'));
});

test('Phase 8.2: route-stop conflict handling present', () => {
  const rows = toRows(loadSourceData());
  const sql = generateSeedSql(rows);
  assert.ok(sql.includes('on conflict (route_id, sequence) do update'));
});

test('Phase 8.2: dataset-version uniqueness in schema', async () => {
  const { readFileSync } = await import('node:fs');
  const schema = readFileSync('supabase/migrations/0001_initial_schema.sql', 'utf8');
  assert.ok(schema.includes('unique (schema_version, migration)'));
});

test('Phase 8.2: SQL escaping handles quotes', () => {
  assert.equal(sqlText("it's"), "'it''s'");
  assert.equal(sqlText(null), 'null');
  assert.equal(sqlJson({ a: "b'c" }), "'{\"a\":\"b''c\"}'::jsonb");
  assert.equal(sqlArray(['a', 'b']), "ARRAY['a', 'b']::text[]");
});

test('Phase 8.2: missing credentials returns null', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevVite = process.env.VITE_SUPABASE_URL;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.VITE_SUPABASE_URL;
  assert.equal(getCredentials(), null);
  if (prevUrl) process.env.SUPABASE_URL = prevUrl;
  if (prevKey) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  if (prevVite) process.env.VITE_SUPABASE_URL = prevVite;
});

test('Phase 8.2: no write without --apply', () => {
  const args = parseArgs([]);
  assert.equal(isApplyMode(args), false);
  const args2 = parseArgs(['--apply']);
  assert.equal(isApplyMode(args2), true);
  const args3 = parseArgs(['--apply', '--dry-run']);
  assert.equal(isApplyMode(args3), false);
});

test('Phase 8.2: source data validation passes', () => {
  const bundle = loadSourceData();
  const report = validateSourceData(bundle);
  assert.equal(report.ok, true);
});

test('Phase 8.2: SQL generation does not connect', () => {
  // generateSeedSql is pure; calling it must not require env
  const rows = toRows(loadSourceData());
  const sql = generateSeedSql(rows);
  assert.ok(sql.startsWith('-- TranspoGuide seed data'));
});

test('Phase 8.2: schema trigger creation is repeatable', async () => {
  const { readFileSync } = await import('node:fs');
  const schema = readFileSync('supabase/migrations/0001_initial_schema.sql', 'utf8');
  const bare = schema.match(/^create trigger /gim) || [];
  assert.equal(bare.length, 0, 'bare create trigger found');
  const orReplace = schema.match(/^create or replace trigger /gim) || [];
  assert.equal(orReplace.length, 10, 'expected 10 repeatable triggers');
});

test('Phase 8.2: sqlArray escapes apostrophes', () => {
  assert.equal(sqlArray(["it's"]), "ARRAY['it''s']::text[]");
});

test('Phase 8.2: sqlArray preserves double quotes', () => {
  assert.equal(sqlArray(['say "hi"']), "ARRAY['say \"hi\"']::text[]");
});

test('Phase 8.2: sqlArray preserves backslashes', () => {
  const B = String.fromCharCode(92);
  const Q = String.fromCharCode(34);
  // single literal backslash
  const single = 'a' + B + 'b';
  assert.equal(sqlArray([single]), 'ARRAY[' + "'" + single + "'" + ']::text[]');
  // multiple consecutive backslashes
  const multi = 'a' + B + B + 'b';
  assert.equal(sqlArray([multi]), 'ARRAY[' + "'" + multi + "'" + ']::text[]');
  // backslashes combined with apostrophes
  const apo = 'it' + B + "'" + 's' + B + 'path';
  assert.equal(sqlArray([apo]), 'ARRAY[' + "'" + 'it' + B + "''" + 's' + B + 'path' + "'" + ']::text[]');
  // backslashes combined with double quotes
  const dq = 'say ' + B + Q + 'hi' + B + Q + B + 'path';
  assert.equal(sqlArray([dq]), 'ARRAY[' + "'" + 'say ' + B + Q + 'hi' + B + Q + B + 'path' + "'" + ']::text[]');
});
test('Phase 8.2: sqlArray preserves commas and empty strings', () => {
  assert.equal(sqlArray(['a,b', '']), "ARRAY['a,b', '']::text[]");
});

test('Phase 8.2: sqlArray preserves unicode and Filipino/Kinaray-a', () => {
  assert.equal(sqlArray(['Mabuhay', 'Kumusta', 'Maayong']), "ARRAY['Mabuhay', 'Kumusta', 'Maayong']::text[]");
  const out = sqlArray(['Ñandú', 'café']);
  assert.ok(out.includes('Ñandú'));
  assert.ok(out.includes('café'));
});

test('Phase 8.2: sqlArray preserves exact values', () => {
  const values = ["it's", 'a"b', 'x\y', 'a,b', '', 'unicode: áéíóú', 'empty?'];
  const out = sqlArray(values);
  // each element round-trips through sqlText
  for (const v of values) {
    assert.ok(out.includes(sqlText(v)), 'missing ' + v);
  }
});

test('Phase 8.2: sqlArray empty array', () => {
  assert.equal(sqlArray([]), 'ARRAY[]::text[]');
});
