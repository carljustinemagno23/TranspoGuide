/**
 * Interactive map data service.
 *
 * All geographic geometry comes from `src/data/geo/antique-municipalities.geo.json`,
 * which is generated from OpenStreetMap administrative relations (ODbL). The
 * service never invents coordinates:
 *
 * - municipality markers use the OSM place/label point recorded in the geo file;
 * - terminal markers only use exact coordinates when the terminal record itself
 *   contains them, otherwise they are explicitly `municipality` precision and
 *   sit on the municipality label point;
 * - route lines are only returned when the route record contains a valid
 *   LineString geometry;
 * - boarding/drop-off text never becomes a map pin without coordinates;
 * - landmarks have no coordinates in the dataset, so they resolve to their
 *   gateway municipality instead of a fabricated pin.
 */
import geoData from '../data/geo/antique-municipalities.geo.json';
import {
  getDocumentedCorridors,
  searchRoutes,
  type RouteOption,
  type TransferJourney,
} from './routeFinderService';
import {
  getMunicipalityById,
  municipalities,
  terminals,
  transportationTypes,
} from './databaseService';
import type {
  Municipality,
  RouteGeometry,
  RouteStop,
  TerminalRecord,
  TransportationType,
} from '../types/database';

export type LngLat = [number, number];

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface MapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface MapPolygonGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: LngLat[][] | LngLat[][][];
}

export interface MunicipalityBoundaryProperties {
  municipality_id: string;
  municipality_name: string;
  district_zone: string;
  osm_relation_id: number;
  osm_url: string;
  label_point: [number, number];
  label_point_source: string;
}

export interface MunicipalityBoundaryFeature {
  type: 'Feature';
  id: string;
  properties: MunicipalityBoundaryProperties;
  geometry: MapPolygonGeometry;
}

export interface MapGeoMetadata {
  name: string;
  description: string;
  source: string;
  source_url: string;
  provider_url: string;
  fetched_on: string;
  license: string;
  license_url: string;
  attribution: string;
  simplification_tolerance_deg: number;
  coordinate_precision_decimals: number;
  label_point_note: string;
  geometry_note: string;
  municipality_relation_ids: Record<string, number>;
}

export interface MapGeoDataset {
  type: 'FeatureCollection';
  metadata: MapGeoMetadata;
  bbox: [number, number, number, number];
  features: MunicipalityBoundaryFeature[];
}

export interface MunicipalityMarker {
  municipality: Municipality;
  boundary: MunicipalityBoundaryFeature;
  /** OSM place/label point, not an official poblacion coordinate. */
  point: MapPoint;
  osmUrl: string;
}

export type MapLocationPrecision = 'exact' | 'municipality';

export interface MapTerminal {
  terminal: TerminalRecord;
  municipality: Municipality;
  transportType: TransportationType | null;
  /** Exact surveyed coordinates, only when present in the terminal record. */
  coordinates: MapPoint | null;
  /** Municipality label point, used for disclosed municipality-level display. */
  municipalityPoint: MapPoint;
  displayPoint: MapPoint;
  locationPrecision: MapLocationPrecision;
}

export interface MapTransportMode {
  id: string;
  name: string;
  iconKey: TransportationType['icon_key'];
  productionRoutes: number;
  verifiedRoutes: number;
  terminalRecords: number;
}

export interface MapUnsupportedMode {
  id: string;
  name: string;
  reason: string;
}

export interface MapRouteStop {
  sequence: number;
  name: string;
  barangay: string | null;
  kind: RouteStop['kind'];
  municipalityId: string | null;
  municipalityName: string | null;
  coordinates: MapPoint | null;
  displayPoint: MapPoint | null;
  precision: MapLocationPrecision | 'none';
}

export interface MapRouteVisual {
  option: RouteOption;
  originPoint: MapPoint;
  originPrecision: MapLocationPrecision;
  destinationPoint: MapPoint;
  destinationPrecision: MapLocationPrecision;
  stops: MapRouteStop[];
  /** Only a recorded, valid LineString; never a straight-line fallback. */
  geometry: MapPoint[] | null;
  geometryStatus: 'recorded' | 'not_recorded' | 'invalid';
  boardingPoint: string;
  dropoffPoint: string;
  boardingCoordinates: MapPoint | null;
  dropoffCoordinates: MapPoint | null;
}

