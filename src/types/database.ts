/**
 * TranspoGuide data model — Schema v2.
 *
 * v1 fields are preserved for backward compatibility. Schema v2 adds an
 * explicit three-dimensional verification model, structured fares/schedules,
 * structured contacts, route direction, stops, and nullable geographic data.
 *
 * Nothing in this file asserts real-world transportation facts: every new
 * field defaults to null / empty until an authoritative source is collected.
 */

export type LanguageCode = 'en' | 'fil' | 'kar';

/**
 * Legacy v1 verification status. Kept so existing records and third-party
 * consumers keep working. New code must read `verification` dimensions instead.
 */
export type VerificationStatus =
  | 'Verified'
  | 'Pending verification'
  | 'Information unavailable';

/** Status of a single verification dimension (Schema v2). */
export type VerificationState =
  | 'Verified'
  | 'Pending verification'
  | 'Unverified'
  | 'Outdated'
  | 'Rejected'
  | 'Needs re-verification'
  | 'Not applicable';

export type VerificationDimensionKey = 'corridor' | 'operational' | 'tariff';

/**
 * Supporting evidence for one verification dimension.
 * `verified_by` identifies an institution/role, never a private individual.
 */
export interface VerificationEvidence {
  source_id: string | null;
  notes: string | null;
  verified_by: string | null;
  /** ISO date (YYYY-MM-DD) or null when unknown. */
  verified_on: string | null;
}

export interface VerificationDimension {
  status: VerificationState;
  evidence: VerificationEvidence;
}

/**
 * Three independent verification dimensions.
 * A single "Verified" badge is never an accurate summary of a route.
 */
export interface RouteVerification {
  /** Does the connection exist, per documented evidence? */
  corridor: VerificationDimension;
  /** Are mode, operator, boarding/drop-off, direction, stops, schedule verified? */
  operational: VerificationDimension;
  /** Has the fare been verified against an authoritative tariff? */
  tariff: VerificationDimension;
}

export interface ContactInformation {
  phone: string | null;
  email: string | null;
  office_hours: string | null;
}

export type AvailabilityStatus =
  | 'Operational (Reported)'
  | 'Seasonal / Weather-dependent'
  | 'Pending verification'
  | 'Information unavailable';

export type ChatbotIntent =
  | 'route_inquiry'
  | 'fare_inquiry'
  | 'schedule_inquiry'
  | 'transportation_availability'
  | 'terminal_location'
  | 'pickup_location_inquiry'
  | 'municipality_information'
  | 'travel_instructions'
  | 'destination_inquiry'
  | 'travel_time_inquiry'
  | 'alternative_route_inquiry'
  | 'general_faq'
  | 'greetings'
  | 'help_request';

export interface DataSource {
  source_id: string;
  source_name: string;
  source_type: string;
  reference: string;
  collection_date: string;
  verification_date: string;
}

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

/** GeoJSON LineString in [longitude, latitude] order. */
export interface RouteGeometry {
  type: 'LineString';
  coordinates: Array<[number, number]>;
}

export type RouteDirection =
  /** Service is recorded in one direction only: origin -> destination. */
  | 'origin_to_destination'
  /** Evidence explicitly supports travel in both directions. */
  | 'bidirectional'
  /** Fixed loop that returns to its origin. */
  | 'circular'
  /** Both endpoints are inside the same municipality (e.g. island transfer). */
  | 'intra_municipality';

export type RouteStopKind = 'origin' | 'intermediate' | 'destination' | 'transfer';

export interface RouteStop {
  /** 1-based ordering along the route. */
  sequence: number;
  name: string;
  municipality_id: string | null;
  barangay: string | null;
  latitude: number | null;
  longitude: number | null;
  kind: RouteStopKind;
}

export interface Municipality {
  municipality_id: string;
  municipality_name: string;
  aliases: string[];
  description: string;
  image: string;
  province: 'Antique';
  district_zone:
    | 'Southern Antique'
    | 'Central Antique'
    | 'Northern Antique'
    | 'Island Municipality';
  is_capital?: boolean;
  nearby_destinations: string[];
  visual_theme: 'coastal' | 'upland' | 'heritage' | 'island';
  source_id: string;
  verification_status: VerificationStatus;
  /** Schema v2 — null until a verified poblacion coordinate is collected. */
  latitude: number | null;
  longitude: number | null;
  /** Name of the poblacion barangay, when known. */
  poblacion_barangay: string | null;
}

