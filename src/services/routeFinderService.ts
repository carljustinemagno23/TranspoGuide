/**
 * Route Finder — search, matching, alternatives and transfer journeys.
 *
 * Everything here is derived from the schema v2 datasets. The service never
 * invents a corridor, fare, schedule, distance or intermediate stop. When a
 * field has not been collected it reports `not_recorded` and the UI renders an
 * explicit "not recorded" label.
 *
 * Direction rules (Phase 2): a leg is usable in reverse only when the record
 * declares `direction: 'bidirectional'`. No record currently does, so a return
 * transfer is never assumed.
 */
import type {
  DataSource,
  FareMatrixEntry,
  FareRecord,
  Municipality,
  Operator,
  RouteRecord,
  RouteStop,
  RouteVerification,
  TransportationSchedule,
  TransportationType,
  TerminalRecord,
  VerificationDimension,
} from '../types/database';
import {
  getEnrichedRoutes,
  isReverseMatch,
  municipalities,
  transportationTypes,
  terminals,
} from './databaseService';

export type FareInfoStatus =
  | 'verified'
  | 'pending'
  | 'unavailable'
  | 'not_recorded';

export type ScheduleInfoStatus =
  | 'verified'
  | 'pending'
  | 'unavailable'
  | 'not_recorded';

export interface FareSummary {
  status: FareInfoStatus;
  hasRecord: boolean;
  verified: boolean;
  /** Numeric amount, only when the tariff dimension is Verified. */
  amount: number | null;
  currency: 'PHP' | null;
  displayAmount: string | null;
  /** Legacy prose, preserved but never presented as a confirmed fare. */
  recordedText: string | null;
  matrix: FareMatrixEntry[] | null;
  sourceId: string | null;
  verification: VerificationDimension | null;
  note: string;
}

export interface ScheduleSummary {
  status: ScheduleInfoStatus;
  hasRecord: boolean;
  verified: boolean;
  departureText: string | null;
  daysText: string | null;
  frequency: string | null;
  seasonal: string | null;
  verification: VerificationDimension | null;
  note: string;
}

export interface RouteStopView {
  sequence: number;
  name: string;
  municipalityId: string | null;
  barangay: string | null;
  kind: RouteStop['kind'];
}

export interface RouteOption {
  key: string;
  route: RouteRecord;
  origin: Municipality;
  destination: Municipality;
  fromMunicipalityId: string;
  toMunicipalityId: string;
  transportType: TransportationType;
  operator: Operator;
  source: DataSource;
  isReverse: boolean;
  directionLabel: string;
  boardingLocation: string;
  dropoffLocation: string;
  intermediateStops: RouteStopView[];
  distanceKm: number | null;
  travelTimeMinutes: number | null;
  distanceLabel: string;
  travelTimeLabel: string;
  fare: FareSummary;
  schedule: ScheduleSummary;
  terminals: {
    origin: TerminalRecord | null;
    destination: TerminalRecord | null;
  };
  verification: RouteVerification;
}

export interface TransferJourney {
  id: string;
  leg1: RouteOption;
  leg2: RouteOption;
  transferMunicipality: Municipality;
  transferLabel: string;
  totalVerifiedFare: string | null;
  totalFareNote: string;
  totalTravelTime: string | null;
  totalTravelTimeNote: string;
}

export interface RouteSearchFilters {
  includeDirect: boolean;
  includeTransfers: boolean;
  verifiedOnly: boolean;
  hasFareRecord: boolean;
  hasScheduleRecord: boolean;
}

export interface RouteSearchQuery {
  originId: string;
  destinationId: string;
  /** `'all'` or a transportation_type_id. */
  transportationTypeId: string;
  filters: RouteSearchFilters;
}

export const DEFAULT_FILTERS: RouteSearchFilters = {
  includeDirect: true,
  includeTransfers: true,
  verifiedOnly: false,
  hasFareRecord: false,
  hasScheduleRecord: false,
};