export interface MapTransferVisual {
  journey: TransferJourney;
  legs: MapRouteVisual[];
  municipalities: Array<{
    municipality: Municipality;
    point: MapPoint;
    role: 'origin' | 'transfer' | 'destination';
  }>;
  geometry: MapPoint[][] | null;
  geometryStatus: 'recorded' | 'partial' | 'not_recorded';
}

export interface MapRouteRequest {
  originId: string;
  destinationId: string;
  transportationTypeId?: string;
  routeId?: string;
  transferRouteIds?: [string, string];
}

export interface MapRouteRequestResult {
  origin: Municipality | null;
  destination: Municipality | null;
  direct: RouteOption[];
  transfers: TransferJourney[];
  selectedRoute: RouteOption | null;
  selectedJourney: TransferJourney | null;
  notices: string[];
}

export type MapSearchResultKind =
  | 'municipality'
  | 'terminal'
  | 'landmark'
  | 'route';

export interface MapSearchResult {
  id: string;
  kind: MapSearchResultKind;
  label: string;
  subtitle: string;
  point: MapPoint | null;
  municipalityIds: string[];
  routeId?: string;
  precision?: MapLocationPrecision;
}

export interface GeoValidationIssue {
  path: string;
  message: string;
}

export interface GeoValidationReport {
  ok: boolean;
  featureCount: number;
  boundaryVertexCount: number;
  issues: GeoValidationIssue[];
}

const dataset = geoData as unknown as MapGeoDataset;

export const mapGeoMetadata = dataset.metadata;

export const mapBounds: MapBounds = {
  south: dataset.bbox[1],
  west: dataset.bbox[0],
  north: dataset.bbox[3],
  east: dataset.bbox[2],
};

export const MUNICIPALITY_BOUNDARIES: MunicipalityBoundaryFeature[] =
  dataset.features;

const boundaryById = new Map(
  MUNICIPALITY_BOUNDARIES.map((feature) => [
    feature.properties.municipality_id,
    feature,
  ])
);

/** Wider guard used whenever a coordinate from a record is rendered. */
export const MAP_COORDINATE_BOUNDS: MapBounds = {
  south: 10.0,
  west: 121.0,
  north: 12.6,
  east: 123.0,
};

export function isValidMapPoint(point: MapPoint | null | undefined): boolean {
  if (!point) return false;
  return (
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= MAP_COORDINATE_BOUNDS.south &&
    point.latitude <= MAP_COORDINATE_BOUNDS.north &&
    point.longitude >= MAP_COORDINATE_BOUNDS.west &&
    point.longitude <= MAP_COORDINATE_BOUNDS.east
  );
}

function pointFromLngLat([longitude, latitude]: LngLat): MapPoint {
  return { latitude, longitude };
}

function exactPoint(
  latitude: number | null,
  longitude: number | null
): MapPoint | null {
  if (latitude === null || longitude === null) return null;
  const point = { latitude, longitude };
  return isValidMapPoint(point) ? point : null;
}

export function getMunicipalityBoundary(
  municipalityId: string
): MunicipalityBoundaryFeature | null {
  return boundaryById.get(municipalityId) ?? null;
}

export function getMunicipalityLabelPoint(
  municipalityId: string
): MapPoint | null {
  const boundary = boundaryById.get(municipalityId);
  if (!boundary) return null;
  return pointFromLngLat(boundary.properties.label_point);
}

export function getMunicipalityMarkers(): MunicipalityMarker[] {
  return municipalities.flatMap((municipality) => {
    const boundary = boundaryById.get(municipality.municipality_id);
    if (!boundary) return [];
    return [
      {
        municipality,
        boundary,
        point: pointFromLngLat(boundary.properties.label_point),
        osmUrl: boundary.properties.osm_url,
      },
    ];
  });
}

/**
 * Modes shown on the map. A mode is supported only when at least one
 * production route of that type has a Verified corridor dimension. Types with
 * no verified corridor record (vans, tricycles) and types whose availability is
 * explicitly unavailable (taxis) are excluded.
 */
