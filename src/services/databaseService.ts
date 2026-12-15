import dataSourcesData from '../data/dataSources.json';
import datasetVersionData from '../data/datasetVersion.json';
import municipalitiesData from '../data/municipalities.json';
import transportationTypesData from '../data/transportationTypes.json';
import transportRecordsData from '../data/transportRecords.json';
import faqsData from '../data/faqs.json';
import { assertValidDatasets } from './validationService';
import type { DatasetBundle } from './validationService';
import { computeStatistics, type DataStatistics } from './statisticsService';
import type {
  DataSource,
  DatasetVersion,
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

/**
 * V2 relocation note: the audit found `origin_municipality_id` was treated as
 * implicitly reversible. Direction is now explicit, so lookups never invent a
 * return trip.
 */

const bundle = {
  dataSources: dataSourcesData,
  datasetVersion: datasetVersionData,
  faqs: faqsData,
  municipalities: municipalitiesData,
  transportRecords: transportRecordsData,
  transportationTypes: transportationTypesData,
} as unknown as DatasetBundle;

/**
 * Validates every dataset, foreign key and duplicate identifier at module load.
 * Throws DatasetValidationError (fails loudly) instead of silently dropping
 * malformed records.
 */
const validationReport = assertValidDatasets(bundle);
export const datasetValidation = validationReport;

export const datasetVersion = bundle.datasetVersion as DatasetVersion;

export const dataSources: DataSource[] = bundle.dataSources;
export const municipalities: Municipality[] = bundle.municipalities;
export const transportationTypes: TransportationType[] =
  bundle.transportationTypes;
export const operators: Operator[] = bundle.transportRecords.operators;
export const routes: RouteRecord[] = bundle.transportRecords.routes;
export const schedules: TransportationSchedule[] =
  bundle.transportRecords.schedules;
export const fares: FareRecord[] = bundle.transportRecords.fares;
export const terminals: TerminalRecord[] = bundle.transportRecords.terminals;
export const faqs: FAQRecord[] = bundle.faqs;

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

/**
 * Primary schedule/fare per route. Demo records are never returned for
 * production queries; pass `includeSampleDemo` to inspect them explicitly.
 */
export function getScheduleByRouteId(
  routeId: string,
  options?: { includeSampleDemo?: boolean }
): TransportationSchedule | null {
  const includeSampleDemo = options?.includeSampleDemo ?? false;
  return (
    schedules.find(
      (s) =>
        s.route_id === routeId &&
        (includeSampleDemo || !s.is_sample_demo)
    ) ?? null
  );
}

export function getFareByRouteId(
  routeId: string,
  options?: { includeSampleDemo?: boolean }
): FareRecord | null {
  const includeSampleDemo = options?.includeSampleDemo ?? false;
  return (
    fares.find(
      (f) =>
        f.route_id === routeId && (includeSampleDemo || !f.is_sample_demo)
    ) ?? null
  );
}

/**
 * Resolve a route to its related records.
 *
 * Validation runs at load time, so a broken relation here is a programming
 * error and must surface loudly rather than render a half-empty card.
 */
export function enrichRoute(
  route: RouteRecord,
  options?: { includeSampleDemo?: boolean }
): EnrichedRouteView {
  const origin = getMunicipalityById(route.origin_municipality_id);
  const destination = getMunicipalityById(route.destination_municipality_id);
  const transportType = getTransportationTypeById(route.transportation_type_id);
  const operator = getOperatorById(route.operator_id);
  const source = getSourceById(route.source_id);

  const missing: string[] = [];
  if (!origin) missing.push(`municipality ${route.origin_municipality_id}`);
  if (!destination)
    missing.push(`municipality ${route.destination_municipality_id}`);
  if (!transportType)
    missing.push(`transportation type ${route.transportation_type_id}`);
  if (!operator) missing.push(`operator ${route.operator_id}`);
  if (!source) missing.push(`data source ${route.source_id}`);

  if (missing.length > 0 || !origin || !destination || !transportType || !operator || !source) {
    throw new Error(
      `Route ${route.route_id} references missing record(s): ${missing.join(', ')}`
    );
  }

  return {
    route,
    origin,
    destination,
    transportType,
    operator,
    schedule: getScheduleByRouteId(route.route_id, options),
    fare: getFareByRouteId(route.route_id, options),
    source,
  };
}

export function getEnrichedRoutes(options?: {
  includeSampleDemo?: boolean;
}): EnrichedRouteView[] {
  const includeSampleDemo = options?.includeSampleDemo ?? false;
  return routes
    .filter((r) => (includeSampleDemo ? true : !r.is_sample_demo))
    .map((r) => enrichRoute(r, options));
}

/** True when the route was explicitly recorded as bidirectional. */
export function supportsReverseDirection(route: RouteRecord): boolean {
  return route.direction === 'bidirectional';
}

/**
 * Direction-aware match predicate, exported for unit testing.
 * A reverse match requires an explicit `bidirectional` declaration.
 */
export function routeMatchesQuery(
  route: RouteRecord,
  originId: string,
  destinationId: string
): boolean {
  const forward =
    route.origin_municipality_id === originId &&
    route.destination_municipality_id === destinationId;
  if (forward) return true;

  const reverse =
    route.origin_municipality_id === destinationId &&
    route.destination_municipality_id === originId;
  return reverse && supportsReverseDirection(route);
}

/**
 * Routes between two municipalities.
 *
 * A reverse match is returned ONLY when the dataset explicitly declares the
 * corridor bidirectional. Origin->destination records are never mirrored
 * automatically (audit finding E5).
 */
export function findRoutesBetween(
  originId: string,
  destinationId: string,
  options?: { includeSampleDemo?: boolean }
): EnrichedRouteView[] {
  return getEnrichedRoutes(options).filter(({ route }) =>
    routeMatchesQuery(route, originId, destinationId)
  );
}

/** Whether a matched route is being used against its recorded direction. */
export function isReverseMatch(
  route: RouteRecord,
  requestedOriginId: string
): boolean {
  return (
    supportsReverseDirection(route) &&
    route.origin_municipality_id !== requestedOriginId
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

  // Availability comes ONLY from recorded routes and terminals. The v1 code
  // injected tricycle/ferry availability for every town; that claim had no
  // supporting records and was removed (audit finding E2).
  const availableTypeIds = new Set<string>();
  munRoutes.forEach((r) =>
    availableTypeIds.add(r.transportType.transportation_type_id)
  );
  munTerminals.forEach((t) => availableTypeIds.add(t.transportation_type_id));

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

export const dataStatistics: DataStatistics = computeStatistics({
  schemaVersion: datasetVersion.schema_version,
  routes,
  schedules,
  fares,
  municipalitiesCount: municipalities.length,
  transportationTypesCount: transportationTypes.length,
  transportationTypesVerified: transportationTypes.filter(
    (t) => t.verification_status === 'Verified'
  ).length,
  terminalsCount: terminals.filter((t) => !t.is_sample_demo).length,
  verifiedTerminals: terminals.filter(
    (t) => !t.is_sample_demo && t.verification_status === 'Verified'
  ).length,
  terminalsMissingCoordinates: terminals.filter(
    (t) => !t.is_sample_demo && t.latitude === null
  ).length,
  faqsCount: faqs.length,
  verifiedFaqs: faqs.filter((f) => f.verification_status === 'Verified').length,
});

export function getDataStatistics(): DataStatistics {
  return dataStatistics;
}

/**
 * Backward-compatible summary. Values are now derived from the verification
 * dimensions instead of treating every non-demo route as verified.
 */
export function getVerifiedDatabaseCounts() {
  return {
    municipalitiesCount: dataStatistics.municipalities,
    transportTypesCount: dataStatistics.transportationTypesVerified,
    totalTransportCategories: dataStatistics.transportationTypes,
    routesCount: dataStatistics.productionRoutes,
    verifiedCorridorsCount: dataStatistics.verifiedCorridors,
    verifiedOperationalCount: dataStatistics.verifiedOperational,
    verifiedTariffsCount: dataStatistics.verifiedTariffs,
    faqsCount: dataStatistics.faqs,
    terminalsCount: dataStatistics.terminals,
  };
}