export type SearchErrorCode =
  | 'origin_required'
  | 'destination_required'
  | 'same_municipality'
  | 'unknown_origin'
  | 'unknown_destination'
  | 'unknown_transport_type'
  | 'no_result_modes';

export interface SearchValidationError {
  code: SearchErrorCode;
  field: keyof RouteSearchQuery | 'filters';
  message: string;
}

export type RouteQueryValidation =
  | { ok: true }
  | { ok: false; errors: SearchValidationError[] };

export interface RouteSearchMeta {
  documentedDirect: number;
  documentedTransfers: number;
  matchingDirect: number;
  matchingTransfers: number;
  hiddenByFilters: number;
  originHasRecordedRoutes: boolean;
  destinationHasRecordedRoutes: boolean;
  reverseRecordsExist: boolean;
}

export interface RouteSearchResult {
  query: RouteSearchQuery;
  direct: RouteOption[];
  transfers: TransferJourney[];
  meta: RouteSearchMeta;
  notices: string[];
}

export type RouteSearchOutcome =
  | { status: 'ok'; result: RouteSearchResult }
  | { status: 'invalid'; errors: SearchValidationError[] };

const NOT_RECORDED = 'Not recorded';

const municipalityById = new Map(
  municipalities.map((municipality) => [municipality.municipality_id, municipality])
);

/** Type options with the number of production route records per type. */
export function getTransportationTypeOptions() {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const leg of directedLegs()) {
    const routeId = leg.option.route.route_id;
    if (seen.has(routeId)) continue;
    seen.add(routeId);
    const id = leg.option.route.transportation_type_id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return transportationTypes.map((type) => ({
    id: type.transportation_type_id,
    name: type.type_name,
    iconKey: type.icon_key,
    routeCount: counts.get(type.transportation_type_id) ?? 0,
  }));
}

/** One forward option per production route, for the browse list. */
export function getDocumentedCorridors(): RouteOption[] {
  return getEnrichedRoutes({ includeSampleDemo: false })
    .map((view) =>
      buildOption(view, view.route.origin_municipality_id)
    )
    .sort((a, b) =>
      `${a.origin.municipality_name}${a.destination.municipality_name}`.localeCompare(
        `${b.origin.municipality_name}${b.destination.municipality_name}`
      )
    );
}

/**
 * Labels a fare without ever promoting unverified prose to a confirmed amount.
 */
function summariseFare(fare: FareRecord | null): FareSummary {
  if (!fare) {
    return {
      status: 'not_recorded',
      hasRecord: false,
      verified: false,
      amount: null,
      currency: null,
      displayAmount: null,
      recordedText: null,
      matrix: null,
      sourceId: null,
      verification: null,
      note: 'No fare record exists for this route.',
    };
  }

  const dimension = fare.verification;
  const verified = dimension.status === 'Verified' && fare.amount !== null;
  const unavailable =
    dimension.status === 'Unverified' &&
    fare.verification_status === 'Information unavailable';

  const status: FareInfoStatus = verified
    ? 'verified'
    : unavailable
      ? 'unavailable'
      : 'pending';

  const amount = verified ? fare.amount : null;
  const currency = verified ? fare.currency : null;

  return {
    status,
    hasRecord: true,
    verified,
    amount,
    currency,
    displayAmount:
      amount !== null && currency
        ? `${currency} ${amount.toFixed(2)}`
        : amount !== null
          ? String(amount)
          : null,
    recordedText: fare.fare_amount,
    matrix: verified ? fare.fare_matrix : null,
    sourceId: fare.source_id,
    verification: dimension,
    note: verified
      ? 'Fare confirmed against the recorded tariff source.'
      : unavailable
        ? 'A fare record exists but explicitly reports no available tariff.'
        : 'A fare record exists but has not been verified against an authoritative tariff.',
  };
}

