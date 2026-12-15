/**
 * Runtime schemas for every dataset (Schema v2).
 *
 * These schemas are the executable specification of the data contract. They
 * validate required fields, primitive types and enum domains. Relational
 * checks (foreign keys, duplicate identifiers, route direction consistency)
 * live in `services/validationService.ts` because they need the whole bundle.
 */
import { z } from 'zod';

const nullableString = z.string().nullable();
const nullableCoordinate = (min: number, max: number) =>
  z.number().min(min).max(max).nullable();

export const verificationStateSchema = z.enum([
  'Verified',
  'Pending verification',
  'Unverified',
  'Outdated',
  'Rejected',
  'Needs re-verification',
  'Not applicable',
]);

export const legacyVerificationStatusSchema = z.enum([
  'Verified',
  'Pending verification',
  'Information unavailable',
]);

export const availabilityStatusSchema = z.enum([
  'Operational (Reported)',
  'Seasonal / Weather-dependent',
  'Pending verification',
  'Information unavailable',
]);

export const verificationEvidenceSchema = z.object({
  source_id: nullableString,
  notes: nullableString,
  verified_by: nullableString,
  verified_on: nullableString,
});

export const verificationDimensionSchema = z.object({
  status: verificationStateSchema,
  evidence: verificationEvidenceSchema,
});

export const routeVerificationSchema = z.object({
  corridor: verificationDimensionSchema,
  operational: verificationDimensionSchema,
  tariff: verificationDimensionSchema,
});

export const contactInformationSchema = z.object({
  phone: nullableString,
  email: nullableString,
  office_hours: nullableString,
});

export const routeDirectionSchema = z.enum([
  'origin_to_destination',
  'bidirectional',
  'circular',
  'intra_municipality',
]);

export const routeStopKindSchema = z.enum([
  'origin',
  'intermediate',
  'destination',
  'transfer',
]);

export const routeStopSchema = z.object({
  sequence: z.number().int().positive(),
  name: z.string().min(1),
  municipality_id: nullableString,
  barangay: nullableString,
  latitude: nullableCoordinate(-90, 90),
  longitude: nullableCoordinate(-180, 180),
  kind: routeStopKindSchema,
});

export const routeGeometrySchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
});

export const dataSourceSchema = z.object({
  source_id: z.string().min(1),
  source_name: z.string().min(1),
  source_type: z.string().min(1),
  reference: z.string().min(1),
  collection_date: z.string().min(1),
  verification_date: z.string().min(1),
});

export const municipalitySchema = z.object({
  municipality_id: z.string().min(1),
  municipality_name: z.string().min(1),
  aliases: z.array(z.string()),
  description: z.string().min(1),
  image: z.string(),
  province: z.literal('Antique'),
  district_zone: z.enum([
    'Southern Antique',
    'Central Antique',
    'Northern Antique',
    'Island Municipality',
  ]),
  is_capital: z.boolean().optional(),
  nearby_destinations: z.array(z.string()),
  visual_theme: z.enum(['coastal', 'upland', 'heritage', 'island']),
  source_id: z.string().min(1),
  verification_status: legacyVerificationStatusSchema,
  latitude: nullableCoordinate(-90, 90),
  longitude: nullableCoordinate(-180, 180),
  poblacion_barangay: nullableString,
});

export const transportationTypeSchema = z.object({
  transportation_type_id: z.string().min(1),
  type_name: z.string().min(1),
  aliases: z.array(z.string()),
  description: z.string().min(1),
  image: z.string(),
  icon_key: z.enum(['jeepney', 'bus', 'tricycle', 'van', 'taxi', 'ferry']),
  availability_note: z.string(),
  verification_status: legacyVerificationStatusSchema,
});

export const operatorSchema = z.object({
  operator_id: z.string().min(1),
  operator_name: z.string().min(1),
  transportation_type_id: z.string().min(1),
  contact_information: z.string(),
  verification_status: legacyVerificationStatusSchema,
  is_sample_demo: z.boolean().optional(),
  contact: contactInformationSchema,
});

