-- TranspoGuide Phase 8.2 - initial database schema.
-- Normalized PostgreSQL schema preserving the existing JSON dataset (Schema v2).
-- Original string IDs are retained as primary keys. No data is invented.

create extension if not exists "pgcrypto";

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- data_sources
create table if not exists data_sources (
  source_id         text primary key,
  source_name       text not null,
  source_type       text not null,
  reference         text not null,
  collection_date   text not null,
  verification_date text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create or replace trigger data_sources_set_updated_at
  before update on data_sources
  for each row execute function set_updated_at();

-- municipalities
create table if not exists municipalities (
  municipality_id     text primary key,
  municipality_name   text not null,
  aliases             text[] not null default '{}',
  description         text not null,
  image               text not null,
  province            text not null default 'Antique',
  district_zone       text not null check (district_zone in (
    'Southern Antique','Central Antique','Northern Antique','Island Municipality'
  )),
  is_capital          boolean,
  nearby_destinations text[] not null default '{}',
  visual_theme        text not null check (visual_theme in (
    'coastal','upland','heritage','island'
  )),
  source_id           text not null references data_sources(source_id),
  verification_status text not null,
  latitude            double precision,
  longitude           double precision,
  poblacion_barangay  text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists idx_municipalities_source on municipalities(source_id);
create index if not exists idx_municipalities_zone on municipalities(district_zone);
create or replace trigger municipalities_set_updated_at
  before update on municipalities
  for each row execute function set_updated_at();

-- transportation_types
create table if not exists transportation_types (
  transportation_type_id text primary key,
  type_name              text not null,
  aliases                text[] not null default '{}',
  description            text not null,
  image                  text not null,
  icon_key               text not null check (icon_key in (
    'jeepney','bus','tricycle','van','taxi','ferry'
  )),
  availability_note      text not null,
  verification_status    text not null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create or replace trigger transportation_types_set_updated_at
  before update on transportation_types
  for each row execute function set_updated_at();

-- operators
create table if not exists operators (
  operator_id            text primary key,
  operator_name          text not null,
  transportation_type_id text not null references transportation_types(transportation_type_id),
  contact_information    text not null,
  verification_status    text not null,
  is_sample_demo         boolean not null default false,
  contact_phone          text,
  contact_email          text,
  contact_office_hours   text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index if not exists idx_operators_type on operators(transportation_type_id);
create or replace trigger operators_set_updated_at
  before update on operators
  for each row execute function set_updated_at();

-- routes
create table if not exists routes (
  route_id                   text primary key,
  origin_municipality_id     text not null references municipalities(municipality_id),
  destination_municipality_id text not null references municipalities(municipality_id),
  transportation_type_id     text not null references transportation_types(transportation_type_id),
  operator_id                text not null references operators(operator_id),
  route_description          text not null,
  boarding_location          text not null,
  dropoff_location           text not null,
  availability_status        text not null,
  verification_status        text not null,
  source_id                  text not null references data_sources(source_id),
  is_sample_demo             boolean not null default false,
  direction                  text not null check (direction in (
    'origin_to_destination','bidirectional','circular','intra_municipality'
  )),
  distance_km                double precision,
  travel_time_min            integer,
  frequency                  text,
  origin_barangay            text,
  destination_barangay       text,
  origin_latitude            double precision,
  origin_longitude           double precision,
  destination_latitude       double precision,
  destination_longitude      double precision,
  geometry                   jsonb,
  verified_by                text,
  verified_on                text,
  corridor_status            text not null,
  corridor_source_id         text references data_sources(source_id),
  corridor_notes             text,
  corridor_verified_by       text,
  corridor_verified_on       text,
  operational_status         text not null,
  operational_source_id      text references data_sources(source_id),
  operational_notes          text,
  operational_verified_by    text,
  operational_verified_on    text,
  tariff_status              text not null,
  tariff_source_id           text references data_sources(source_id),
  tariff_notes               text,
  tariff_verified_by         text,
  tariff_verified_on         text,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
create index if not exists idx_routes_origin on routes(origin_municipality_id);
create index if not exists idx_routes_destination on routes(destination_municipality_id);
create index if not exists idx_routes_type on routes(transportation_type_id);
create index if not exists idx_routes_operator on routes(operator_id);
create index if not exists idx_routes_source on routes(source_id);
create index if not exists idx_routes_demo on routes(is_sample_demo);
create or replace trigger routes_set_updated_at
  before update on routes
  for each row execute function set_updated_at();

-- route_stops
create table if not exists route_stops (
  id              bigserial primary key,
  route_id        text not null references routes(route_id) on delete cascade,
  sequence        integer not null,
  name            text not null,
  municipality_id text references municipalities(municipality_id),
  barangay        text,
  latitude        double precision,
  longitude       double precision,
  kind            text not null check (kind in (
    'origin','intermediate','destination','transfer'
  )),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (route_id, sequence)
);
create index if not exists idx_route_stops_route on route_stops(route_id);
create index if not exists idx_route_stops_municipality on route_stops(municipality_id);
create or replace trigger route_stops_set_updated_at
  before update on route_stops
  for each row execute function set_updated_at();

-- schedules
create table if not exists schedules (
  schedule_id              text primary key,
  route_id                 text not null references routes(route_id),
  operator_id              text not null references operators(operator_id),
  departure_time           text not null,
  operating_days           text[] not null default '{}',
  operating_days_note      text not null,
  availability_status      text not null,
  verification_status      text not null,
  is_sample_demo           boolean not null default false,
  departure_times          text[] not null default '{}',
  first_departure          text,
  last_departure           text,
  departure_frequency      text,
  seasonal_availability    text,
  verification_status_dim  text not null,
  verification_source_id   text references data_sources(source_id),
  verification_notes       text,
  verification_verified_by text,
  verification_verified_on text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index if not exists idx_schedules_route on schedules(route_id);
create index if not exists idx_schedules_operator on schedules(operator_id);
create or replace trigger schedules_set_updated_at
  before update on schedules
  for each row execute function set_updated_at();

-- fares
create table if not exists fares (
  fare_id                  text primary key,
  route_id                 text not null references routes(route_id),
  operator_id              text not null references operators(operator_id),
  fare_amount              text not null,
  fare_type                text not null,
  effective_date           text not null,
  verification_status      text not null,
  is_sample_demo           boolean not null default false,
  amount                   double precision,
  currency                 text check (currency is null or currency = 'PHP'),
  fare_matrix              jsonb,
  passenger_categories     text[] not null default '{}',
  discount_conditions      text[] not null default '{}',
  source_id                text references data_sources(source_id),
  verification_date        text,
  verification_status_dim  text not null,
  verification_source_id   text references data_sources(source_id),
  verification_notes       text,
  verification_verified_by text,
  verification_verified_on text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index if not exists idx_fares_route on fares(route_id);
create index if not exists idx_fares_operator on fares(operator_id);
create or replace trigger fares_set_updated_at
  before update on fares
  for each row execute function set_updated_at();

-- terminals
create table if not exists terminals (
  terminal_id            text primary key,
  terminal_name          text not null,
  municipality_id        text not null references municipalities(municipality_id),
  address_or_location    text not null,
  transportation_type_id text not null references transportation_types(transportation_type_id),
  contact_information    text not null,
  verification_status    text not null,
  source_id              text not null references data_sources(source_id),
  is_sample_demo         boolean not null default false,
  latitude               double precision,
  longitude              double precision,
  barangay               text,
  contact_phone          text,
  contact_email          text,
  contact_office_hours   text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index if not exists idx_terminals_municipality on terminals(municipality_id);
create index if not exists idx_terminals_type on terminals(transportation_type_id);
create index if not exists idx_terminals_source on terminals(source_id);
create or replace trigger terminals_set_updated_at
  before update on terminals
  for each row execute function set_updated_at();

-- faqs
create table if not exists faqs (
  faq_id              text primary key,
  intent              text not null,
  question_en         text not null,
  question_fil        text not null,
  question_kar        text not null,
  answer_en           text not null,
  answer_fil          text not null,
  answer_kar          text not null,
  keywords_en         text[] not null default '{}',
  keywords_fil        text[] not null default '{}',
  keywords_kar        text[] not null default '{}',
  municipality_id     text references municipalities(municipality_id),
  related_route_id    text references routes(route_id),
  related_terminal_id text references terminals(terminal_id),
  verification_status text not null,
  source_id           text not null references data_sources(source_id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists idx_faqs_municipality on faqs(municipality_id);
create index if not exists idx_faqs_route on faqs(related_route_id);
create index if not exists idx_faqs_terminal on faqs(related_terminal_id);
create index if not exists idx_faqs_source on faqs(source_id);
create or replace trigger faqs_set_updated_at
  before update on faqs
  for each row execute function set_updated_at();

-- dataset_versions
create table if not exists dataset_versions (
  id             bigserial primary key,
  schema_version integer not null,
  migrated_at    text not null,
  migration      text not null,
  notes          text not null,
  created_at     timestamptz not null default now(),
  unique (schema_version, migration)
);