function formatScheduleTimes(schedule: TransportationSchedule): string | null {
  if (schedule.departure_times.length > 0) {
    return schedule.departure_times.join(' · ');
  }
  if (schedule.first_departure || schedule.last_departure) {
    return [schedule.first_departure, schedule.last_departure]
      .filter(Boolean)
      .join(' – ');
  }
  return schedule.departure_time || null;
}

function summariseSchedule(
  schedule: TransportationSchedule | null
): ScheduleSummary {
  if (!schedule) {
    return {
      status: 'not_recorded',
      hasRecord: false,
      verified: false,
      departureText: null,
      daysText: null,
      frequency: null,
      seasonal: null,
      verification: null,
      note: 'No schedule record exists for this route.',
    };
  }

  const verified = schedule.verification.status === 'Verified';
  const unavailable =
    schedule.verification_status === 'Information unavailable' ||
    schedule.departure_time.startsWith('Information unavailable');
  const status: ScheduleInfoStatus = verified
    ? 'verified'
    : unavailable
      ? 'unavailable'
      : 'pending';

  const daysText =
    schedule.operating_days.length > 0
      ? schedule.operating_days.join(', ')
      : schedule.operating_days_note || null;

  return {
    status,
    hasRecord: true,
    verified,
    departureText: unavailable ? null : formatScheduleTimes(schedule),
    daysText,
    frequency: schedule.departure_frequency,
    seasonal: schedule.seasonal_availability,
    verification: schedule.verification,
    note: verified
      ? 'Departure details are confirmed.'
      : unavailable
        ? 'A schedule record exists but explicitly reports that times are unavailable.'
        : 'A schedule record exists but its departure details are not verified.',
  };
}

function stopViews(stops: RouteStop[], isReverse: boolean): RouteStopView[] {
  const ordered = isReverse ? [...stops].reverse() : stops;
  return ordered
    .filter((stop) => stop.kind === 'intermediate' || stop.kind === 'transfer')
    .map((stop) => ({
      sequence: stop.sequence,
      name: stop.name,
      municipalityId: stop.municipality_id,
      barangay: stop.barangay,
      kind: stop.kind,
    }));
}

/**
 * Terminal lookup by municipality AND transportation type. A bus terminal is
 * never presented as a van or ferry terminal.
 */
function terminalFor(
  municipalityId: string,
  transportationTypeId: string
): TerminalRecord | null {
  return (
    terminals.find(
      (terminal) =>
        !terminal.is_sample_demo &&
        terminal.municipality_id === municipalityId &&
        terminal.transportation_type_id === transportationTypeId
    ) ?? null
  );
}

function directionLabel(route: RouteRecord, isReverse: boolean): string {
  if (isReverse) return 'Reverse trip (recorded in both directions)';
  switch (route.direction) {
    case 'bidirectional':
      return 'Recorded in both directions';
    case 'circular':
      return 'Circular route';
    case 'intra_municipality':
      return 'Within one municipality';
    default:
      return 'One-way record · origin → destination';
  }
}

function buildOption(
  view: ReturnType<typeof getEnrichedRoutes>[number],
  requestedOriginId: string
): RouteOption {
  const isReverse = isReverseMatch(view.route, requestedOriginId);
  const origin = isReverse ? view.destination : view.origin;
  const destination = isReverse ? view.origin : view.destination;

  return {
    key: `${view.route.route_id}:${isReverse ? 'reverse' : 'forward'}`,
    route: view.route,
    origin,
    destination,
    fromMunicipalityId: origin.municipality_id,
    toMunicipalityId: destination.municipality_id,
    transportType: view.transportType,
    operator: view.operator,
    source: view.source,
    isReverse,
    directionLabel: directionLabel(view.route, isReverse),
    boardingLocation: isReverse
      ? view.route.dropoff_location
      : view.route.boarding_location,
    dropoffLocation: isReverse
      ? view.route.boarding_location
      : view.route.dropoff_location,
    intermediateStops: stopViews(view.route.stops, isReverse),
    distanceKm: view.route.distance_km,
    travelTimeMinutes: view.route.travel_time_min,
    distanceLabel:
      view.route.distance_km !== null
        ? `${view.route.distance_km} km`
        : NOT_RECORDED,
    travelTimeLabel:
      view.route.travel_time_min !== null
        ? `${view.route.travel_time_min} min`
        : NOT_RECORDED,
    fare: summariseFare(view.fare),
    schedule: summariseSchedule(view.schedule),
    terminals: {
      origin: terminalFor(origin.municipality_id, view.route.transportation_type_id),
      destination: terminalFor(
        destination.municipality_id,
        view.route.transportation_type_id
      ),
    },
    verification: view.route.verification,
  };
}