export function getSupportedTransportModes(): MapTransportMode[] {
  const corridors = getDocumentedCorridors();
  return transportationTypes.flatMap((type) => {
    const routes = corridors.filter(
      (option) => option.route.transportation_type_id === type.transportation_type_id
    );
    const verified = routes.filter(
      (option) => option.route.verification.corridor.status === 'Verified'
    );
    if (type.verification_status !== 'Verified' || verified.length === 0) {
      return [];
    }
    return [
      {
        id: type.transportation_type_id,
        name: type.type_name,
        iconKey: type.icon_key,
        productionRoutes: routes.length,
        verifiedRoutes: verified.length,
        terminalRecords: terminals.filter(
          (terminal) =>
            !terminal.is_sample_demo &&
            terminal.transportation_type_id === type.transportation_type_id
        ).length,
      },
    ];
  });
}

export function getUnsupportedTransportModes(): MapUnsupportedMode[] {
  const supported = new Set(getSupportedTransportModes().map((mode) => mode.id));
  return transportationTypes
    .filter((type) => !supported.has(type.transportation_type_id))
    .map((type) => ({
      id: type.transportation_type_id,
      name: type.type_name,
      reason:
        type.verification_status === 'Information unavailable'
          ? 'Transportation type is marked information unavailable in the dataset.'
          : 'No production corridor for this mode has a verified corridor dimension.',
    }));
}

export function isSupportedTransportMode(transportationTypeId: string): boolean {
  return getSupportedTransportModes().some(
    (mode) => mode.id === transportationTypeId
  );
}

/**
 * Production terminals of supported modes. Demo records are excluded. Records
 * without coordinates stay at `municipality` precision and are shown at the
 * municipality label point with an explicit disclosure in the UI.
 */
export function getMapTerminals(options?: {
  includePending?: boolean;
  transportationTypeId?: string;
}): MapTerminal[] {
  const includePending = options?.includePending ?? false;
  const typeFilter = options?.transportationTypeId;
  return terminals.flatMap((terminal) => {
    if (terminal.is_sample_demo) return [];
    if (!isSupportedTransportMode(terminal.transportation_type_id)) return [];
    if (typeFilter && terminal.transportation_type_id !== typeFilter) return [];
    if (!includePending && terminal.verification_status !== 'Verified') return [];

    const municipality = getMunicipalityById(terminal.municipality_id);
    if (!municipality) return [];
    const municipalityPoint = getMunicipalityLabelPoint(
      terminal.municipality_id
    );
    if (!municipalityPoint) return [];

    const coordinates = exactPoint(terminal.latitude, terminal.longitude);
    return [
      {
        terminal,
        municipality,
        transportType:
          transportationTypes.find(
            (type) =>
              type.transportation_type_id === terminal.transportation_type_id
          ) ?? null,
        coordinates,
        municipalityPoint,
        displayPoint: coordinates ?? municipalityPoint,
        locationPrecision: coordinates ? 'exact' : 'municipality',
      },
    ];
  });
}

/** Production documented routes of supported modes. */
export function getMapRoutes(transportationTypeId?: string): RouteOption[] {
  const supported = new Set(
    getSupportedTransportModes().map((mode) => mode.id)
  );
  return getDocumentedCorridors().filter((option) => {
    const typeId = option.route.transportation_type_id;
    if (!supported.has(typeId)) return false;
    return !transportationTypeId || typeId === transportationTypeId;
  });
}

function routePoint(
  option: RouteOption,
  endpoint: 'origin' | 'destination'
): { point: MapPoint; precision: MapLocationPrecision } {
  const exact =
    endpoint === 'origin'
      ? exactPoint(option.route.origin_latitude, option.route.origin_longitude)
      : exactPoint(
          option.route.destination_latitude,
          option.route.destination_longitude
        );
  if (exact) return { point: exact, precision: 'exact' };
  const municipality =
    endpoint === 'origin' ? option.origin : option.destination;
  const fallback = getMunicipalityLabelPoint(municipality.municipality_id);
  return {
    point:
      fallback ?? {
        latitude: Number.NaN,
        longitude: Number.NaN,
      },
    precision: 'municipality',
  };
}

