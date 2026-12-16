#!/usr/bin/env node
/**
 * TranspoGuide — Schema v1 -> v2 migration.
 *
 * Contract:
 *  - Every existing field and value is preserved verbatim.
 *  - No transportation fact is invented: unknown values become null / [].
 *  - No record is deleted, and no verification state is upgraded.
 *  - Running twice is a no-op (idempotent).
 *
 * Usage: node scripts/migrate-v2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(import.meta.url), '../..');
const dataDir = path.join(root, 'src/data');

const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
const write = (name, value) =>
  fs.writeFileSync(path.join(dataDir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');

/** Map the legacy single status into a v2 dimension state. Never upgrades. */
function toState(status) {
  if (status === 'Verified') return 'Verified';
  if (status === 'Pending verification') return 'Pending verification';
  return 'Unverified';
}

function dimension(status, { sourceId = null, verifiedOn = null, notes = null, verifiedBy = null } = {}) {
  return {
    status: toState(status),
    evidence: {
      source_id: sourceId,
      notes,
      verified_by: verifiedBy,
      verified_on: status === 'Verified' ? verifiedOn : null,
    },
  };
}

const municipalities = read('municipalities.json');
const records = read('transportRecords.json');
const sources = read('dataSources.json');

const sourceById = new Map(sources.map((s) => [s.source_id, s]));
const municipalityById = new Map(municipalities.map((m) => [m.municipality_id, m]));
const fareByRoute = new Map(records.fares.map((f) => [f.route_id, f]));

const migratedMunicipalities = municipalities.map((m) => ({
  ...m,
  latitude: m.latitude ?? null,
  longitude: m.longitude ?? null,
  poblacion_barangay: m.poblacion_barangay ?? null,
}));

const migratedOperators = records.operators.map((o) => ({
  ...o,
  contact: o.contact ?? { phone: null, email: null, office_hours: null },
}));

const migratedRoutes = records.routes.map((r) => {
  if (r.direction) return r; // already migrated

  const origin = municipalityById.get(r.origin_municipality_id);
  const destination = municipalityById.get(r.destination_municipality_id);
  const source = sourceById.get(r.source_id);
  const isIntra = r.origin_municipality_id === r.destination_municipality_id;
  const fare = fareByRoute.get(r.route_id);

  const stops = [
    {
      sequence: 1,
      name: origin?.municipality_name ?? r.origin_municipality_id,
      municipality_id: r.origin_municipality_id,
      barangay: r.origin_barangay ?? null,
      latitude: null,
      longitude: null,
      kind: 'origin',
    },
    {
      sequence: 2,
      name: isIntra
        ? r.dropoff_location
        : destination?.municipality_name ?? r.destination_municipality_id,
      municipality_id: r.destination_municipality_id,
      barangay: r.destination_barangay ?? null,
      latitude: null,
      longitude: null,
      kind: 'destination',
    },
  ];

  return {
    ...r,
    direction: isIntra ? 'intra_municipality' : 'origin_to_destination',
    stops,
    distance_km: r.distance_km ?? null,
    travel_time_min: r.travel_time_min ?? null,
    frequency: r.frequency ?? null,
    origin_barangay: r.origin_barangay ?? null,
    destination_barangay: r.destination_barangay ?? null,
    origin_latitude: r.origin_latitude ?? null,
    origin_longitude: r.origin_longitude ?? null,
    destination_latitude: r.destination_latitude ?? null,
    destination_longitude: r.destination_longitude ?? null,
    geometry: r.geometry ?? null,
    verification: {
      corridor: dimension(r.verification_status, {
        sourceId: r.source_id,
        verifiedOn: source?.verification_date ?? null,
        notes: 'Migrated from v1 route verification_status.',
        verifiedBy: r.verified_by ?? null,
      }),
      operational: dimension('Pending verification', {
        sourceId: r.source_id,
        notes:
          'v1 did not separate operational verification (mode, operator, boarding, drop-off, direction, stops, schedule). Kept pending until field verification.',
      }),
      tariff: fare
        ? dimension(fare.verification_status, {
            notes: 'Migrated from the v1 fare record for this route.',
          })
        : dimension('Information unavailable', {
            notes: 'No fare record exists for this route.',
          }),
    },
    verified_by: r.verified_by ?? null,
    verified_on: r.verification_status === 'Verified' ? source?.verification_date ?? null : null,
  };
});

const migratedFares = records.fares.map((f) => ({
  ...f,
  amount: f.amount ?? null,
  currency: f.currency ?? null,
  fare_matrix: f.fare_matrix ?? null,
  passenger_categories: f.passenger_categories ?? [],
  discount_conditions: f.discount_conditions ?? [],
  source_id: f.source_id ?? null,
  verification_date: f.verification_date ?? null,
  verification: f.verification ?? dimension(f.verification_status, {
    notes: 'Migrated from v1 fare verification_status.',
  }),
}));

const migratedSchedules = records.schedules.map((s) => ({
  ...s,
  operating_days: Array.isArray(s.operating_days)
    ? s.operating_days
    : [],
  operating_days_note:
    s.operating_days_note ??
    (typeof s.operating_days === 'string' ? s.operating_days : ''),
  departure_times: s.departure_times ?? [],
  first_departure: s.first_departure ?? null,
  last_departure: s.last_departure ?? null,
  departure_frequency: s.departure_frequency ?? null,
  seasonal_availability: s.seasonal_availability ?? null,
  verification: s.verification ?? dimension(s.verification_status, {
    notes: 'Migrated from v1 schedule verification_status.',
  }),
}));

const migratedTerminals = records.terminals.map((t) => ({
  ...t,
  latitude: t.latitude ?? null,
  longitude: t.longitude ?? null,
  barangay: t.barangay ?? null,
  contact: t.contact ?? { phone: null, email: null, office_hours: null },
}));

write('municipalities.json', migratedMunicipalities);
write('transportRecords.json', {
  operators: migratedOperators,
  routes: migratedRoutes,
  schedules: migratedSchedules,
  fares: migratedFares,
  terminals: migratedTerminals,
});
write('datasetVersion.json', {
  schema_version: 2,
  migrated_at: new Date().toISOString().slice(0, 10),
  migration: 'scripts/migrate-v2.mjs',
  notes:
    'Schema v2 adds three-dimensional verification, structured fares/schedules, contacts, route direction/stops and nullable geography. No values were invented.',
});

console.log('Migrated to schema v2:');
console.log(`  municipalities: ${migratedMunicipalities.length}`);
console.log(`  routes:         ${migratedRoutes.length}`);
console.log(`  fares:          ${migratedFares.length}`);
console.log(`  schedules:      ${migratedSchedules.length}`);
console.log(`  terminals:      ${migratedTerminals.length}`);
