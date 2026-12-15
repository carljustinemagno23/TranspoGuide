import type {
  EnrichedRouteView,
  FareRecord,
  RouteRecord,
  TransportationSchedule,
  VerificationDimension,
} from '../types/database';

/**
 * Dashboard statistics.
 *
 * Counting rules (all derived from records, never from route totals):
 *  - A route counts as a "verified corridor" only when its corridor dimension
 *    is Verified.
 *  - Operational and tariff counts are independent; they never imply each
 *    other.
 *  - Demo records are excluded from every production figure and reported
 *    separately.
 *  - "pending" / "unverified" / "outdated" count routes with AT LEAST ONE
 *    dimension in that state, so a route can appear in more than one bucket.
 */
export interface DataStatistics {
  schemaVersion: number;
  municipalities: number;
  transportationTypes: number;
  transportationTypesVerified: number;

  totalRoutes: number;
  productionRoutes: number;
  demoRoutes: number;

  verifiedCorridors: number;
  verifiedOperational: number;
  verifiedTariffs: number;
  verifiedSchedules: number;

  pendingVerification: number;
  unverifiedRecords: number;
  outdatedRecords: number;

  routesMissingFare: number;
  routesMissingSchedule: number;
  routesMissingCoordinates: number;
  routesMissingDistance: number;
  routesMissingTravelTime: number;

  terminals: number;
  verifiedTerminals: number;
  terminalsMissingCoordinates: number;

  fares: number;
  demoFares: number;
  schedules: number;
  demoSchedules: number;
  faqs: number;
  verifiedFaqs: number;

  /** Curated notes surfaced on the About page / reports. */
  knownGaps: string[];
}

interface StatisticsInput {
  schemaVersion: number;
  routes: RouteRecord[];
  schedules: TransportationSchedule[];
  fares: FareRecord[];
  municipalitiesCount: number;
  transportationTypesCount: number;
  transportationTypesVerified: number;
  terminalsCount: number;
  verifiedTerminals: number;
  terminalsMissingCoordinates: number;
  faqsCount: number;
  verifiedFaqs: number;
}

function dimensionsOf(route: RouteRecord): VerificationDimension[] {
  return [
    route.verification.corridor,
    route.verification.operational,
    route.verification.tariff,
  ];
}

export function computeStatistics(input: StatisticsInput): DataStatistics {
  const {
    schemaVersion,
    routes,
    schedules,
    fares,
    municipalitiesCount,
    transportationTypesCount,
    transportationTypesVerified,
    terminalsCount,
    verifiedTerminals,
    terminalsMissingCoordinates,
    faqsCount,
    verifiedFaqs,
  } = input;

  const productionRoutes = routes.filter((route) => !route.is_sample_demo);
  const demoRoutes = routes.filter((route) => route.is_sample_demo);
  const productionRouteIds = new Set(productionRoutes.map((route) => route.route_id));

  const productionFares = fares.filter(
    (fare) => !fare.is_sample_demo && productionRouteIds.has(fare.route_id)
  );
  const productionSchedules = schedules.filter(
    (schedule) =>
      !schedule.is_sample_demo && productionRouteIds.has(schedule.route_id)
  );

  const routesWithFare = new Set(productionFares.map((fare) => fare.route_id));
  const routesWithSchedule = new Set(
    productionSchedules.map((schedule) => schedule.route_id)
  );

  const hasAny = (route: RouteRecord, status: VerificationDimension['status']) =>
    dimensionsOf(route).some((dimension) => dimension.status === status);

  return {
    schemaVersion,
    municipalities: municipalitiesCount,
    transportationTypes: transportationTypesCount,
    transportationTypesVerified,

    totalRoutes: routes.length,
    productionRoutes: productionRoutes.length,
    demoRoutes: demoRoutes.length,

    verifiedCorridors: productionRoutes.filter(
      (route) => route.verification.corridor.status === 'Verified'
    ).length,
    verifiedOperational: productionRoutes.filter(
      (route) => route.verification.operational.status === 'Verified'
    ).length,
    verifiedTariffs: productionRoutes.filter(
      (route) => route.verification.tariff.status === 'Verified'
    ).length,
    verifiedSchedules: productionSchedules.filter(
      (schedule) => schedule.verification.status === 'Verified'
    ).length,

    pendingVerification: productionRoutes.filter((route) =>
      hasAny(route, 'Pending verification')
    ).length,
    unverifiedRecords: productionRoutes.filter((route) =>
      hasAny(route, 'Unverified')
    ).length,
    outdatedRecords: productionRoutes.filter((route) =>
      hasAny(route, 'Outdated')
    ).length,

    routesMissingFare: productionRoutes.filter(
      (route) => !routesWithFare.has(route.route_id)
    ).length,
    routesMissingSchedule: productionRoutes.filter(
      (route) => !routesWithSchedule.has(route.route_id)
    ).length,
    routesMissingCoordinates: productionRoutes.filter(
      (route) =>
        route.origin_latitude === null || route.destination_latitude === null
    ).length,
    routesMissingDistance: productionRoutes.filter(
      (route) => route.distance_km === null
    ).length,
    routesMissingTravelTime: productionRoutes.filter(
      (route) => route.travel_time_min === null
    ).length,

    terminals: terminalsCount,
    verifiedTerminals,
    terminalsMissingCoordinates,

    fares: fares.length,
    demoFares: fares.filter((fare) => fare.is_sample_demo).length,
    schedules: schedules.length,
    demoSchedules: schedules.filter((schedule) => schedule.is_sample_demo).length,
    faqs: faqsCount,
    verifiedFaqs,

    knownGaps: [
      'No verified fare amounts: every fare record is pending or unavailable.',
      'Most routes have no schedule record at all.',
      'No verified coordinates or route geometry for any municipality, terminal or corridor.',
      'No verified distance or travel-time field values.',
      'Operational details (boarding bay, dispatch, stops) are not field-verified.',
    ],
  };
}

/** True when the corridor dimension is the only verified dimension. */
export function isCorridorOnly(route: RouteRecord): boolean {
  return (
    route.verification.corridor.status === 'Verified' &&
    route.verification.operational.status !== 'Verified' &&
    route.verification.tariff.status !== 'Verified'
  );
}

export function countVerifiedFares(views: EnrichedRouteView[]): number {
  return views.filter((view) => view.route.verification.tariff.status === 'Verified')
    .length;
}