function validLineString(
  geometry: RouteGeometry | null
): MapPoint[] | null {
  if (!geometry || geometry.type !== 'LineString') return null;
  if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
    return null;
  }
  const points: MapPoint[] = [];
  for (const coordinate of geometry.coordinates) {
    if (!Array.isArray(coordinate) || coordinate.length < 2) return null;
    const point = {
      latitude: Number(coordinate[1]),
      longitude: Number(coordinate[0]),
    };
    if (!isValidMapPoint(point)) return null;
    points.push(point);
  }
  return points;
}

/**
 * Convert a route option into map visuals. Route geometry is drawn only when
 * the route record contains a valid LineString; endpoints and stops fall back
 * to municipality label points with disclosed precision.
 */
export function getMapRouteVisual(option: RouteOption): MapRouteVisual {
  const origin = routePoint(option, 'origin');
  const destination = routePoint(option, 'destination');
  const geometry = validLineString(option.route.geometry);

  const stops: MapRouteStop[] = option.route.stops.map((stop) => {
    const exact = exactPoint(stop.latitude, stop.longitude);
    const municipality = stop.municipality_id
      ? getMunicipalityById(stop.municipality_id)
      : null;
    const municipalityPoint = stop.municipality_id
      ? getMunicipalityLabelPoint(stop.municipality_id)
      : null;
    return {
      sequence: stop.sequence,
      name: stop.name,
      barangay: stop.barangay,
      kind: stop.kind,
      municipalityId: stop.municipality_id,
      municipalityName: municipality?.municipality_name ?? null,
      coordinates: exact,
      displayPoint: exact ?? municipalityPoint,
      precision: exact ? 'exact' : municipalityPoint ? 'municipality' : 'none',
    };
  });

  return {
    option,
    originPoint: origin.point,
    originPrecision: origin.precision,
    destinationPoint: destination.point,
    destinationPrecision: destination.precision,
    stops,
    geometry,
    geometryStatus: geometry
      ? 'recorded'
      : option.route.geometry
        ? 'invalid'
        : 'not_recorded',
    boardingPoint: option.boardingLocation,
    dropoffPoint: option.dropoffLocation,
    boardingCoordinates: null,
    dropoffCoordinates: null,
  };
}

export function getMapTransferVisual(
  journey: TransferJourney
): MapTransferVisual {
  const legs = [journey.leg1, journey.leg2].map(getMapRouteVisual);
  const originPoint = getMunicipalityLabelPoint(
    journey.leg1.origin.municipality_id
  );
  const transferPoint = getMunicipalityLabelPoint(
    journey.transferMunicipality.municipality_id
  );
  const destinationPoint = getMunicipalityLabelPoint(
    journey.leg2.destination.municipality_id
  );
  const municipalities = [
    originPoint
      ? {
          municipality: journey.leg1.origin,
          point: originPoint,
          role: 'origin' as const,
        }
      : null,
    transferPoint
      ? {
          municipality: journey.transferMunicipality,
          point: transferPoint,
          role: 'transfer' as const,
        }
      : null,
    destinationPoint
      ? {
          municipality: journey.leg2.destination,
          point: destinationPoint,
          role: 'destination' as const,
        }
      : null,
  ].filter(
    (
      entry
    ): entry is {
      municipality: Municipality;
      point: MapPoint;
      role: 'origin' | 'transfer' | 'destination';
    } => entry !== null
  );

  const geometries = legs
    .map((leg) => leg.geometry)
    .filter((points): points is MapPoint[] => points !== null);
  const geometryStatus =
    geometries.length === 0
      ? 'not_recorded'
      : geometries.length === 2
        ? 'recorded'
        : 'partial';

  return {
    journey,
    legs,
    municipalities,
    geometry: geometries.length > 0 ? geometries : null,
    geometryStatus,
  };
}

/**
 * Resolve the route context handed over by the Route Finder. Same-municipality
 * local crossings (Culasi → Mararison) are read from the documented corridor
 * list because the Route Finder validates origin ≠ destination.
 */
