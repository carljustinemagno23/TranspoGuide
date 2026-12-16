/**
 * TranspoGuide - JSON to Supabase data migration (Phase 8.2).
 *
 * Reads the validated JSON datasets and upserts them into Supabase using the
 * service-role key. The service-role key is read from the environment only and
 * is never written to source control.
 *
 * Usage:
 *   npx tsx scripts/migrate-to-supabase.ts --dry-run
 *   npx tsx scripts/migrate-to-supabase.ts
 *   npx tsx scripts/migrate-to-supabase.ts --sql-out supabase/seed/seed_data.sql
 *
 * Flags:
 *   --dry-run     Print counts and a sample; do not write to Supabase (default).
 *   --apply       Write to Supabase (requires confirmation).
 *   --yes         Skip the interactive confirmation (use with --apply).
 *   --sql-out     Write a reviewable SQL seed file; never connects to Supabase.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { validateDatasets } from '../src/services/validationService.ts';
import * as readline from 'node:readline';

const root = path.resolve(fileURLToPath(import.meta.url), '../..');
const dataDir = path.join(root, 'src/data');

function readJson(name: string): any {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
}

// ---------------------------------------------------------------------------
// Types for transformed database rows.
// ---------------------------------------------------------------------------
export interface DbRows {
  data_sources: Record<string, any>[];
  municipalities: Record<string, any>[];
  transportation_types: Record<string, any>[];
  operators: Record<string, any>[];
  routes: Record<string, any>[];
  route_stops: Record<string, any>[];
  schedules: Record<string, any>[];
  fares: Record<string, any>[];
  terminals: Record<string, any>[];
  faqs: Record<string, any>[];
  dataset_versions: Record<string, any>[];
}

export function loadSourceData() {
  return {
    dataSources: readJson('dataSources.json'),
    datasetVersion: readJson('datasetVersion.json'),
    faqs: readJson('faqs.json'),
    municipalities: readJson('municipalities.json'),
    transportRecords: readJson('transportRecords.json'),
    transportationTypes: readJson('transportationTypes.json'),
  };
}

export function validateSourceData(bundle: any) {
  const report = validateDatasets(bundle);
  if (!report.ok) {
    const nl = String.fromCharCode(10);
    const msgs = report.issues.map((i) => i.path + ': ' + i.message).join(nl);
    throw new Error('Source data validation failed:' + nl + msgs);
  }
  return report;
}

export function getCredentials() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

export function isApplyMode(args: any) {
  return Boolean(args.apply) && !args.dryRun;
}

export function toRows(bundle: ReturnType<typeof loadSourceData>): DbRows {
  const { dataSources, datasetVersion, faqs, municipalities, transportRecords, transportationTypes } = bundle;
  const operators = transportRecords.operators ?? [];
  const routes = transportRecords.routes ?? [];
  const schedules = transportRecords.schedules ?? [];
  const fares = transportRecords.fares ?? [];
  const terminals = transportRecords.terminals ?? [];

  const data_sources = dataSources.map((s: any) => ({
    source_id: s.source_id,
    source_name: s.source_name,
    source_type: s.source_type,
    reference: s.reference,
    collection_date: s.collection_date,
    verification_date: s.verification_date,
  }));

  const municipalitiesRows = municipalities.map((m: any) => ({
    municipality_id: m.municipality_id,
    municipality_name: m.municipality_name,
    aliases: m.aliases ?? [],
    description: m.description,
    image: m.image,
    province: m.province ?? 'Antique',
    district_zone: m.district_zone,
    is_capital: m.is_capital ?? null,
    nearby_destinations: m.nearby_destinations ?? [],
    visual_theme: m.visual_theme,
    source_id: m.source_id,
    verification_status: m.verification_status,
    latitude: m.latitude ?? null,
    longitude: m.longitude ?? null,
    poblacion_barangay: m.poblacion_barangay ?? null,
  }));

  const transportation_types = transportationTypes.map((t: any) => ({
    transportation_type_id: t.transportation_type_id,
    type_name: t.type_name,
    aliases: t.aliases ?? [],
    description: t.description,
    image: t.image,
    icon_key: t.icon_key,
    availability_note: t.availability_note,
    verification_status: t.verification_status,
  }));

  const operatorsRows = operators.map((o: any) => ({
    operator_id: o.operator_id,
    operator_name: o.operator_name,
    transportation_type_id: o.transportation_type_id,
    contact_information: o.contact_information,
    verification_status: o.verification_status,
    is_sample_demo: Boolean(o.is_sample_demo),
    contact_phone: o.contact?.phone ?? null,
    contact_email: o.contact?.email ?? null,
    contact_office_hours: o.contact?.office_hours ?? null,
  }));

  const routesRows = routes.map((r: any) => ({
    route_id: r.route_id,
    origin_municipality_id: r.origin_municipality_id,
    destination_municipality_id: r.destination_municipality_id,
    transportation_type_id: r.transportation_type_id,
    operator_id: r.operator_id,
    route_description: r.route_description,
    boarding_location: r.boarding_location,
    dropoff_location: r.dropoff_location,
    availability_status: r.availability_status,
    verification_status: r.verification_status,
    source_id: r.source_id,
    is_sample_demo: Boolean(r.is_sample_demo),
    direction: r.direction,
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
    verified_by: r.verified_by ?? null,
    verified_on: r.verified_on ?? null,
    corridor_status: r.verification?.corridor?.status ?? 'Unverified',
    corridor_source_id: r.verification?.corridor?.evidence?.source_id ?? null,
    corridor_notes: r.verification?.corridor?.evidence?.notes ?? null,
    corridor_verified_by: r.verification?.corridor?.evidence?.verified_by ?? null,
    corridor_verified_on: r.verification?.corridor?.evidence?.verified_on ?? null,
    operational_status: r.verification?.operational?.status ?? 'Unverified',
    operational_source_id: r.verification?.operational?.evidence?.source_id ?? null,
    operational_notes: r.verification?.operational?.evidence?.notes ?? null,
    operational_verified_by: r.verification?.operational?.evidence?.verified_by ?? null,
    operational_verified_on: r.verification?.operational?.evidence?.verified_on ?? null,
    tariff_status: r.verification?.tariff?.status ?? 'Unverified',
    tariff_source_id: r.verification?.tariff?.evidence?.source_id ?? null,
    tariff_notes: r.verification?.tariff?.evidence?.notes ?? null,
    tariff_verified_by: r.verification?.tariff?.evidence?.verified_by ?? null,
    tariff_verified_on: r.verification?.tariff?.evidence?.verified_on ?? null,
  }));

  const route_stops: Record<string, any>[] = [];
  for (const r of routes) {
    for (const stop of r.stops ?? []) {
      route_stops.push({
        route_id: r.route_id,
        sequence: stop.sequence,
        name: stop.name,
        municipality_id: stop.municipality_id ?? null,
        barangay: stop.barangay ?? null,
        latitude: stop.latitude ?? null,
        longitude: stop.longitude ?? null,
        kind: stop.kind,
      });
    }
  }

  const schedulesRows = schedules.map((s: any) => ({
    schedule_id: s.schedule_id,
    route_id: s.route_id,
    operator_id: s.operator_id,
    departure_time: s.departure_time,
    operating_days: s.operating_days ?? [],
    operating_days_note: s.operating_days_note,
    availability_status: s.availability_status,
    verification_status: s.verification_status,
    is_sample_demo: Boolean(s.is_sample_demo),
    departure_times: s.departure_times ?? [],
    first_departure: s.first_departure ?? null,
    last_departure: s.last_departure ?? null,
    departure_frequency: s.departure_frequency ?? null,
    seasonal_availability: s.seasonal_availability ?? null,
    verification_status_dim: s.verification?.status ?? 'Unverified',
    verification_source_id: s.verification?.evidence?.source_id ?? null,
    verification_notes: s.verification?.evidence?.notes ?? null,
    verification_verified_by: s.verification?.evidence?.verified_by ?? null,
    verification_verified_on: s.verification?.evidence?.verified_on ?? null,
  }));


  const faresRows = fares.map((f: any) => ({
    fare_id: f.fare_id,
    route_id: f.route_id,
    operator_id: f.operator_id,
    fare_amount: f.fare_amount,
    fare_type: f.fare_type,
    effective_date: f.effective_date,
    verification_status: f.verification_status,
    is_sample_demo: Boolean(f.is_sample_demo),
    amount: f.amount ?? null,
    currency: f.currency ?? null,
    fare_matrix: f.fare_matrix ?? null,
    passenger_categories: f.passenger_categories ?? [],
    discount_conditions: f.discount_conditions ?? [],
    source_id: f.source_id ?? null,
    verification_date: f.verification_date ?? null,
    verification_status_dim: f.verification?.status ?? 'Unverified',
    verification_source_id: f.verification?.evidence?.source_id ?? null,
    verification_notes: f.verification?.evidence?.notes ?? null,
    verification_verified_by: f.verification?.evidence?.verified_by ?? null,
    verification_verified_on: f.verification?.evidence?.verified_on ?? null,
  }));

  const terminalsRows = terminals.map((t: any) => ({
    terminal_id: t.terminal_id,
    terminal_name: t.terminal_name,
    municipality_id: t.municipality_id,
    address_or_location: t.address_or_location,
    transportation_type_id: t.transportation_type_id,
    contact_information: t.contact_information,
    verification_status: t.verification_status,
    source_id: t.source_id,
    is_sample_demo: Boolean(t.is_sample_demo),
    latitude: t.latitude ?? null,
    longitude: t.longitude ?? null,
    barangay: t.barangay ?? null,
    contact_phone: t.contact?.phone ?? null,
    contact_email: t.contact?.email ?? null,
    contact_office_hours: t.contact?.office_hours ?? null,
  }));

  const faqsRows = faqs.map((f: any) => ({
    faq_id: f.faq_id,
    intent: f.intent,
    question_en: f.question_en,
    question_fil: f.question_fil,
    question_kar: f.question_kar,
    answer_en: f.answer_en,
    answer_fil: f.answer_fil,
    answer_kar: f.answer_kar,
    keywords_en: f.keywords_en ?? [],
    keywords_fil: f.keywords_fil ?? [],
    keywords_kar: f.keywords_kar ?? [],
    municipality_id: f.municipality_id ?? null,
    related_route_id: f.related_route_id ?? null,
    related_terminal_id: f.related_terminal_id ?? null,
    verification_status: f.verification_status,
    source_id: f.source_id,
  }));

  const dataset_versions = [{
    schema_version: datasetVersion.schema_version,
    migrated_at: datasetVersion.migrated_at,
    migration: datasetVersion.migration,
    notes: datasetVersion.notes,
  }];

  return {
    data_sources: data_sources,
    municipalities: municipalitiesRows,
    transportation_types: transportation_types,
    operators: operatorsRows,
    routes: routesRows,
    route_stops: route_stops,
    schedules: schedulesRows,
    fares: faresRows,
    terminals: terminalsRows,
    faqs: faqsRows,
    dataset_versions: dataset_versions,
  };
}

// SQL helpers for --sql-out
export function sqlText(v: any): string {
  if (v === null || v === undefined) return 'null';
  return `'${String(v).replace(/'/g, "''")}'`;
}
export function sqlArray(arr: any[]): string {
  if (!arr || arr.length === 0) return "'{}'";
  const items = arr.map((v) => `"${String(v).replace(/"/g, '\\"')}"`).join(',');
  return `'{${items}}'`;
}
export function sqlJson(v: any): string {
  if (v === null || v === undefined) return 'null';
  return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
}

export function generateSeedSql(rows: DbRows): string {
  const lines: string[] = [];
  lines.push('-- TranspoGuide seed data (generated by scripts/migrate-to-supabase.ts)');
  lines.push('-- Review before applying. Idempotent: uses ON CONFLICT DO UPDATE.');
  lines.push('begin;');
  lines.push('');

  for (const r of rows.data_sources) {
    lines.push(`insert into data_sources (source_id, source_name, source_type, reference, collection_date, verification_date) values (${sqlText(r.source_id)}, ${sqlText(r.source_name)}, ${sqlText(r.source_type)}, ${sqlText(r.reference)}, ${sqlText(r.collection_date)}, ${sqlText(r.verification_date)}) on conflict (source_id) do update set source_name=excluded.source_name, source_type=excluded.source_type, reference=excluded.reference, collection_date=excluded.collection_date, verification_date=excluded.verification_date;`);
  }
  lines.push('');

  for (const r of rows.municipalities) {
    lines.push(`insert into municipalities (municipality_id, municipality_name, aliases, description, image, province, district_zone, is_capital, nearby_destinations, visual_theme, source_id, verification_status, latitude, longitude, poblacion_barangay) values (${sqlText(r.municipality_id)}, ${sqlText(r.municipality_name)}, ${sqlArray(r.aliases)}, ${sqlText(r.description)}, ${sqlText(r.image)}, ${sqlText(r.province)}, ${sqlText(r.district_zone)}, ${r.is_capital === null ? 'null' : r.is_capital}, ${sqlArray(r.nearby_destinations)}, ${sqlText(r.visual_theme)}, ${sqlText(r.source_id)}, ${sqlText(r.verification_status)}, ${r.latitude === null ? 'null' : r.latitude}, ${r.longitude === null ? 'null' : r.longitude}, ${sqlText(r.poblacion_barangay)}) on conflict (municipality_id) do update set municipality_name=excluded.municipality_name, aliases=excluded.aliases, description=excluded.description, image=excluded.image, province=excluded.province, district_zone=excluded.district_zone, is_capital=excluded.is_capital, nearby_destinations=excluded.nearby_destinations, visual_theme=excluded.visual_theme, source_id=excluded.source_id, verification_status=excluded.verification_status, latitude=excluded.latitude, longitude=excluded.longitude, poblacion_barangay=excluded.poblacion_barangay;`);
  }
  lines.push('');

  for (const r of rows.transportation_types) {
    lines.push(`insert into transportation_types (transportation_type_id, type_name, aliases, description, image, icon_key, availability_note, verification_status) values (${sqlText(r.transportation_type_id)}, ${sqlText(r.type_name)}, ${sqlArray(r.aliases)}, ${sqlText(r.description)}, ${sqlText(r.image)}, ${sqlText(r.icon_key)}, ${sqlText(r.availability_note)}, ${sqlText(r.verification_status)}) on conflict (transportation_type_id) do update set type_name=excluded.type_name, aliases=excluded.aliases, description=excluded.description, image=excluded.image, icon_key=excluded.icon_key, availability_note=excluded.availability_note, verification_status=excluded.verification_status;`);
  }
  lines.push('');

  for (const r of rows.operators) {
    lines.push(`insert into operators (operator_id, operator_name, transportation_type_id, contact_information, verification_status, is_sample_demo, contact_phone, contact_email, contact_office_hours) values (${sqlText(r.operator_id)}, ${sqlText(r.operator_name)}, ${sqlText(r.transportation_type_id)}, ${sqlText(r.contact_information)}, ${sqlText(r.verification_status)}, ${r.is_sample_demo}, ${sqlText(r.contact_phone)}, ${sqlText(r.contact_email)}, ${sqlText(r.contact_office_hours)}) on conflict (operator_id) do update set operator_name=excluded.operator_name, transportation_type_id=excluded.transportation_type_id, contact_information=excluded.contact_information, verification_status=excluded.verification_status, is_sample_demo=excluded.is_sample_demo, contact_phone=excluded.contact_phone, contact_email=excluded.contact_email, contact_office_hours=excluded.contact_office_hours;`);
  }
  lines.push('');

  for (const r of rows.routes) {
    lines.push(`insert into routes (route_id, origin_municipality_id, destination_municipality_id, transportation_type_id, operator_id, route_description, boarding_location, dropoff_location, availability_status, verification_status, source_id, is_sample_demo, direction, distance_km, travel_time_min, frequency, origin_barangay, destination_barangay, origin_latitude, origin_longitude, destination_latitude, destination_longitude, geometry, verified_by, verified_on, corridor_status, corridor_source_id, corridor_notes, corridor_verified_by, corridor_verified_on, operational_status, operational_source_id, operational_notes, operational_verified_by, operational_verified_on, tariff_status, tariff_source_id, tariff_notes, tariff_verified_by, tariff_verified_on) values (${sqlText(r.route_id)}, ${sqlText(r.origin_municipality_id)}, ${sqlText(r.destination_municipality_id)}, ${sqlText(r.transportation_type_id)}, ${sqlText(r.operator_id)}, ${sqlText(r.route_description)}, ${sqlText(r.boarding_location)}, ${sqlText(r.dropoff_location)}, ${sqlText(r.availability_status)}, ${sqlText(r.verification_status)}, ${sqlText(r.source_id)}, ${r.is_sample_demo}, ${sqlText(r.direction)}, ${r.distance_km === null ? 'null' : r.distance_km}, ${r.travel_time_min === null ? 'null' : r.travel_time_min}, ${sqlText(r.frequency)}, ${sqlText(r.origin_barangay)}, ${sqlText(r.destination_barangay)}, ${r.origin_latitude === null ? 'null' : r.origin_latitude}, ${r.origin_longitude === null ? 'null' : r.origin_longitude}, ${r.destination_latitude === null ? 'null' : r.destination_latitude}, ${r.destination_longitude === null ? 'null' : r.destination_longitude}, ${sqlJson(r.geometry)}, ${sqlText(r.verified_by)}, ${sqlText(r.verified_on)}, ${sqlText(r.corridor_status)}, ${sqlText(r.corridor_source_id)}, ${sqlText(r.corridor_notes)}, ${sqlText(r.corridor_verified_by)}, ${sqlText(r.corridor_verified_on)}, ${sqlText(r.operational_status)}, ${sqlText(r.operational_source_id)}, ${sqlText(r.operational_notes)}, ${sqlText(r.operational_verified_by)}, ${sqlText(r.operational_verified_on)}, ${sqlText(r.tariff_status)}, ${sqlText(r.tariff_source_id)}, ${sqlText(r.tariff_notes)}, ${sqlText(r.tariff_verified_by)}, ${sqlText(r.tariff_verified_on)}) on conflict (route_id) do update set origin_municipality_id=excluded.origin_municipality_id, destination_municipality_id=excluded.destination_municipality_id, transportation_type_id=excluded.transportation_type_id, operator_id=excluded.operator_id, route_description=excluded.route_description, boarding_location=excluded.boarding_location, dropoff_location=excluded.dropoff_location, availability_status=excluded.availability_status, verification_status=excluded.verification_status, source_id=excluded.source_id, is_sample_demo=excluded.is_sample_demo, direction=excluded.direction, distance_km=excluded.distance_km, travel_time_min=excluded.travel_time_min, frequency=excluded.frequency, origin_barangay=excluded.origin_barangay, destination_barangay=excluded.destination_barangay, origin_latitude=excluded.origin_latitude, origin_longitude=excluded.origin_longitude, destination_latitude=excluded.destination_latitude, destination_longitude=excluded.destination_longitude, geometry=excluded.geometry, verified_by=excluded.verified_by, verified_on=excluded.verified_on, corridor_status=excluded.corridor_status, corridor_source_id=excluded.corridor_source_id, corridor_notes=excluded.corridor_notes, corridor_verified_by=excluded.corridor_verified_by, corridor_verified_on=excluded.corridor_verified_on, operational_status=excluded.operational_status, operational_source_id=excluded.operational_source_id, operational_notes=excluded.operational_notes, operational_verified_by=excluded.operational_verified_by, operational_verified_on=excluded.operational_verified_on, tariff_status=excluded.tariff_status, tariff_source_id=excluded.tariff_source_id, tariff_notes=excluded.tariff_notes, tariff_verified_by=excluded.tariff_verified_by, tariff_verified_on=excluded.tariff_verified_on;`);
  }
  lines.push('');

  for (const r of rows.route_stops) {
    lines.push(`insert into route_stops (route_id, sequence, name, municipality_id, barangay, latitude, longitude, kind) values (${sqlText(r.route_id)}, ${r.sequence}, ${sqlText(r.name)}, ${sqlText(r.municipality_id)}, ${sqlText(r.barangay)}, ${r.latitude === null ? 'null' : r.latitude}, ${r.longitude === null ? 'null' : r.longitude}, ${sqlText(r.kind)}) on conflict (route_id, sequence) do update set name=excluded.name, municipality_id=excluded.municipality_id, barangay=excluded.barangay, latitude=excluded.latitude, longitude=excluded.longitude, kind=excluded.kind;`);
  }
  lines.push('');

  for (const r of rows.schedules) {
    lines.push(`insert into schedules (schedule_id, route_id, operator_id, departure_time, operating_days, operating_days_note, availability_status, verification_status, is_sample_demo, departure_times, first_departure, last_departure, departure_frequency, seasonal_availability, verification_status_dim, verification_source_id, verification_notes, verification_verified_by, verification_verified_on) values (${sqlText(r.schedule_id)}, ${sqlText(r.route_id)}, ${sqlText(r.operator_id)}, ${sqlText(r.departure_time)}, ${sqlArray(r.operating_days)}, ${sqlText(r.operating_days_note)}, ${sqlText(r.availability_status)}, ${sqlText(r.verification_status)}, ${r.is_sample_demo}, ${sqlArray(r.departure_times)}, ${sqlText(r.first_departure)}, ${sqlText(r.last_departure)}, ${sqlText(r.departure_frequency)}, ${sqlText(r.seasonal_availability)}, ${sqlText(r.verification_status_dim)}, ${sqlText(r.verification_source_id)}, ${sqlText(r.verification_notes)}, ${sqlText(r.verification_verified_by)}, ${sqlText(r.verification_verified_on)}) on conflict (schedule_id) do update set route_id=excluded.route_id, operator_id=excluded.operator_id, departure_time=excluded.departure_time, operating_days=excluded.operating_days, operating_days_note=excluded.operating_days_note, availability_status=excluded.availability_status, verification_status=excluded.verification_status, is_sample_demo=excluded.is_sample_demo, departure_times=excluded.departure_times, first_departure=excluded.first_departure, last_departure=excluded.last_departure, departure_frequency=excluded.departure_frequency, seasonal_availability=excluded.seasonal_availability, verification_status_dim=excluded.verification_status_dim, verification_source_id=excluded.verification_source_id, verification_notes=excluded.verification_notes, verification_verified_by=excluded.verification_verified_by, verification_verified_on=excluded.verification_verified_on;`);
  }
  lines.push('');

  for (const r of rows.fares) {
    lines.push(`insert into fares (fare_id, route_id, operator_id, fare_amount, fare_type, effective_date, verification_status, is_sample_demo, amount, currency, fare_matrix, passenger_categories, discount_conditions, source_id, verification_date, verification_status_dim, verification_source_id, verification_notes, verification_verified_by, verification_verified_on) values (${sqlText(r.fare_id)}, ${sqlText(r.route_id)}, ${sqlText(r.operator_id)}, ${sqlText(r.fare_amount)}, ${sqlText(r.fare_type)}, ${sqlText(r.effective_date)}, ${sqlText(r.verification_status)}, ${r.is_sample_demo}, ${r.amount === null ? 'null' : r.amount}, ${sqlText(r.currency)}, ${sqlJson(r.fare_matrix)}, ${sqlArray(r.passenger_categories)}, ${sqlArray(r.discount_conditions)}, ${sqlText(r.source_id)}, ${sqlText(r.verification_date)}, ${sqlText(r.verification_status_dim)}, ${sqlText(r.verification_source_id)}, ${sqlText(r.verification_notes)}, ${sqlText(r.verification_verified_by)}, ${sqlText(r.verification_verified_on)}) on conflict (fare_id) do update set route_id=excluded.route_id, operator_id=excluded.operator_id, fare_amount=excluded.fare_amount, fare_type=excluded.fare_type, effective_date=excluded.effective_date, verification_status=excluded.verification_status, is_sample_demo=excluded.is_sample_demo, amount=excluded.amount, currency=excluded.currency, fare_matrix=excluded.fare_matrix, passenger_categories=excluded.passenger_categories, discount_conditions=excluded.discount_conditions, source_id=excluded.source_id, verification_date=excluded.verification_date, verification_status_dim=excluded.verification_status_dim, verification_source_id=excluded.verification_source_id, verification_notes=excluded.verification_notes, verification_verified_by=excluded.verification_verified_by, verification_verified_on=excluded.verification_verified_on;`);
  }
  lines.push('');

  for (const r of rows.terminals) {
    lines.push(`insert into terminals (terminal_id, terminal_name, municipality_id, address_or_location, transportation_type_id, contact_information, verification_status, source_id, is_sample_demo, latitude, longitude, barangay, contact_phone, contact_email, contact_office_hours) values (${sqlText(r.terminal_id)}, ${sqlText(r.terminal_name)}, ${sqlText(r.municipality_id)}, ${sqlText(r.address_or_location)}, ${sqlText(r.transportation_type_id)}, ${sqlText(r.contact_information)}, ${sqlText(r.verification_status)}, ${sqlText(r.source_id)}, ${r.is_sample_demo}, ${r.latitude === null ? 'null' : r.latitude}, ${r.longitude === null ? 'null' : r.longitude}, ${sqlText(r.barangay)}, ${sqlText(r.contact_phone)}, ${sqlText(r.contact_email)}, ${sqlText(r.contact_office_hours)}) on conflict (terminal_id) do update set terminal_name=excluded.terminal_name, municipality_id=excluded.municipality_id, address_or_location=excluded.address_or_location, transportation_type_id=excluded.transportation_type_id, contact_information=excluded.contact_information, verification_status=excluded.verification_status, source_id=excluded.source_id, is_sample_demo=excluded.is_sample_demo, latitude=excluded.latitude, longitude=excluded.longitude, barangay=excluded.barangay, contact_phone=excluded.contact_phone, contact_email=excluded.contact_email, contact_office_hours=excluded.contact_office_hours;`);
  }
  lines.push('');

  for (const r of rows.faqs) {
    lines.push(`insert into faqs (faq_id, intent, question_en, question_fil, question_kar, answer_en, answer_fil, answer_kar, keywords_en, keywords_fil, keywords_kar, municipality_id, related_route_id, related_terminal_id, verification_status, source_id) values (${sqlText(r.faq_id)}, ${sqlText(r.intent)}, ${sqlText(r.question_en)}, ${sqlText(r.question_fil)}, ${sqlText(r.question_kar)}, ${sqlText(r.answer_en)}, ${sqlText(r.answer_fil)}, ${sqlText(r.answer_kar)}, ${sqlArray(r.keywords_en)}, ${sqlArray(r.keywords_fil)}, ${sqlArray(r.keywords_kar)}, ${sqlText(r.municipality_id)}, ${sqlText(r.related_route_id)}, ${sqlText(r.related_terminal_id)}, ${sqlText(r.verification_status)}, ${sqlText(r.source_id)}) on conflict (faq_id) do update set intent=excluded.intent, question_en=excluded.question_en, question_fil=excluded.question_fil, question_kar=excluded.question_kar, answer_en=excluded.answer_en, answer_fil=excluded.answer_fil, answer_kar=excluded.answer_kar, keywords_en=excluded.keywords_en, keywords_fil=excluded.keywords_fil, keywords_kar=excluded.keywords_kar, municipality_id=excluded.municipality_id, related_route_id=excluded.related_route_id, related_terminal_id=excluded.related_terminal_id, verification_status=excluded.verification_status, source_id=excluded.source_id;`);
  }
  lines.push('');

  for (const r of rows.dataset_versions) {
    lines.push(`insert into dataset_versions (schema_version, migrated_at, migration, notes) values (${r.schema_version}, ${sqlText(r.migrated_at)}, ${sqlText(r.migration)}, ${sqlText(r.notes)}) on conflict (schema_version, migration) do update set migrated_at=excluded.migrated_at, notes=excluded.notes;`);
  }
  lines.push('');
  lines.push('commit;');
  return lines.join('\n');
}

export function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--apply') args.apply = true;
    else if (a === '--yes') args.yes = true;
    else if (a === '--sql-out') { args.sqlOut = argv[++i]; }
  }
  if (!args.apply && !args.sqlOut) args.dryRun = true;
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const bundle = loadSourceData();
  validateSourceData(bundle);
  const rows = toRows(bundle);

  const counts = {
    data_sources: rows.data_sources.length,
    municipalities: rows.municipalities.length,
    transportation_types: rows.transportation_types.length,
    operators: rows.operators.length,
    routes: rows.routes.length,
    route_stops: rows.route_stops.length,
    schedules: rows.schedules.length,
    fares: rows.fares.length,
    terminals: rows.terminals.length,
    faqs: rows.faqs.length,
    dataset_versions: rows.dataset_versions.length,
  };
  console.log('Migration counts:', counts);

  if (args.sqlOut) {
    const sql = generateSeedSql(rows);
    const outPath = path.resolve(root, String(args.sqlOut));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, sql + '\n', 'utf8');
    console.log('Wrote SQL seed file: ' + outPath);
    return;
  }

  if (!isApplyMode(args)) {
    console.log('Dry run: no changes made. Pass --apply to write to Supabase.');
    console.log('Sample route row:', JSON.stringify(rows.routes[0], null, 2).slice(0, 400));
    return;
  }

  const creds = getCredentials();
  if (!creds) {
    console.error('Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }
  console.log('Target Supabase project URL: ' + creds.url);
  if (!args.yes) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise((resolve) => {
      rl.question('Type APPLY to confirm writing to the target project: ', resolve);
    });
    rl.close();
    if (answer !== 'APPLY') {
      console.log('Confirmation not received. No changes made.');
      return;
    }
  }

  const supabase = createClient(creds.url, creds.serviceKey, { auth: { persistSession: false } });

  const upsert = async (table: string, data: any[], onConflict: string) => {
    if (data.length === 0) return;
    const chunkSize = 500;
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      const { error } = await supabase.from(table).upsert(chunk, { onConflict });
      if (error) throw new Error(table + ': ' + error.message);
    }
    console.log('Upserted ' + data.length + ' into ' + table);
  };

  try {
    await upsert('data_sources', rows.data_sources, 'source_id');
    await upsert('municipalities', rows.municipalities, 'municipality_id');
    await upsert('transportation_types', rows.transportation_types, 'transportation_type_id');
    await upsert('operators', rows.operators, 'operator_id');
    await upsert('routes', rows.routes, 'route_id');
    // Safe scoped sync: upsert present stops only; never delete unrelated stops.
    await upsert('route_stops', rows.route_stops, 'route_id,sequence');
    await upsert('schedules', rows.schedules, 'schedule_id');
    await upsert('fares', rows.fares, 'fare_id');
    await upsert('terminals', rows.terminals, 'terminal_id');
    await upsert('faqs', rows.faqs, 'faq_id');
    await upsert('dataset_versions', rows.dataset_versions, 'schema_version,migration');

    console.log('Migration complete.');
  } catch (err) {
    console.error("Migration failed:", (err as any)&& (err as any).message ? (err as any).message : err);
    process.exit(1);
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