export const routeSchema = z.object({
  route_id: z.string().min(1),
  origin_municipality_id: z.string().min(1),
  destination_municipality_id: z.string().min(1),
  transportation_type_id: z.string().min(1),
  operator_id: z.string().min(1),
  route_description: z.string().min(1),
  boarding_location: z.string().min(1),
  dropoff_location: z.string().min(1),
  availability_status: availabilityStatusSchema,
  verification_status: legacyVerificationStatusSchema,
  source_id: z.string().min(1),
  is_sample_demo: z.boolean().optional(),

  direction: routeDirectionSchema,
  stops: z.array(routeStopSchema).min(2),
  distance_km: z.number().nonnegative().nullable(),
  travel_time_min: z.number().nonnegative().nullable(),
  frequency: nullableString,
  origin_barangay: nullableString,
  destination_barangay: nullableString,
  origin_latitude: nullableCoordinate(-90, 90),
  origin_longitude: nullableCoordinate(-180, 180),
  destination_latitude: nullableCoordinate(-90, 90),
  destination_longitude: nullableCoordinate(-180, 180),
  geometry: routeGeometrySchema.nullable(),
  verification: routeVerificationSchema,
  verified_by: nullableString,
  verified_on: nullableString,
});

export const passengerCategorySchema = z.enum([
  'Regular',
  'Student',
  'Senior Citizen',
  'Person with Disability',
  'Child',
  'Other',
]);

export const fareMatrixEntrySchema = z.object({
  passenger_category: passengerCategorySchema,
  amount: z.number().nonnegative().nullable(),
  discount_conditions: nullableString,
});

export const fareSchema = z.object({
  fare_id: z.string().min(1),
  route_id: z.string().min(1),
  operator_id: z.string().min(1),
  fare_amount: z.string(),
  fare_type: z.string(),
  effective_date: z.string(),
  verification_status: legacyVerificationStatusSchema,
  is_sample_demo: z.boolean().optional(),

  amount: z.number().nonnegative().nullable(),
  currency: z.literal('PHP').nullable(),
  fare_matrix: z.array(fareMatrixEntrySchema).nullable(),
  passenger_categories: z.array(passengerCategorySchema),
  discount_conditions: z.array(z.string()),
  source_id: nullableString,
  verification_date: nullableString,
  verification: verificationDimensionSchema,
});

export const scheduleSchema = z.object({
  schedule_id: z.string().min(1),
  route_id: z.string().min(1),
  operator_id: z.string().min(1),
  departure_time: z.string(),
  operating_days: z.array(z.string()),
  operating_days_note: z.string(),
  availability_status: availabilityStatusSchema,
  verification_status: legacyVerificationStatusSchema,
  is_sample_demo: z.boolean().optional(),

  departure_times: z.array(z.string()),
  first_departure: nullableString,
  last_departure: nullableString,
  departure_frequency: nullableString,
  seasonal_availability: nullableString,
  verification: verificationDimensionSchema,
});

export const terminalSchema = z.object({
  terminal_id: z.string().min(1),
  terminal_name: z.string().min(1),
  municipality_id: z.string().min(1),
  address_or_location: z.string().min(1),
  transportation_type_id: z.string().min(1),
  contact_information: z.string(),
  verification_status: legacyVerificationStatusSchema,
  source_id: z.string().min(1),
  is_sample_demo: z.boolean().optional(),

  latitude: nullableCoordinate(-90, 90),
  longitude: nullableCoordinate(-180, 180),
  barangay: nullableString,
  contact: contactInformationSchema,
});

export const chatbotIntentSchema = z.enum([
  'route_inquiry',
  'fare_inquiry',
  'schedule_inquiry',
  'transportation_availability',
  'terminal_location',
  'pickup_location_inquiry',
  'municipality_information',
  'travel_instructions',
  'destination_inquiry',
  'travel_time_inquiry',
  'alternative_route_inquiry',
  'general_faq',
  'greetings',
  'help_request',
]);

export const faqSchema = z.object({
  faq_id: z.string().min(1),
  intent: chatbotIntentSchema,
  question_en: z.string().min(1),
  question_fil: z.string().min(1),
  question_kar: z.string().min(1),
  answer_en: z.string().min(1),
  answer_fil: z.string().min(1),
  answer_kar: z.string().min(1),
  keywords_en: z.array(z.string()),
  keywords_fil: z.array(z.string()),
  keywords_kar: z.array(z.string()),
  municipality_id: nullableString,
  related_route_id: nullableString.optional(),
  related_terminal_id: nullableString.optional(),
  verification_status: legacyVerificationStatusSchema,
  source_id: z.string().min(1),
});

export const datasetVersionSchema = z.object({
  schema_version: z.literal(2),
  migrated_at: z.string().min(1),
  migration: z.string().min(1),
  notes: z.string(),
});

export const transportRecordsSchema = z.object({
  operators: z.array(operatorSchema),
  routes: z.array(routeSchema),
  schedules: z.array(scheduleSchema),
  fares: z.array(fareSchema),
  terminals: z.array(terminalSchema),
});
