import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_COORDINATE_BOUNDS,
  MUNICIPALITY_BOUNDARIES,
  getMapRouteRequestResult,
  getMapRouteVisual,
  getMapRoutes,
  getMapSummary,
  getMapTerminals,
  getMapTransferVisual,
  getMunicipalityBoundary,
  getMunicipalityLabelPoint,
  getMunicipalityMarkers,
  getSupportedTransportModes,
  getUnsupportedTransportModes,
  isValidMapPoint,
  mapBounds,
  mapGeoMetadata,
  searchMapLocations,
  validateMapGeoData,
  type MapGeoDataset,
  type MapPoint,
} from '../services/mapService';
import { municipalities } from '../services/databaseService';
import type { RouteGeometry } from '../types/database';
import type { RouteOption } from '../services/routeFinderService';

const EXPECTED_MUNICIPALITY_IDS = Array.from(
  { length: 18 },
  (_, index) => `MUN-${String(index + 1).padStart(2, '0')}`
);

function samePoint(a: MapPoint | null, b: MapPoint | null): boolean {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.latitude - b.latitude) < 1e-9 &&
    Math.abs(a.longitude - b.longitude) < 1e-9
  );
}

function snapshot(): MapGeoDataset {
  return {
    type: 'FeatureCollection',
    metadata: mapGeoMetadata,
    bbox: [mapBounds.west, mapBounds.south, mapBounds.east, mapBounds.north],
    features: structuredClone(MUNICIPALITY_BOUNDARIES),
  };
}

function routeOption(routeId: string): RouteOption {
  const option = getMapRoutes().find(
    (entry) => entry.route.route_id === routeId
  );
  assert.ok(option, `expected a documented route ${routeId}`);
  return option;
}

function withGeometry(
  option: RouteOption,
  geometry: RouteGeometry | null
): RouteOption {
  return { ...option, route: { ...option.route, geometry } };
}

