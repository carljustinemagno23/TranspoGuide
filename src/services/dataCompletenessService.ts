/**
 * Phase 5 — Data completeness and verification inventory.
 *
 * Pure, deterministic calculations over the validated dataset bundle. Nothing
 * here writes or invents transportation facts: a missing value is counted as
 * missing and reported. Demo records are excluded from production counts and
 * reported separately.
 */
import type {
  VerificationDimension,
  VerificationState,
} from '../types/database';
import type { DatasetBundle } from './validationService';

export interface FieldCoverage {
  field: string;
  recorded: number;
  missing: number;
  total: number;
}

export type VerificationStateCounts = Record<VerificationState, number>;

export interface DimensionCompleteness {
  corridor: VerificationStateCounts;
  operational: VerificationStateCounts;
  tariff: VerificationStateCounts;
  schedule: VerificationStateCounts;
  fare: VerificationStateCounts;
}

export interface DataCompletenessReport {
  generatedFrom: {
    schemaVersion: number;
    municipalities: number;
    transportationTypes: number;
    operators: number;
    operatorsDemo: number;
    routesTotal: number;
    routesProduction: number;
    routesDemo: number;
    fares: number;
    faresDemo: number;
    schedules: number;
    schedulesDemo: number;
    terminals: number;
    terminalsDemo: number;
    faqs: number;
    dataSources: number;
  };
  inventory: {
    uniqueCorridors: number;
    verifiedCorridors: number;
    unverifiedCorridors: number;
    routesWithFareRecord: number;
    routesMissingFare: number;
    routesWithScheduleRecord: number;
    routesMissingSchedule: number;
    routesWithIntermediateStops: number;
    routesMissingReturnDirection: number;
    routesMissingReturnDirectionIds: string[];
    stopsRecorded: number;
    terminalMunicipalities: number;
    municipalitiesWithoutTerminal: string[];
    verifiedFares: number;
    verifiedSchedules: number;
    verifiedTerminals: number;
    verifiedOperational: number;
    verifiedTariffs: number;
  };
  transportationTypes: Array<{ id: string; name: string; routes: number }>;
  missing: {
    routes: FieldCoverage[];
    fares: FieldCoverage[];
    schedules: FieldCoverage[];
    terminals: FieldCoverage[];
    operators: FieldCoverage[];
    municipalities: FieldCoverage[];
    faqs: FieldCoverage[];
  };
  verification: DimensionCompleteness;
  sources: {
    verifiedDimensions: number;
    verifiedWithSource: number;
    verifiedWithDate: number;
    verifiedWithVerifiedBy: number;
  };
}

function emptyStateCounts(): VerificationStateCounts {
  return {
    Verified: 0,
    'Pending verification': 0,
    Unverified: 0,
    Outdated: 0,
    Rejected: 0,
    'Needs re-verification': 0,
    'Not applicable': 0,
  };
}

function countStates(dimensions: VerificationDimension[]): VerificationStateCounts {
  const counts = emptyStateCounts();
  for (const dimension of dimensions) counts[dimension.status] += 1;
  return counts;
}

function coverage<T>(
  field: string,
  items: T[],
  present: (item: T) => boolean
): FieldCoverage {
  const recorded = items.reduce((total, item) => total + (present(item) ? 1 : 0), 0);
  return { field, recorded, missing: items.length - recorded, total: items.length };
}