interface DirectedLeg {
  option: RouteOption;
  fromId: string;
  toId: string;
}

let legCache: DirectedLeg[] | null = null;

/**
 * Every usable direction of every production route. `bidirectional` records
 * contribute two legs; every other record contributes exactly one.
 */
function directedLegs(): DirectedLeg[] {
  if (legCache) return legCache;

  legCache = getEnrichedRoutes({ includeSampleDemo: false }).flatMap((view) => {
    const forward: DirectedLeg = {
      option: buildOption(view, view.route.origin_municipality_id),
      fromId: view.route.origin_municipality_id,
      toId: view.route.destination_municipality_id,
    };
    if (view.route.direction !== 'bidirectional') return [forward];

    const reverse: DirectedLeg = {
      option: buildOption(view, view.route.destination_municipality_id),
      fromId: view.route.destination_municipality_id,
      toId: view.route.origin_municipality_id,
    };
    return [forward, reverse];
  });

  return legCache;
}

function legsByOrigin(): Map<string, DirectedLeg[]> {
  const map = new Map<string, DirectedLeg[]>();
  for (const leg of directedLegs()) {
    const bucket = map.get(leg.fromId);
    if (bucket) bucket.push(leg);
    else map.set(leg.fromId, [leg]);
  }
  return map;
}

const byOrigin = legsByOrigin();

export function normalizeQuery(query: RouteSearchQuery): RouteSearchQuery {
  return {
    originId: query.originId.trim(),
    destinationId: query.destinationId.trim(),
    transportationTypeId: query.transportationTypeId || 'all',
    filters: {
      includeDirect: query.filters?.includeDirect ?? DEFAULT_FILTERS.includeDirect,
      includeTransfers:
        query.filters?.includeTransfers ?? DEFAULT_FILTERS.includeTransfers,
      verifiedOnly: query.filters?.verifiedOnly ?? DEFAULT_FILTERS.verifiedOnly,
      hasFareRecord:
        query.filters?.hasFareRecord ?? DEFAULT_FILTERS.hasFareRecord,
      hasScheduleRecord:
        query.filters?.hasScheduleRecord ?? DEFAULT_FILTERS.hasScheduleRecord,
    },
  };
}

