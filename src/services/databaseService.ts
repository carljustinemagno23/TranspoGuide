import dataSourcesData from '../data/dataSources.json';
import municipalitiesData from '../data/municipalities.json';
import transportationTypesData from '../data/transportationTypes.json';
import transportRecordsData from '../data/transportRecords.json';
import faqsData from '../data/faqs.json';
import type {
  DataSource,
  EnrichedRouteView,
  FAQRecord,
  FareRecord,
  Municipality,
  Operator,
  RouteRecord,
  TerminalRecord,
  TransportationSchedule,
  TransportationType,
} from '../types/database';

export const dataSources: DataSource[] = dataSourcesData as DataSource[];
export const municipalities: Municipality[] = municipalitiesData as Municipality[];
export const transportationTypes: TransportationType[] =
  transportationTypesData as TransportationType[];
export const operators: Operator[] = transportRecordsData.operators as Operator[];
export const routes: RouteRecord[] = transportRecordsData.routes as RouteRecord[];
export const schedules: TransportationSchedule[] =
  transportRecordsData.schedules as TransportationSchedule[];
export const fares: FareRecord[] = transportRecordsData.fares as FareRecord[];
export const terminals: TerminalRecord[] =
  transportRecordsData.terminals as TerminalRecord[];
export const faqs: FAQRecord[] = faqsData as FAQRecord[];

export function getMunicipalityById(id: string): Municipality | undefined {
  return municipalities.find((m) => m.municipality_id === id);
}

export function getTransportationTypeById(
  id: string
): TransportationType | undefined {
  return transportationTypes.find((t) => t.transportation_type_id === id);
}

export function getOperatorById(id: string): Operator | undefined {
  return operators.find((o) => o.operator_id === id);
}

export function getSourceById(id: string): DataSource | undefined {
  return dataSources.find((s) => s.source_id === id);
}

export function getScheduleByRouteId(
  routeId: string
): TransportationSchedule | null {
  return schedules.find((s) => s.route_id === routeId) ?? null;
}

export function getFareByRouteId(routeId: string): FareRecord | null {
  return fares.find((f) => f.route_id === routeId) ?? null;
}

export function enrichRoute(route: RouteRecord): EnrichedRouteView | null {
  const origin = getMunicipalityById(route.origin_municipality_id);
  const destination = getMunicipalityById(route.destination_municipality_id);
  const transportType = getTransportationTypeById(route.transportation_type_id);
  const operator = getOperatorById(route.operator_id);
  const source = getSourceById(route.source_id);

  if (!origin || !destination || !transportType || !operator || !source) {
    return null;
  }

  return {
    route,
    origin,
    destination,
    transportType,
    operator,
    schedule: getScheduleByRouteId(route.route_id),
    fare: getFareByRouteId(route.route_id),
    source,
  };
}

export function getEnrichedRoutes(options?: {
  includeSampleDemo?: boolean;
}): EnrichedRouteView[] {
  const includeSampleDemo = options?.includeSampleDemo ?? false;
  return routes
    .filter((r) => (includeSampleDemo ? true : !r.is_sample_demo))
    .map(enrichRoute)
    .filter((item): item is EnrichedRouteView => item !== null);
}

export function findRoutesBetween(
  originId: string,
  destinationId: string,
  options?: { includeSampleDemo?: boolean }
): EnrichedRouteView[] {
  const all = getEnrichedRoutes(options);
  return all.filter(
    (r) =>
      (r.route.origin_municipality_id === originId &&
        r.route.destination_municipality_id === destinationId) ||
      // Also support reverse direction along two-way coastal/inland corridors
      (r.route.origin_municipality_id === destinationId &&
        r.route.destination_municipality_id === originId)
  );
}

export function getMunicipalityDetails(municipalityId: string) {
  const municipality = getMunicipalityById(municipalityId);
  if (!municipality) return null;

  const munRoutes = getEnrichedRoutes({ includeSampleDemo: false }).filter(
    (r) =>
      r.route.origin_municipality_id === municipalityId ||
      r.route.destination_municipality_id === municipalityId
  );

  const munTerminals = terminals.filter(
    (t) => !t.is_sample_demo && t.municipality_id === municipalityId
  );

  const munFaqs = faqs.filter((f) => f.municipality_id === municipalityId);

  const availableTypeIds = new Set<string>();
  munRoutes.forEach((r) =>
    availableTypeIds.add(r.transportType.transportation_type_id)
  );
  munTerminals.forEach((t) => availableTypeIds.add(t.transportation_type_id));

  // Mainland Antique municipalities generally have municipal tricycles; Caluya is island-only
  if (municipality.district_zone !== 'Island Municipality') {
    availableTypeIds.add('TYPE-TRICYCLE');
  } else {
    availableTypeIds.add('TYPE-FERRY');
  }

  const availableTypes = transportationTypes.filter((t) =>
    availableTypeIds.has(t.transportation_type_id)
  );

  const source = getSourceById(municipality.source_id);

  return {
    municipality,
    routes: munRoutes,
    terminals: munTerminals,
    faqs: munFaqs,
    availableTypes,
    source,
  };
}

export function getVerifiedDatabaseCounts() {
  const verifiedRoutes = routes.filter((r) => !r.is_sample_demo);
  const verifiedTransportTypes = transportationTypes.filter(
    (t) => t.verification_status === 'Verified'
  );
  return {
    municipalitiesCount: municipalities.length, // 18
    transportTypesCount: verifiedTransportTypes.length,
    totalTransportCategories: transportationTypes.length,
    routesCount: verifiedRoutes.length,
    faqsCount: faqs.length,
    terminalsCount: terminals.filter((t) => !t.is_sample_demo).length,
  };
}