describe('Phase 5 — municipality boundary snapshot', () => {
  test('contains exactly the 18 Antique municipalities', () => {
    assert.equal(MUNICIPALITY_BOUNDARIES.length, 18);
    const ids = MUNICIPALITY_BOUNDARIES.map(
      (feature) => feature.properties.municipality_id
    ).sort();
    assert.deepEqual(ids, EXPECTED_MUNICIPALITY_IDS);
    assert.equal(new Set(ids).size, ids.length, 'duplicate municipality');
  });

  test('every boundary keeps OSM provenance and a valid relation id', () => {
    const relationIds = new Set<number>();
    for (const feature of MUNICIPALITY_BOUNDARIES) {
      const props = feature.properties;
      assert.equal(
        typeof props.osm_relation_id,
        'number',
        `${props.municipality_id} relation id`
      );
      assert.ok(props.osm_relation_id > 0);
      assert.equal(
        props.osm_url,
        `https://www.openstreetmap.org/relation/${props.osm_relation_id}`
      );
      assert.equal(relationIds.has(props.osm_relation_id), false);
      relationIds.add(props.osm_relation_id);
      assert.match(props.label_point_source, /OSM|OpenStreetMap/);
    }
  });

  test('boundary rings are closed and inside the Antique guard bounds', () => {
    for (const feature of MUNICIPALITY_BOUNDARIES) {
      const rings =
        feature.geometry.type === 'Polygon'
          ? (feature.geometry.coordinates as Array<Array<[number, number]>>)
          : (feature.geometry.coordinates as Array<
              Array<Array<[number, number]>>
            >).flat();
      assert.ok(rings.length > 0, `${feature.properties.municipality_id} rings`);
      for (const ring of rings) {
        assert.ok(ring.length >= 4);
        assert.deepEqual(
          ring[0],
          ring[ring.length - 1],
          `${feature.properties.municipality_id} ring must be closed`
        );
        for (const [longitude, latitude] of ring) {
          assert.ok(
            isValidMapPoint({ latitude, longitude }),
            `coordinate ${longitude},${latitude} outside Antique bounds`
          );
        }
      }
    }
  });

  test('metadata carries the ODbL attribution required for OSM data', () => {
    assert.match(mapGeoMetadata.source, /OpenStreetMap/i);
    assert.match(mapGeoMetadata.license, /ODbL/i);
    assert.match(mapGeoMetadata.attribution, /OpenStreetMap contributors/);
    assert.match(mapGeoMetadata.license_url, /opendatacommons\.org/);
    assert.ok(mapGeoMetadata.fetched_on.length >= 10);
    assert.match(mapGeoMetadata.label_point_note, /not official poblacion/i);
  });
  test('the dataset validates and rejects corrupted copies', () => {
    const real = validateMapGeoData();
    assert.equal(real.ok, true, JSON.stringify(real.issues));
    assert.equal(real.featureCount, 18);
    assert.ok(real.boundaryVertexCount > 100);

    const missing = snapshot();
    missing.features = missing.features.filter(
      (feature) => feature.properties.municipality_id !== 'MUN-07'
    );
    const missingReport = validateMapGeoData(missing);
    assert.equal(missingReport.ok, false);
    assert.ok(
      missingReport.issues.some((issue) => issue.path === 'MUN-07'),
      'a municipality without a boundary must be reported'
    );

    const unclosed = snapshot();
    const ring = unclosed.features[0].geometry
      .coordinates as Array<Array<[number, number]>>;
    ring[0] = ring[0].slice(0, -1);
    const unclosedReport = validateMapGeoData(unclosed);
    assert.equal(unclosedReport.ok, false);
    assert.ok(
      unclosedReport.issues.some((issue) => /not closed/.test(issue.message))
    );

    const outside = snapshot();
    outside.features[0].properties.label_point = [10, 10];
    const outsideReport = validateMapGeoData(outside);
    assert.equal(outsideReport.ok, false);
    assert.ok(
      outsideReport.issues.some((issue) => /outside Antique bounds/.test(issue.message))
    );

    const duplicate = snapshot();
    duplicate.features[1].properties.osm_relation_id =
      duplicate.features[0].properties.osm_relation_id;
    const duplicateReport = validateMapGeoData(duplicate);
    assert.equal(duplicateReport.ok, false);
    assert.ok(
      duplicateReport.issues.some((issue) =>
        /Duplicate OSM relation id/.test(issue.message)
      )
    );

    const unlicensed = snapshot();
    unlicensed.metadata = {
      ...unlicensed.metadata,
      license: 'All rights reserved',
    };
    const unlicensedReport = validateMapGeoData(unlicensed);
    assert.equal(unlicensedReport.ok, false);
    assert.ok(
      unlicensedReport.issues.some((issue) =>
        /ODbL/.test(issue.message)
      )
    );
  });

  test('the transportation dataset keeps municipality coordinates null', () => {
    for (const municipality of municipalities) {
      assert.equal(
        municipality.latitude,
        null,
        `${municipality.municipality_name} latitude must stay null`
      );
      assert.equal(
        municipality.longitude,
        null,
        `${municipality.municipality_name} longitude must stay null`
      );
    }
  });

  test('every municipality marker uses its OSM label point', () => {
    const markers = getMunicipalityMarkers();
    assert.equal(markers.length, 18);
    for (const marker of markers) {
      const [longitude, latitude] = marker.boundary.properties.label_point;
      assert.ok(samePoint(marker.point, { latitude, longitude }));
      assert.ok(isValidMapPoint(marker.point));
      assert.equal(marker.boundary.properties.municipality_id, marker.municipality.municipality_id);
    }
  });

  test('map bounds derive from the dataset bbox', () => {
    assert.ok(mapBounds.south < mapBounds.north);
    assert.ok(mapBounds.west < mapBounds.east);
    assert.ok(isValidMapPoint({ latitude: mapBounds.south, longitude: mapBounds.west }));
    assert.ok(
      MAP_COORDINATE_BOUNDS.south <= mapBounds.south &&
        MAP_COORDINATE_BOUNDS.north >= mapBounds.north,
      'the record guard must be wider than the boundary bbox'
    );
  });
});