export function validateRouteQuery(
  query: RouteSearchQuery
): RouteQueryValidation {
  const normalized = normalizeQuery(query);
  const errors: SearchValidationError[] = [];

  if (!normalized.originId) {
    errors.push({
      code: 'origin_required',
      field: 'originId',
      message: 'Choose an origin municipality.',
    });
  }
  if (!normalized.destinationId) {
    errors.push({
      code: 'destination_required',
      field: 'destinationId',
      message: 'Choose a destination municipality.',
    });
  }
  if (
    normalized.originId &&
    normalized.destinationId &&
    normalized.originId === normalized.destinationId
  ) {
    errors.push({
      code: 'same_municipality',
      field: 'destinationId',
      message:
        'Origin and destination must be different municipalities. Local barangay crossings are covered by the Transportation directory.',
    });
  }
  if (normalized.originId && !municipalityById.has(normalized.originId)) {
    errors.push({
      code: 'unknown_origin',
      field: 'originId',
      message: 'The selected origin is not one of the 18 Antique municipalities.',
    });
  }
  if (
    normalized.destinationId &&
    !municipalityById.has(normalized.destinationId)
  ) {
    errors.push({
      code: 'unknown_destination',
      field: 'destinationId',
      message:
        'The selected destination is not one of the 18 Antique municipalities.',
    });
  }
  if (
    normalized.transportationTypeId !== 'all' &&
    !transportationTypes.some(
      (type) => type.transportation_type_id === normalized.transportationTypeId
    )
  ) {
    errors.push({
      code: 'unknown_transport_type',
      field: 'transportationTypeId',
      message: 'The selected transportation type is not recognised.',
    });
  }
  if (
    !normalized.filters.includeDirect &&
    !normalized.filters.includeTransfers
  ) {
    errors.push({
      code: 'no_result_modes',
      field: 'filters',
      message: 'Choose direct routes, connecting routes, or both.',
    });
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true };
}

export function queriesEqual(
  a: RouteSearchQuery,
  b: RouteSearchQuery
): boolean {
  const left = normalizeQuery(a);
  const right = normalizeQuery(b);
  return JSON.stringify(left) === JSON.stringify(right);
}

function passesFilters(
  option: RouteOption,
  query: RouteSearchQuery
): boolean {
  const { filters, transportationTypeId } = query;
  if (
    transportationTypeId !== 'all' &&
    option.route.transportation_type_id !== transportationTypeId
  ) {
    return false;
  }
  if (
    filters.verifiedOnly &&
    option.route.verification.corridor.status !== 'Verified'
  ) {
    return false;
  }
  if (filters.hasFareRecord && option.fare.status === 'not_recorded') {
    return false;
  }
  if (
    filters.hasScheduleRecord &&
    (option.schedule.status === 'not_recorded' ||
      option.schedule.status === 'unavailable')
  ) {
    return false;
  }
  return true;
}