export function computeDataCompleteness(bundle: DatasetBundle): DataCompletenessReport {
  const { municipalities, transportationTypes, transportRecords, faqs, dataSources } = bundle;
  const { operators, routes, schedules, fares, terminals } = transportRecords;

  const productionRoutes = routes.filter((route) => !route.is_sample_demo);
  const demoRoutes = routes.filter((route) => route.is_sample_demo);
  const productionFares = fares.filter((fare) => !fare.is_sample_demo);
  const demoFares = fares.filter((fare) => fare.is_sample_demo);
  const productionSchedules = schedules.filter((schedule) => !schedule.is_sample_demo);
  const demoSchedules = schedules.filter((schedule) => schedule.is_sample_demo);
  const productionTerminals = terminals.filter((terminal) => !terminal.is_sample_demo);
  const demoTerminals = terminals.filter((terminal) => terminal.is_sample_demo);

  const routeIds = new Set(productionRoutes.map((route) => route.route_id));
  const routesWithFare = new Set(
    productionFares.filter((fare) => routeIds.has(fare.route_id)).map((fare) => fare.route_id)
  );
  const routesWithSchedule = new Set(
    productionSchedules.filter((schedule) => routeIds.has(schedule.route_id)).map((schedule) => schedule.route_id)
  );

  const corridorKeys = new Set(
    productionRoutes.map(
      (route) => `${route.origin_municipality_id}->${route.destination_municipality_id}`
    )
  );
  const directedKeys = new Set(
    productionRoutes.map(
      (route) =>
        `${route.origin_municipality_id}->${route.destination_municipality_id}:${route.transportation_type_id}`
    )
  );

  const reverseExists = (originId: string, destinationId: string, typeId: string) =>
    directedKeys.has(`${destinationId}->${originId}:${typeId}`) ||
    productionRoutes.some(
      (route) =>
        route.direction === 'bidirectional' &&
        route.origin_municipality_id === destinationId &&
        route.destination_municipality_id === originId
    );

  const missingReturn = productionRoutes.filter(
    (route) =>
      route.direction === 'origin_to_destination' &&
      !reverseExists(route.origin_municipality_id, route.destination_municipality_id, route.transportation_type_id)
  );

  const terminalMunicipalityIds = new Set(
    productionTerminals.map((terminal) => terminal.municipality_id)
  );
  const municipalitiesWithoutTerminal = municipalities
    .filter((municipality) => !terminalMunicipalityIds.has(municipality.municipality_id))
    .map((municipality) => municipality.municipality_name);

  const productionOperators = operators.filter((operator) => !operator.is_sample_demo);
  const demoOperators = operators.filter((operator) => operator.is_sample_demo);

  const routeDimensions: VerificationDimension[] = productionRoutes.flatMap((route) => [
    route.verification.corridor,
    route.verification.operational,
    route.verification.tariff,
  ]);
  const fareDimensions = productionFares.map((fare) => fare.verification);
  const scheduleDimensions = productionSchedules.map((schedule) => schedule.verification);

  const allVerified: VerificationDimension[] = [
    ...routeDimensions,
    ...fareDimensions,
    ...scheduleDimensions,
  ].filter((dimension) => dimension.status === 'Verified');

  const nonEmpty = (value: string | null | undefined): boolean =>
    typeof value === 'string' && value.trim().length > 0;

  const routeCoords = (route: (typeof productionRoutes)[number]) =>
    route.origin_latitude !== null &&
    route.origin_longitude !== null &&
    route.destination_latitude !== null &&
    route.destination_longitude !== null;

  const stopCount = productionRoutes.reduce((total, route) => total + route.stops.length, 0);

  return {
    generatedFrom: {
      schemaVersion: bundle.datasetVersion.schema_version,
      municipalities: municipalities.length,
      transportationTypes: transportationTypes.length,
      operators: productionOperators.length,
      operatorsDemo: demoOperators.length,
      routesTotal: routes.length,
      routesProduction: productionRoutes.length,
      routesDemo: demoRoutes.length,
      fares: productionFares.length,
      faresDemo: demoFares.length,
      schedules: productionSchedules.length,
      schedulesDemo: demoSchedules.length,
      terminals: productionTerminals.length,
      terminalsDemo: demoTerminals.length,
      faqs: faqs.length,
      dataSources: dataSources.length,
    },
    inventory: {
      uniqueCorridors: corridorKeys.size,
      verifiedCorridors: productionRoutes.filter((r) => r.verification.corridor.status === 'Verified').length,
      unverifiedCorridors: productionRoutes.filter((r) => r.verification.corridor.status !== 'Verified').length,
      routesWithFareRecord: routesWithFare.size,
      routesMissingFare: productionRoutes.length - routesWithFare.size,
      routesWithScheduleRecord: routesWithSchedule.size,
      routesMissingSchedule: productionRoutes.length - routesWithSchedule.size,
      routesWithIntermediateStops: productionRoutes.filter((r) =>
        r.stops.some((stop) => stop.kind === 'intermediate' || stop.kind === 'transfer')
      ).length,
      routesMissingReturnDirection: missingReturn.length,
      routesMissingReturnDirectionIds: missingReturn.map((r) => r.route_id).sort(),
      stopsRecorded: stopCount,
      terminalMunicipalities: terminalMunicipalityIds.size,
      municipalitiesWithoutTerminal,
      verifiedFares: productionFares.filter((fare) => fare.verification.status === 'Verified').length,
      verifiedSchedules: productionSchedules.filter((schedule) => schedule.verification.status === 'Verified').length,
      verifiedTerminals: productionTerminals.filter((terminal) => terminal.verification_status === 'Verified').length,
      verifiedOperational: productionRoutes.filter((r) => r.verification.operational.status === 'Verified').length,
      verifiedTariffs: productionRoutes.filter((r) => r.verification.tariff.status === 'Verified').length,
    },
    transportationTypes: transportationTypes.map((type) => ({
      id: type.transportation_type_id,
      name: type.type_name,
      routes: productionRoutes.filter((route) => route.transportation_type_id === type.transportation_type_id).length,
    })),
    missing: {
      routes: [
        coverage('origin municipality', productionRoutes, (r) => nonEmpty(r.origin_municipality_id)),
        coverage('destination municipality', productionRoutes, (r) => nonEmpty(r.destination_municipality_id)),
        coverage('direction', productionRoutes, (r) => nonEmpty(r.direction)),
        coverage('transportation type', productionRoutes, (r) => nonEmpty(r.transportation_type_id)),
        coverage('intermediate stops', productionRoutes, (r) =>
          r.stops.some((stop) => stop.kind === 'intermediate' || stop.kind === 'transfer')
        ),
        coverage('boarding location', productionRoutes, (r) => nonEmpty(r.boarding_location)),
        coverage('drop-off location', productionRoutes, (r) => nonEmpty(r.dropoff_location)),
        coverage('fare record', productionRoutes, (r) => routesWithFare.has(r.route_id)),
        coverage('schedule record', productionRoutes, (r) => routesWithSchedule.has(r.route_id)),
        coverage('frequency', productionRoutes, (r) => nonEmpty(r.frequency)),
        coverage('travel duration', productionRoutes, (r) => r.travel_time_min !== null),
        coverage('distance', productionRoutes, (r) => r.distance_km !== null),
        coverage('operator', productionRoutes, (r) => nonEmpty(r.operator_id)),
        coverage('route geometry', productionRoutes, (r) => r.geometry !== null),
        coverage('endpoint coordinates', productionRoutes, routeCoords),
        coverage('endpoint barangays', productionRoutes, (r) =>
          nonEmpty(r.origin_barangay) && nonEmpty(r.destination_barangay)
        ),
        coverage('corridor evidence source', productionRoutes, (r) =>
          nonEmpty(r.verification.corridor.evidence.source_id)
        ),
        coverage('verified_by', productionRoutes, (r) => nonEmpty(r.verified_by)),
        coverage('verified_on', productionRoutes, (r) => nonEmpty(r.verified_on)),
      ],
      fares: [
        coverage('numeric amount', productionFares, (f) => f.amount !== null),
        coverage('currency', productionFares, (f) => f.currency !== null),
        coverage('fare matrix', productionFares, (f) => f.fare_matrix !== null && f.fare_matrix.length > 0),
        coverage('passenger categories', productionFares, (f) => f.passenger_categories.length > 0),
        coverage('discount conditions', productionFares, (f) => f.discount_conditions.length > 0),
        coverage('source', productionFares, (f) => nonEmpty(f.source_id)),
        coverage('verification date', productionFares, (f) => nonEmpty(f.verification_date)),
        coverage('verified tariff dimension', productionFares, (f) => f.verification.status === 'Verified'),
      ],
      schedules: [
        coverage('operating days', productionSchedules, (s) => s.operating_days.length > 0),
        coverage('departure times', productionSchedules, (s) => s.departure_times.length > 0),
        coverage('first departure', productionSchedules, (s) => nonEmpty(s.first_departure)),
        coverage('last departure', productionSchedules, (s) => nonEmpty(s.last_departure)),
        coverage('departure frequency', productionSchedules, (s) => nonEmpty(s.departure_frequency)),
        coverage('seasonal availability', productionSchedules, (s) => nonEmpty(s.seasonal_availability)),
        coverage('verified schedule dimension', productionSchedules, (s) => s.verification.status === 'Verified'),
      ],
      terminals: [
        coverage('latitude', productionTerminals, (t) => t.latitude !== null),
        coverage('longitude', productionTerminals, (t) => t.longitude !== null),
        coverage('barangay', productionTerminals, (t) => nonEmpty(t.barangay)),
        coverage('contact phone', productionTerminals, (t) => nonEmpty(t.contact.phone)),
        coverage('contact email', productionTerminals, (t) => nonEmpty(t.contact.email)),
        coverage('office hours', productionTerminals, (t) => nonEmpty(t.contact.office_hours)),
        coverage('verified terminal', productionTerminals, (t) => t.verification_status === 'Verified'),
      ],
      operators: [
        coverage('contact phone', productionOperators, (o) => nonEmpty(o.contact.phone)),
        coverage('contact email', productionOperators, (o) => nonEmpty(o.contact.email)),
        coverage('office hours', productionOperators, (o) => nonEmpty(o.contact.office_hours)),
      ],
      municipalities: [
        coverage('latitude', municipalities, (m) => m.latitude !== null),
        coverage('longitude', municipalities, (m) => m.longitude !== null),
        coverage('poblacion barangay', municipalities, (m) => nonEmpty(m.poblacion_barangay)),
        coverage('source', municipalities, (m) => nonEmpty(m.source_id)),
      ],
      faqs: [
        coverage('English question and answer', faqs, (f) =>
          nonEmpty(f.question_en) && nonEmpty(f.answer_en)
        ),
        coverage('Filipino question and answer', faqs, (f) =>
          nonEmpty(f.question_fil) && nonEmpty(f.answer_fil)
        ),
        coverage('Kinaray-a question and answer', faqs, (f) =>
          nonEmpty(f.question_kar) && nonEmpty(f.answer_kar)
        ),
        coverage('municipality-linked FAQ', faqs, (f) => nonEmpty(f.municipality_id)),
        coverage('verified FAQ', faqs, (f) => f.verification_status === 'Verified'),
      ],
    },
    verification: {
      corridor: countStates(productionRoutes.map((r) => r.verification.corridor)),
      operational: countStates(productionRoutes.map((r) => r.verification.operational)),
      tariff: countStates(productionRoutes.map((r) => r.verification.tariff)),
      schedule: countStates(scheduleDimensions),
      fare: countStates(fareDimensions),
    },
    sources: {
      verifiedDimensions: allVerified.length,
      verifiedWithSource: allVerified.filter((d) => nonEmpty(d.evidence.source_id)).length,
      verifiedWithDate: allVerified.filter((d) => nonEmpty(d.evidence.verified_on)).length,
      verifiedWithVerifiedBy: allVerified.filter((d) => nonEmpty(d.evidence.verified_by)).length,
    },
  };
}