describe('Phase 5 — supported map modes', () => {
  test('only modes with verified corridor records are supported', () => {
    const modes = getSupportedTransportModes();
    assert.deepEqual(
      modes.map((mode) => mode.id),
      ['TYPE-JEEPNEY', 'TYPE-BUS', 'TYPE-FERRY']
    );
    for (const mode of modes) {
      assert.ok(mode.verifiedRoutes >= 1, `${mode.name} has no verified corridor`);
      assert.ok(mode.productionRoutes >= mode.verifiedRoutes);
    }
  });

  test('taxis stay excluded because availability is unavailable', () => {
    const unsupported = getUnsupportedTransportModes();
    const taxi = unsupported.find((mode) => mode.id === 'TYPE-TAXI');
    assert.ok(taxi);
    assert.match(taxi.reason, /information unavailable/i);
  });

  test('van and tricycle modes are excluded for lack of a verified corridor', () => {
    const unsupported = getUnsupportedTransportModes();
    for (const id of ['TYPE-VAN', 'TYPE-TRICYCLE']) {
      const mode = unsupported.find((entry) => entry.id === id);
      assert.ok(mode, `${id} should not be a supported map mode`);
      assert.match(mode.reason, /verified corridor/i);
    }
  });

  test('every drawn route belongs to a supported mode and no demo record', () => {
    const supported = new Set(
      getSupportedTransportModes().map((mode) => mode.id)
    );
    const routes = getMapRoutes();
    assert.ok(routes.length > 0);
    for (const option of routes) {
      assert.ok(supported.has(option.route.transportation_type_id));
      assert.equal(option.route.is_sample_demo, undefined);
      assert.notEqual(option.route.route_id, 'RTE-DEMO-01');
    }
  });
});

describe('Phase 5 — terminal and stop honesty', () => {
  test('only verified terminals of supported modes are shown by default', () => {
    const terminals = getMapTerminals();
    assert.deepEqual(
      terminals.map((entry) => entry.terminal.terminal_id).sort(),
      ['TRM-CUL-LIPATA', 'TRM-CUL-PORT', 'TRM-SJB-MAIN']
    );
    for (const entry of terminals) {
      assert.equal(entry.terminal.verification_status, 'Verified');
      assert.equal(entry.terminal.is_sample_demo, undefined);
    }
  });

  test('terminals without coordinates never claim an exact position', () => {
    for (const entry of getMapTerminals({ includePending: true })) {
      assert.equal(entry.terminal.latitude, null);
      assert.equal(entry.terminal.longitude, null);
      assert.equal(entry.locationPrecision, 'municipality');
      assert.equal(entry.coordinates, null);
      assert.ok(
        samePoint(
          entry.displayPoint,
          getMunicipalityLabelPoint(entry.municipality.municipality_id)
        ),
        'a terminal without coordinates must sit on the municipality label point'
      );
    }
  });

  test('the pending toggle adds pending records but still hides demo/unsupported', () => {
    const pending = getMapTerminals({ includePending: true });
    const ids = pending.map((entry) => entry.terminal.terminal_id).sort();
    assert.deepEqual(ids, [
      'TRM-CUL-LIPATA',
      'TRM-CUL-PORT',
      'TRM-PAN-HUB',
      'TRM-SIB-MKT',
      'TRM-SJB-JEEP',
      'TRM-SJB-MAIN',
    ]);
    assert.equal(ids.includes('TRM-DEMO-01'), false);
    assert.equal(ids.includes('TRM-TIB-STOP'), false);
  });

  test('a mode filter narrows terminals without inventing new ones', () => {
    const ferries = getMapTerminals({ transportationTypeId: 'TYPE-FERRY' });
    assert.deepEqual(
      ferries.map((entry) => entry.terminal.terminal_id).sort(),
      ['TRM-CUL-LIPATA', 'TRM-CUL-PORT']
    );
    assert.deepEqual(getMapTerminals({ transportationTypeId: 'TYPE-VAN' }), []);
  });

  test('route stops without coordinates fall back to municipality points', () => {
    const visual = getMapRouteVisual(routeOption('RTE-CUL-MAL-FERRY'));
    assert.equal(visual.stops.length, 2);
    for (const stop of visual.stops) {
      assert.equal(stop.coordinates, null);
      assert.ok(stop.displayPoint);
      assert.equal(stop.precision, 'municipality');
      assert.ok(isValidMapPoint(stop.displayPoint));
    }
  });

  test('boarding and drop-off text never becomes an unseen coordinate', () => {
    for (const option of getMapRoutes()) {
      const visual = getMapRouteVisual(option);
      assert.equal(visual.boardingCoordinates, null);
      assert.equal(visual.dropoffCoordinates, null);
      assert.equal(visual.boardingPoint, option.boardingLocation);
      assert.equal(visual.dropoffPoint, option.dropoffLocation);
    }
  });
});