export interface TransportationType {
  transportation_type_id: string;
  type_name: string;
  aliases: string[];
  description: string;
  image: string;
  icon_key: 'jeepney' | 'bus' | 'tricycle' | 'van' | 'taxi' | 'ferry';
  availability_note: string;
  verification_status: VerificationStatus;
}

export interface Operator {
  operator_id: string;
  operator_name: string;
  transportation_type_id: string;
  contact_information: string;
  verification_status: VerificationStatus;
  is_sample_demo?: boolean;
  /** Schema v2 — structured contact details, null when not collected. */
  contact: ContactInformation;
}

export interface RouteRecord {
  route_id: string;
  origin_municipality_id: string;
  destination_municipality_id: string;
  transportation_type_id: string;
  operator_id: string;
  route_description: string;
  boarding_location: string;
  dropoff_location: string;
  availability_status: AvailabilityStatus;
  /** Legacy v1 status. Prefer `verification`. */
  verification_status: VerificationStatus;
  source_id: string;
  is_sample_demo?: boolean;

  /** Schema v2 — explicit direction; never assumed. */
  direction: RouteDirection;
  stops: RouteStop[];
  distance_km: number | null;
  travel_time_min: number | null;
  frequency: string | null;
  origin_barangay: string | null;
  destination_barangay: string | null;
  origin_latitude: number | null;
  origin_longitude: number | null;
  destination_latitude: number | null;
  destination_longitude: number | null;
  geometry: RouteGeometry | null;
  verification: RouteVerification;
  verified_by: string | null;
  verified_on: string | null;
}

export type PassengerCategory =
  | 'Regular'
  | 'Student'
  | 'Senior Citizen'
  | 'Person with Disability'
  | 'Child'
  | 'Other';

export interface FareMatrixEntry {
  passenger_category: PassengerCategory;
  amount: number | null;
  discount_conditions: string | null;
}

export interface FareRecord {
  fare_id: string;
  route_id: string;
  operator_id: string;
  /** Legacy v1 prose amount. Preserved verbatim. */
  fare_amount: string;
  fare_type: string;
  effective_date: string;
  verification_status: VerificationStatus;
  is_sample_demo?: boolean;

  /** Schema v2 — numeric amount, null while unverified/unknown. */
  amount: number | null;
  currency: 'PHP' | null;
  fare_matrix: FareMatrixEntry[] | null;
  passenger_categories: PassengerCategory[];
  discount_conditions: string[];
  source_id: string | null;
  verification_date: string | null;
  /** Tariff verification dimension for this fare record. */
  verification: VerificationDimension;
}

export interface TransportationSchedule {
  schedule_id: string;
  route_id: string;
  operator_id: string;
  /** Legacy v1 prose departure time. Preserved verbatim. */
  departure_time: string;
  /** Schema v2 — structured operating days (empty when not machine-readable). */
  operating_days: string[];
  /** Legacy v1 prose operating days. Preserved verbatim. */
  operating_days_note: string;
  availability_status: AvailabilityStatus;
  verification_status: VerificationStatus;
  is_sample_demo?: boolean;

  departure_times: string[];
  first_departure: string | null;
  last_departure: string | null;
  departure_frequency: string | null;
  seasonal_availability: string | null;
  /** Schedule/operational verification dimension for this schedule record. */
  verification: VerificationDimension;
}

export interface TerminalRecord {
  terminal_id: string;
  terminal_name: string;
  municipality_id: string;
  address_or_location: string;
  transportation_type_id: string;
  contact_information: string;
  verification_status: VerificationStatus;
  source_id: string;
  is_sample_demo?: boolean;

  latitude: number | null;
  longitude: number | null;
  barangay: string | null;
  contact: ContactInformation;
}

export interface FAQRecord {
  faq_id: string;
  intent: ChatbotIntent;
  question_en: string;
  question_fil: string;
  question_kar: string;
  answer_en: string;
  answer_fil: string;
  answer_kar: string;
  keywords_en: string[];
  keywords_fil: string[];
  keywords_kar: string[];
  municipality_id: string | null;
  related_route_id?: string | null;
  related_terminal_id?: string | null;
  verification_status: VerificationStatus;
  source_id: string;
}

export interface EnrichedRouteView {
  route: RouteRecord;
  origin: Municipality;
  destination: Municipality;
  transportType: TransportationType;
  operator: Operator;
  schedule: TransportationSchedule | null;
  fare: FareRecord | null;
  source: DataSource;
}

/** Marker file describing which schema version the datasets implement. */
export interface DatasetVersion {
  schema_version: 2;
  migrated_at: string;
  migration: string;
  notes: string;
}