function findTransferJourneys(
  originId: string,
  destinationId: string
): TransferJourney[] {
  const journeys: TransferJourney[] = [];
  const seen = new Set<string>();

  const firstLegs = (byOrigin.get(originId) ?? []).filter(
    (leg) => leg.toId !== destinationId
  );

  for (const first of firstLegs) {
    const transferId = first.toId;
    if (transferId === originId || transferId === destinationId) continue;

    const transferMunicipality = municipalityById.get(transferId);
    if (!transferMunicipality) continue;

    for (const second of byOrigin.get(transferId) ?? []) {
      if (second.toId !== destinationId) continue;
      if (second.option.route.route_id === first.option.route.route_id) continue;

      const id = `${first.option.key}>${second.option.key}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const totalFare =
        first.option.fare.status === 'verified' &&
        second.option.fare.status === 'verified' &&
        first.option.fare.amount !== null &&
        second.option.fare.amount !== null &&
        first.option.fare.currency &&
        second.option.fare.currency
          ? `${first.option.fare.currency} ${(
              first.option.fare.amount + second.option.fare.amount
            ).toFixed(2)}`
          : null;

      const totalMinutes =
        first.option.travelTimeMinutes !== null &&
        second.option.travelTimeMinutes !== null
          ? first.option.travelTimeMinutes + second.option.travelTimeMinutes
          : null;

      journeys.push({
        id,
        leg1: first.option,
        leg2: second.option,
        transferMunicipality,
        transferLabel: `Transfer at ${transferMunicipality.municipality_name}`,
        totalVerifiedFare: totalFare,
        totalFareNote:
          totalFare === null
            ? 'Total fare unavailable — no verified fare exists for both legs.'
            : 'Both leg fares are verified.',
        totalTravelTime: totalMinutes !== null ? `${totalMinutes} min` : null,
        totalTravelTimeNote:
          totalMinutes === null
            ? 'Total travel time unavailable — the legs have no recorded duration.'
            : 'Sum of the recorded leg durations.',
      });
    }
  }

  // Deterministic order: fully verified first, then verified first leg.
  const score = (journey: TransferJourney) =>
    (journey.leg1.verification.corridor.status === 'Verified' ? 2 : 0) +
    (journey.leg2.verification.corridor.status === 'Verified' ? 1 : 0);

  return journeys
    .sort((a, b) => {
      const delta = score(b) - score(a);
      if (delta !== 0) return delta;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 8);
}

export function searchRoutes(query: RouteSearchQuery): RouteSearchOutcome {
  const normalized = normalizeQuery(query);
  const validation = validateRouteQuery(normalized);
  if (!validation.ok) {
    return { status: 'invalid', errors: validation.errors };
  }

  const { originId, destinationId } = normalized;
  const directLegs = directedLegs().filter(
    (leg) => leg.fromId === originId && leg.toId === destinationId
  );
  const directOptions = directLegs.map((leg) => leg.option);

  const transfersRaw = findTransferJourneys(originId, destinationId);

  const originHasRecordedRoutes = directedLegs().some(
    (leg) => leg.fromId === originId
  );
  const destinationHasRecordedRoutes = directedLegs().some(
    (leg) => leg.toId === destinationId
  );
  const reverseRecordsExist = directedLegs().some(
    (leg) => leg.fromId === destinationId && leg.toId === originId
  );

  const direct = normalized.filters.includeDirect
    ? directOptions.filter((option) => passesFilters(option, normalized))
    : [];
  const transfers = normalized.filters.includeTransfers
    ? transfersRaw.filter(
        (journey) =>
          passesFilters(journey.leg1, normalized) &&
          passesFilters(journey.leg2, normalized)
      )
    : [];

  const documentedOptions = directOptions.length + transfersRaw.length;
  const visibleOptions = direct.length + transfers.length;

  const notices: string[] = [];
  if (directOptions.length === 0 && transfersRaw.length === 0) {
    notices.push(
      'No documented corridor connects these two municipalities. This does not prove travel is impossible — the dataset is incomplete.'
    );
    if (!originHasRecordedRoutes) {
      notices.push(
        'No recorded route currently starts in this origin municipality.'
      );
    }
    if (!destinationHasRecordedRoutes) {
      notices.push(
        'No recorded route currently ends in this destination municipality.'
      );
    }
  }
  if (
    directOptions.length === 0 &&
    reverseRecordsExist &&
    transfersRaw.length === 0
  ) {
    notices.push(
      'A route exists in the opposite direction but is not recorded as bidirectional, so it is not shown as a return trip.'
    );
  }
  if (documentedOptions > 0 && visibleOptions === 0) {
    notices.push(
      `${documentedOptions} documented option(s) exist but were hidden by the selected filters.`
    );
  }

  return {
    status: 'ok',
    result: {
      query: normalized,
      direct,
      transfers,
      meta: {
        documentedDirect: directOptions.length,
        documentedTransfers: transfersRaw.length,
        matchingDirect: direct.length,
        matchingTransfers: transfers.length,
        hiddenByFilters: documentedOptions - visibleOptions,
        originHasRecordedRoutes,
        destinationHasRecordedRoutes,
        reverseRecordsExist,
      },
      notices,
    },
  };
}

/** Journey counts for a municipality pair, used by quick-pick hints. */
export function countDocumentedJourneys(
  originId: string,
  destinationId: string
): { direct: number; transfers: number } {
  if (!originId || !destinationId || originId === destinationId) {
    return { direct: 0, transfers: 0 };
  }
  return {
    direct: directedLegs().filter(
      (leg) => leg.fromId === originId && leg.toId === destinationId
    ).length,
    transfers: findTransferJourneys(originId, destinationId).length,
  };
}