describe('Phase 5 — route geometry honesty', () => {
  test('no recorded geometry means no line and no invented shortcut', () => {
    for (const option of getMapRoutes()) {
      const visual = getMapRouteVisual(option);
      if (option.route.geometry === null) {
        assert.equal(visual.geometry, null, option.route.route_id);
        assert.equal(visual.geometryStatus, 'not_recorded');
      }
    }
    const summary = getMapSummary();
    assert.equal(summary.routesWithGeometry, 0);
    assert.equal(summary.terminalsWithExactCoordinates, 0);
  });

  test('a recorded LineString inside Antique is drawn', () => {
    const geometry: RouteGeometry = {
      type: 'LineString',
      coordinates: [
        [122.0, 10.75],
        [122.05, 10.8],
        [122.1, 10.85],
      ],
    };
    const visual = getMapRouteVisual(
      withGeometry(routeOption('RTE-SJB-CUL-BUS'), geometry)
    );
    assert.equal(visual.geometryStatus, 'recorded');
    assert.equal(visual.geometry?.length, 3);
    assert.deepEqual(visual.geometry?.[0], { latitude: 10.75, longitude: 122.0 });
  });

  test('out-of-province geometry is rejected, never partially drawn', () => {
    const geometry = {
      type: 'LineString',
      coordinates: [
        [122.0, 10.75],
        [150.0, 45.0],
      ],
    } as unknown as RouteGeometry;
    const visual = getMapRouteVisual(
      withGeometry(routeOption('RTE-SJB-CUL-BUS'), geometry)
    );
    assert.equal(visual.geometry, null);
    assert.equal(visual.geometryStatus, 'invalid');
  });

  test('malformed geometry is rejected instead of being repaired', () => {
    for (const geometry of [
      { type: 'LineString', coordinates: [[122.0, 10.75]] },
      { type: 'Point', coordinates: [122.0, 10.75] },
      { type: 'LineString', coordinates: [] },
    ] as unknown as RouteGeometry[]) {
      const visual = getMapRouteVisual(
        withGeometry(routeOption('RTE-SJB-CUL-BUS'), geometry)
      );
      assert.equal(visual.geometry, null);
      assert.equal(visual.geometryStatus, 'invalid');
    }
  });

  test('endpoints fall back to municipality label points with disclosure', () => {
    const option = routeOption('RTE-SJB-CUL-BUS');
    const visual = getMapRouteVisual(option);
    assert.equal(visual.originPrecision, 'municipality');
    assert.equal(visual.destinationPrecision, 'municipality');
    assert.ok(
      samePoint(
        visual.originPoint,
        getMunicipalityLabelPoint(option.origin.municipality_id)
      )
    );
    assert.ok(
      samePoint(
        visual.destinationPoint,
        getMunicipalityLabelPoint(option.destination.municipality_id)
      )
    );
  });

  test('transfer visuals report missing leg geometry honestly', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-12',
      destinationId: 'MUN-18',
      transferRouteIds: ['RTE-SJB-BUG-BUS', 'RTE-BUG-VAL-JEEP'],
    });
    assert.ok(result.selectedJourney);
    const visual = getMapTransferVisual(result.selectedJourney);
    assert.equal(visual.geometryStatus, 'not_recorded');
    assert.equal(visual.geometry, null);
    assert.deepEqual(
      visual.municipalities.map((entry) => entry.role),
      ['origin', 'transfer', 'destination']
    );
  });
});

describe('Phase 5 — municipality boundaries resolve per record', () => {
  test('every municipality has a boundary and a label point', () => {
    for (const municipality of municipalities) {
      const boundary = getMunicipalityBoundary(municipality.municipality_id);
      assert.ok(boundary, municipality.municipality_id);
      assert.equal(
        boundary.properties.municipality_name,
        municipality.municipality_name
      );
      assert.ok(getMunicipalityLabelPoint(municipality.municipality_id));
    }
    assert.equal(getMunicipalityBoundary('MUN-99'), null);
  });
});