export function getMapRouteRequestResult(
  request: MapRouteRequest
): MapRouteRequestResult {
  const origin = getMunicipalityById(request.originId) ?? null;
  const destination = getMunicipalityById(request.destinationId) ?? null;
  const corridors = getMapRoutes();
  const allDirect = corridors.filter(
    (option) => option.fromMunicipalityId === request.originId && option.toMunicipalityId === request.destinationId
  );

  let direct: RouteOption[] = [];
  let transfers: TransferJourney[] = [];
  let notices: string[] = [];

  if (request.originId && request.destinationId && request.originId !== request.destinationId) {
    const outcome = searchRoutes({
      originId: request.originId,
      destinationId: request.destinationId,
      transportationTypeId: 'all',
      filters: {
        includeDirect: true,
        includeTransfers: true,
        verifiedOnly: false,
        hasFareRecord: false,
        hasScheduleRecord: false,
      },
    });
    if (outcome.status === 'ok') {
      direct = outcome.result.direct.filter((option) =>
        isSupportedTransportMode(option.route.transportation_type_id)
      );
      transfers = outcome.result.transfers.filter(
        (journey) =>
          isSupportedTransportMode(journey.leg1.route.transportation_type_id) &&
          isSupportedTransportMode(journey.leg2.route.transportation_type_id)
      );
      notices = outcome.result.notices;
    }
  } else {
    direct = allDirect;
    notices =
      allDirect.length === 0
        ? ['No documented local crossing exists between these locations.']
        : [];
  }

  if (request.transportationTypeId && request.transportationTypeId !== 'all') {
    direct = direct.filter(
      (option) =>
        option.route.transportation_type_id === request.transportationTypeId
    );
    transfers = transfers.filter(
      (journey) =>
        journey.leg1.route.transportation_type_id ===
          request.transportationTypeId &&
        journey.leg2.route.transportation_type_id ===
          request.transportationTypeId
    );
  }

  const selectedJourney =
    (request.transferRouteIds
      ? transfers.find(
          (journey) =>
            journey.leg1.route.route_id === request.transferRouteIds?.[0] &&
            journey.leg2.route.route_id === request.transferRouteIds?.[1]
        )
      : null) ?? null;

  const selectedRoute =
    selectedJourney === null
      ? (direct.find(
          (option) =>
            request.routeId !== undefined &&
            option.route.route_id === request.routeId
        ) ??
        direct[0] ??
        null)
      : null;

  return {
    origin,
    destination,
    direct,
    transfers,
    selectedRoute,
    selectedJourney:
      selectedJourney ?? (selectedRoute === null ? (transfers[0] ?? null) : null),
    notices,
  };
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Search municipalities, terminal records, landmarks and documented routes. */
export function searchMapLocations(
  query: string,
  limit = 24
): MapSearchResult[] {
  const term = normalizeSearch(query);
  if (term.length < 2) return [];
  const results: Array<MapSearchResult & { score: number }> = [];

  for (const marker of getMunicipalityMarkers()) {
    const municipality = marker.municipality;
    const haystack = normalizeSearch(
      [
        municipality.municipality_name,
        municipality.district_zone,
        ...municipality.aliases,
      ].join(' ')
    );
    if (haystack.includes(term)) {
      results.push({
        id: `municipality:${municipality.municipality_id}`,
        kind: 'municipality',
        label: municipality.municipality_name,
        subtitle: `Municipality · ${municipality.district_zone}`,
        point: marker.point,
        municipalityIds: [municipality.municipality_id],
        precision: 'municipality',
        score: haystack.startsWith(term) ? 3 : 2,
      });
    }

    for (const landmark of municipality.nearby_destinations) {
      if (normalizeSearch(landmark).includes(term)) {
        results.push({
          id: `landmark:${municipality.municipality_id}:${landmark}`,
          kind: 'landmark',
          label: landmark,
          subtitle: `Landmark in ${municipality.municipality_name} · no mapped coordinate recorded`,
          point: marker.point,
          municipalityIds: [municipality.municipality_id],
          precision: 'municipality',
          score: 1,
        });
      }
    }
  }

  for (const terminal of getMapTerminals({
    includePending: true,
  })) {
    const haystack = normalizeSearch(
      [
        terminal.terminal.terminal_name,
        terminal.terminal.address_or_location,
        terminal.municipality.municipality_name,
        terminal.transportType?.type_name ?? '',
      ].join(' ')
    );
    if (haystack.includes(term)) {
      results.push({
        id: `terminal:${terminal.terminal.terminal_id}`,
        kind: 'terminal',
        label: terminal.terminal.terminal_name,
        subtitle: `Terminal record · ${terminal.municipality.municipality_name} · ${
          terminal.transportType?.type_name ?? 'type not recorded'
        }`,
        point: terminal.displayPoint,
        municipalityIds: [terminal.municipality.municipality_id],
        precision: terminal.locationPrecision,
        score: 2.5,
      });
    }
  }

  for (const option of getMapRoutes()) {
    const haystack = normalizeSearch(
      [
        option.origin.municipality_name,
        option.destination.municipality_name,
        option.transportType.type_name,
        option.route.route_id,
        option.operator.operator_name,
      ].join(' ')
    );
    if (haystack.includes(term)) {
      results.push({
        id: `route:${option.key}`,
        kind: 'route',
        label: `${option.origin.municipality_name} → ${option.destination.municipality_name}`,
        subtitle: `${option.transportType.type_name} · ${option.directionLabel}`,
        point: null,
        municipalityIds: [
          option.fromMunicipalityId,
          option.toMunicipalityId,
        ],
        routeId: option.route.route_id,
        score: 1.5,
      });
    }
  }

  const seen = new Set<string>();
  return results
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .filter((result) => {
      if (seen.has(result.id)) return false;
      seen.add(result.id);
      return true;
    })
    .slice(0, limit)
    .map(({ score: _score, ...result }) => result);
}

export function getMapSummary() {
  const modes = getSupportedTransportModes();
  const allTerminals = terminals.filter(
    (terminal) =>
      !terminal.is_sample_demo &&
      isSupportedTransportMode(terminal.transportation_type_id)
  );
  return {
    municipalities: MUNICIPALITY_BOUNDARIES.length,
    supportedModes: modes.length,
    supportedModeNames: modes.map((mode) => mode.name),
    productionRoutes: getMapRoutes().length,
    terminalRecords: allTerminals.length,
    verifiedTerminalRecords: allTerminals.filter(
      (terminal) => terminal.verification_status === 'Verified'
    ).length,
    terminalsWithExactCoordinates: allTerminals.filter(
      (terminal) =>
        terminal.latitude !== null && terminal.longitude !== null
    ).length,
    routesWithGeometry: getMapRoutes().filter(
      (option) => validLineString(option.route.geometry) !== null
    ).length,
    landmarks: municipalities.reduce(
      (total, municipality) => total + municipality.nearby_destinations.length,
      0
    ),
    boundaryVertices: MUNICIPALITY_BOUNDARIES.reduce(
      (total, feature) =>
        total +
        (feature.geometry.type === 'Polygon'
          ? feature.geometry.coordinates.flat().length
          : (feature.geometry.coordinates as LngLat[][][])
              .flat(2)
              .length),
      0
    ),
  };
}

function collectRings(feature: MunicipalityBoundaryFeature): LngLat[][] {
  if (feature.geometry.type === 'Polygon') {
    return feature.geometry.coordinates as LngLat[][];
  }
  return (feature.geometry.coordinates as LngLat[][][]).flat();
}

/** Validate the generated boundary file against the municipality dataset. */
export function validateMapGeoData(
  data: MapGeoDataset = dataset
): GeoValidationReport {
  const issues: GeoValidationIssue[] = [];
  const expectedIds = new Set(
    municipalities.map((municipality) => municipality.municipality_id)
  );
  const ids = new Set<string>();
  const relationIds = new Set<number>();
  let boundaryVertexCount = 0;

  const metadata = data.metadata;
  if (!metadata) {
    issues.push({ path: 'metadata', message: 'Missing geo metadata.' });
  } else {
    for (const key of [
      'source',
      'source_url',
      'license',
      'license_url',
      'attribution',
      'fetched_on',
    ] as const) {
      if (!metadata[key]) {
        issues.push({
          path: `metadata.${key}`,
          message: 'Required attribution/provenance field is missing.',
        });
      }
    }
    if (!/openstreetmap/i.test(metadata.source ?? '')) {
      issues.push({
        path: 'metadata.source',
        message: 'Source is not identified as OpenStreetMap.',
      });
    }
    if (!/ODbL/i.test(metadata.license ?? '')) {
      issues.push({
        path: 'metadata.license',
        message: 'OpenStreetMap data must be attributed under ODbL.',
      });
    }
  }

  for (const feature of data.features ?? []) {
    const props = feature.properties;
    const path = props?.municipality_id ?? 'feature';
    if (!props || !feature.geometry) {
      issues.push({ path, message: 'Feature is missing properties/geometry.' });
      continue;
    }
    if (ids.has(props.municipality_id)) {
      issues.push({ path, message: 'Duplicate municipality feature.' });
    }
    ids.add(props.municipality_id);
    if (!expectedIds.has(props.municipality_id)) {
      issues.push({
        path,
        message: `Unknown municipality id ${props.municipality_id}.`,
      });
    }
    const municipality = municipalities.find(
      (entry) => entry.municipality_id === props.municipality_id
    );
    if (municipality && municipality.municipality_name !== props.municipality_name) {
      issues.push({
        path,
        message: `Name mismatch: dataset has ${municipality.municipality_name}, geo has ${props.municipality_name}.`,
      });
    }
    if (relationIds.has(props.osm_relation_id)) {
      issues.push({ path, message: 'Duplicate OSM relation id.' });
    }
    relationIds.add(props.osm_relation_id);
    if (!Number.isInteger(props.osm_relation_id) || props.osm_relation_id <= 0) {
      issues.push({ path, message: 'Invalid OSM relation id.' });
    }
    if (!/^https:\/\/www\.openstreetmap\.org\/relation\/\d+$/.test(props.osm_url)) {
      issues.push({ path, message: 'Invalid OSM relation URL.' });
    }

    const label = props.label_point;
    if (!Array.isArray(label) || label.length !== 2) {
      issues.push({ path, message: 'Invalid label point.' });
    } else {
      const point = pointFromLngLat(label as LngLat);
      if (!isValidMapPoint(point)) {
        issues.push({ path, message: 'Label point outside Antique bounds.' });
      }
    }

    const rings = collectRings(feature);
    if (rings.length === 0) {
      issues.push({ path, message: 'Geometry has no rings.' });
    }
    for (const ring of rings) {
      boundaryVertexCount += ring.length;
      if (!Array.isArray(ring) || ring.length < 4) {
        issues.push({ path, message: 'Boundary ring has fewer than 4 points.' });
        continue;
      }
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (!Array.isArray(first) || !Array.isArray(last)) {
        issues.push({ path, message: 'Boundary ring has malformed points.' });
        continue;
      }
      if (first[0] !== last[0] || first[1] !== last[1]) {
        issues.push({ path, message: 'Boundary ring is not closed.' });
      }
      for (const coordinate of ring) {
        if (
          !Array.isArray(coordinate) ||
          coordinate.length !== 2 ||
          !Number.isFinite(coordinate[0]) ||
          !Number.isFinite(coordinate[1])
        ) {
          issues.push({ path, message: 'Boundary has a malformed coordinate.' });
          break;
        }
        if (
          !isValidMapPoint({
            longitude: coordinate[0],
            latitude: coordinate[1],
          })
        ) {
          issues.push({
            path,
            message: `Boundary coordinate outside Antique bounds (${coordinate[0]}, ${coordinate[1]}).`,
          });
          break;
        }
      }
    }
  }

  for (const id of expectedIds) {
    if (!ids.has(id)) {
      issues.push({ path: id, message: 'Municipality is missing a boundary.' });
    }
  }

  const bbox = data.bbox;
  if (
    !Array.isArray(bbox) ||
    bbox.length !== 4 ||
    bbox.some((value) => !Number.isFinite(value))
  ) {
    issues.push({ path: 'bbox', message: 'Invalid dataset bbox.' });
  }

  return {
    ok: issues.length === 0,
    featureCount: data.features?.length ?? 0,
    boundaryVertexCount,
    issues,
  };
}
