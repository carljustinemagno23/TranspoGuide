export type LanguageCode = 'en' | 'fil' | 'kar';

export type VerificationStatus =
  | 'Verified'
  | 'Pending verification'
  | 'Information unavailable';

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
  | 'municipality_information'
  | 'travel_instructions'
  | 'destination_inquiry'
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

export interface Municipality {
  municipality_id: string;
  municipality_name: string;
  aliases: string[];
  description: string;
  image: string;
  province: 'Antique';
  district_zone: 'Southern Antique' | 'Central Antique' | 'Northern Antique' | 'Island Municipality';
  is_capital?: boolean;
  nearby_destinations: string[];
  visual_theme: 'coastal' | 'upland' | 'heritage' | 'island';
  source_id: string;
  verification_status: VerificationStatus;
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
  verification_status: VerificationStatus;
  source_id: string;
  is_sample_demo?: boolean;
}

export interface TransportationSchedule {
  schedule_id: string;
  route_id: string;
  operator_id: string;
  departure_time: string;
  operating_days: string;
  availability_status: AvailabilityStatus;
  verification_status: VerificationStatus;
  is_sample_demo?: boolean;
}

export interface FareRecord {
  fare_id: string;
  route_id: string;
  operator_id: string;
  fare_amount: string;
  fare_type: string;
  effective_date: string;
  verification_status: VerificationStatus;
  is_sample_demo?: boolean;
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