describe('Phase 5 — search', () => {
  test('municipality search returns the municipality label point', () => {
    const [first] = searchMapLocations('Culasi');
    assert.ok(first);
    const municipality = municipalities.find(
      (entry) => entry.municipality_name === 'Culasi'
    );
    assert.ok(municipality);
    const culasi = searchMapLocations('Culasi').find(
      (result) =>
        result.kind === 'municipality' &&
        result.municipalityIds[0] === municipality.municipality_id
    );
    assert.ok(culasi);
    assert.equal(culasi.precision, 'municipality');
    assert.ok(samePoint(culasi.point, getMunicipalityLabelPoint('MUN-06')));
  });

  test('terminal search resolves the record and discloses precision', () => {
    const lipata = searchMapLocations('Lipata').find(
      (result) => result.id === 'terminal:TRM-CUL-LIPATA'
    );
    assert.ok(lipata);
    assert.equal(lipata.kind, 'terminal');
    assert.equal(lipata.precision, 'municipality');
    assert.ok(samePoint(lipata.point, getMunicipalityLabelPoint('MUN-06')));
  });

  test('landmark search never places a landmark coordinate', () => {
    const landmark = searchMapLocations('Malalison').find(
      (result) => result.kind === 'landmark'
    );
    assert.ok(landmark);
    assert.match(landmark.subtitle, /no mapped coordinate recorded/i);
    assert.equal(landmark.precision, 'municipality');
    assert.ok(
      samePoint(
        landmark.point,
        getMunicipalityLabelPoint(landmark.municipalityIds[0])
      )
    );
  });

  test('route search returns recorded routes only', () => {
    const routes = searchMapLocations('Sibalom').filter(
      (result) => result.kind === 'route'
    );
    assert.ok(routes.length > 0);
    const documented = new Set(getMapRoutes().map((option) => option.route.route_id));
    for (const result of routes) {
      assert.ok(result.routeId);
      assert.ok(documented.has(result.routeId));
    }
    assert.equal(
      searchMapLocations('demo').some((result) => result.routeId === 'RTE-DEMO-01'),
      false
    );
  });

  test('short or unknown queries return nothing instead of guesses', () => {
    assert.deepEqual(searchMapLocations('a'), []);
    assert.deepEqual(searchMapLocations('  '), []);
    assert.deepEqual(searchMapLocations('zzzzzz'), []);
  });
});

describe('Phase 5 — Route Finder hand-off', () => {
  test('a direct request selects the matching documented route', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-12',
      destinationId: 'MUN-06',
      routeId: 'RTE-SJB-CUL-BUS',
    });
    assert.equal(result.origin?.municipality_name, 'San Jose de Buenavista');
    assert.equal(result.destination?.municipality_name, 'Culasi');
    assert.equal(result.selectedRoute?.route.route_id, 'RTE-SJB-CUL-BUS');
    assert.equal(result.selectedJourney, null);
  });

  test('a transfer request selects exactly the two recorded legs', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-12',
      destinationId: 'MUN-18',
      transferRouteIds: ['RTE-SJB-BUG-BUS', 'RTE-BUG-VAL-JEEP'],
    });
    assert.ok(result.selectedJourney);
    assert.equal(result.selectedJourney.leg1.route.route_id, 'RTE-SJB-BUG-BUS');
    assert.equal(result.selectedJourney.leg2.route.route_id, 'RTE-BUG-VAL-JEEP');
    assert.equal(result.selectedJourney.transferMunicipality.municipality_name, 'Bugasong');
  });

  test('the local island crossing is reachable from the corridor list', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-06',
      destinationId: 'MUN-06',
    });
    const local = result.direct.find(
      (option) => option.route.route_id === 'RTE-CUL-MAL-FERRY'
    );
    assert.ok(local);
  });

  test('an unknown hand-off invents nothing', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-12',
      destinationId: 'MUN-99',
    });
    assert.equal(result.origin?.municipality_id, 'MUN-12');
    assert.equal(result.destination, null);
    assert.deepEqual(result.direct, []);
    assert.deepEqual(result.transfers, []);
  });

  test('the route filter on a hand-off is applied, not ignored', () => {
    const result = getMapRouteRequestResult({
      originId: 'MUN-12',
      destinationId: 'MUN-18',
      transportationTypeId: 'TYPE-BUS',
    });
    for (const option of result.direct) {
      assert.equal(option.route.transportation_type_id, 'TYPE-BUS');
    }
    for (const journey of result.transfers) {
      assert.equal(journey.leg1.route.transportation_type_id, 'TYPE-BUS');
      assert.equal(journey.leg2.route.transportation_type_id, 'TYPE-BUS');
    }
  });
});
