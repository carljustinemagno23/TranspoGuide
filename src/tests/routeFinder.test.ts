import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_FILTERS,
  countDocumentedJourneys,
  getDocumentedCorridors,
  getTransportationTypeOptions,
  normalizeQuery,
  queriesEqual,
  searchRoutes,
  validateRouteQuery,
  type RouteSearchQuery,
} from '../services/routeFinderService';
import { municipalities } from '../services/databaseService';

const baseQuery = (
  overrides: Partial<RouteSearchQuery> = {}
): RouteSearchQuery => ({
  originId: 'MUN-12',
  destinationId: 'MUN-06',
  transportationTypeId: 'all',
  filters: { ...DEFAULT_FILTERS },
  ...overrides,
});

const search = (overrides: Partial<RouteSearchQuery> = {}) =>
  searchRoutes(baseQuery(overrides));

function expectOk(outcome: ReturnType<typeof searchRoutes>) {
  assert.equal(outcome.status, 'ok');
  if (outcome.status !== 'ok') throw new Error('unreachable');
  return outcome.result;
}

describe('1. search validation', () => {
  test('requires both municipalities', () => {
    const empty = validateRouteQuery(baseQuery({ originId: '', destinationId: '' }));
    assert.equal(empty.ok, false);
    if (empty.ok) return;
    assert.deepEqual(
      empty.errors.map((error) => error.code).sort(),
      ['destination_required', 'origin_required']
    );
  });

  test('rejects the same origin and destination', () => {
    const outcome = search({ destinationId: 'MUN-12' });
    assert.equal(outcome.status, 'invalid');
    if (outcome.status !== 'invalid') return;
    assert.ok(
      outcome.errors.some((error) => error.code === 'same_municipality'),
      'expected a same_municipality error'
    );
  });

  test('rejects identifiers outside the 18 municipalities', () => {
    const outcome = search({ originId: 'MUN-99', destinationId: 'MUN-100' });
    assert.equal(outcome.status, 'invalid');
    if (outcome.status !== 'invalid') return;
    const codes = outcome.errors.map((error) => error.code);
    assert.ok(codes.includes('unknown_origin'));
    assert.ok(codes.includes('unknown_destination'));
  });

  test('rejects an unknown transportation type', () => {
    const outcome = search({ transportationTypeId: 'TYPE-HOVERCRAFT' });
    assert.equal(outcome.status, 'invalid');
    if (outcome.status !== 'invalid') return;
    assert.ok(
      outcome.errors.some((error) => error.code === 'unknown_transport_type')
    );
  });

  test('requires at least one result mode', () => {
    const outcome = search({
      filters: { ...DEFAULT_FILTERS, includeDirect: false, includeTransfers: false },
    });
    assert.equal(outcome.status, 'invalid');
    if (outcome.status !== 'invalid') return;
    assert.ok(outcome.errors.some((error) => error.code === 'no_result_modes'));
  });

  test('accepts a valid query', () => {
    assert.equal(validateRouteQuery(baseQuery()).ok, true);
  });
});

describe('2. direct route matching', () => {
  test('finds both recorded direct options between San Jose and Culasi', () => {
    const result = expectOk(search());
    assert.deepEqual(
      result.direct.map((option) => option.route.route_id).sort(),
      ['RTE-SJB-CUL-BUS', 'RTE-SJB-CUL-VAN']
    );
    assert.equal(result.meta.documentedDirect, 2);
    assert.equal(result.transfers.length, 0);
  });

  test('direct options carry the requested endpoints', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      assert.equal(option.fromMunicipalityId, 'MUN-12');
      assert.equal(option.toMunicipalityId, 'MUN-06');
      assert.equal(option.origin.municipality_name, 'San Jose de Buenavista');
      assert.equal(option.destination.municipality_name, 'Culasi');
    }
  });

  test('never invents the return trip for a one-way record', () => {
    const result = expectOk(
      search({ originId: 'MUN-06', destinationId: 'MUN-12' })
    );
    assert.equal(result.direct.length, 0);
    assert.equal(result.transfers.length, 0);
    assert.equal(result.meta.reverseRecordsExist, true);
    assert.ok(
      result.notices.some((notice) => notice.includes('opposite direction'))
    );
  });

  test('does not treat the intra-municipality ferry as an inter-town route', () => {
    const result = expectOk(search());
    const ids = [
      ...result.direct.map((option) => option.route.route_id),
      ...result.transfers.flatMap((journey) => [
        journey.leg1.route.route_id,
        journey.leg2.route.route_id,
      ]),
    ];
    assert.ok(!ids.includes('RTE-CUL-MAL-FERRY'));
  });

  test('excludes the demo route from production results', () => {
    const result = expectOk(
      search({ destinationId: 'MUN-16' }) // San Jose -> Tibiao
    );
    assert.equal(result.direct.length, 1);
    assert.equal(result.direct[0].route.route_id, 'RTE-SJB-TIB-BUS');
    assert.ok(!result.direct.some((option) => option.route.is_sample_demo));
  });
});

describe('3. transportation type filter', () => {
  test('filters direct options by type', () => {
    const result = expectOk(search({ transportationTypeId: 'TYPE-BUS' }));
    assert.equal(result.direct.length, 1);
    assert.equal(result.direct[0].transportType.type_name, 'Public Buses');
    assert.equal(result.meta.hiddenByFilters, 1);
  });

  test('returns no direct ferry from San Jose to Culasi', () => {
    const result = expectOk(search({ transportationTypeId: 'TYPE-FERRY' }));
    assert.equal(result.direct.length, 0);
    assert.equal(result.meta.documentedDirect, 2);
    assert.equal(result.meta.hiddenByFilters, 2);
  });

  test('reports per-type production counts, including zero-route types', () => {
    const counts = new Map(
      getTransportationTypeOptions().map((type) => [type.id, type.routeCount])
    );
    assert.equal(counts.get('TYPE-BUS'), 10);
    assert.equal(counts.get('TYPE-JEEPNEY'), 6);
    assert.equal(counts.get('TYPE-VAN'), 2);
    assert.equal(counts.get('TYPE-FERRY'), 2);
    assert.equal(counts.get('TYPE-TRICYCLE'), 1);
    assert.equal(counts.get('TYPE-TAXI'), 0);
  });
});

describe('4. result filters', () => {
  test('verified corridors only removes pending corridors', () => {
    const result = expectOk(
      search({ filters: { ...DEFAULT_FILTERS, verifiedOnly: true } })
    );
    assert.deepEqual(
      result.direct.map((option) => option.route.route_id),
      ['RTE-SJB-CUL-BUS']
    );
    assert.equal(result.meta.hiddenByFilters, 1);
  });

  test('fare filter keeps only routes with a fare record', () => {
    const result = expectOk(
      search({ filters: { ...DEFAULT_FILTERS, hasFareRecord: true } })
    );
    assert.deepEqual(
      result.direct.map((option) => option.route.route_id),
      ['RTE-SJB-CUL-BUS']
    );
    assert.equal(result.direct[0].fare.status, 'pending');
    assert.equal(result.direct[0].fare.verified, false);
  });

  test('schedule filter excludes records whose times are explicitly unavailable', () => {
    const result = expectOk(
      search({ filters: { ...DEFAULT_FILTERS, hasScheduleRecord: true } })
    );
    assert.deepEqual(
      result.direct.map((option) => option.route.route_id),
      ['RTE-SJB-CUL-BUS']
    );
  });

  test('can hide direct routes while keeping transfers', () => {
    const withDirect = expectOk(search({ destinationId: 'MUN-09' }));
    const withoutDirect = expectOk(
      search({
        destinationId: 'MUN-09',
        filters: { ...DEFAULT_FILTERS, includeDirect: false },
      })
    );
    assert.equal(withDirect.direct.length, 1);
    assert.equal(withDirect.transfers.length, 1);
    assert.equal(withoutDirect.direct.length, 0);
    assert.equal(withoutDirect.transfers.length, 1);
  });

  test('reports how many options the filters hid', () => {
    const result = expectOk(
      search({
        transportationTypeId: 'TYPE-BUS',
        filters: { ...DEFAULT_FILTERS, verifiedOnly: true },
      })
    );
    assert.equal(result.direct.length, 1);
    assert.equal(result.meta.hiddenByFilters, 1);
  });
});

describe('5. alternative and transfer journeys', () => {
  test('builds two valid journeys from San Jose to San Remigio via Sibalom', () => {
    const result = expectOk(search({ destinationId: 'MUN-13' }));
    assert.equal(result.direct.length, 0);
    assert.equal(result.transfers.length, 2);

    for (const journey of result.transfers) {
      assert.equal(journey.leg1.fromMunicipalityId, 'MUN-12');
      assert.equal(journey.leg1.toMunicipalityId, journey.leg2.fromMunicipalityId);
      assert.equal(journey.leg2.toMunicipalityId, 'MUN-13');
      assert.equal(journey.transferMunicipality.municipality_id, 'MUN-15');
      assert.notEqual(journey.leg1.route.route_id, journey.leg2.route.route_id);
    }
    assert.deepEqual(
      result.transfers.map((journey) => journey.leg1.route.route_id).sort(),
      ['RTE-SJB-SIB-JEEP', 'RTE-SJB-SIB-TRIKE']
    );
  });

  test('connects to Caluya using the recorded ferry as the second leg', () => {
    const result = expectOk(search({ destinationId: 'MUN-05' }));
    assert.equal(result.transfers.length, 2);
    for (const journey of result.transfers) {
      assert.equal(journey.transferMunicipality.municipality_id, 'MUN-06');
      assert.equal(journey.leg2.route.route_id, 'RTE-CUL-CAL-FERRY');
      assert.equal(journey.leg2.transportType.icon_key, 'ferry');
    }
  });

  test('finds the Bugasong connection to Valderrama', () => {
    const result = expectOk(search({ destinationId: 'MUN-18' }));
    assert.equal(result.transfers.length, 1);
    assert.equal(result.transfers[0].leg1.route.route_id, 'RTE-SJB-BUG-BUS');
    assert.equal(result.transfers[0].leg2.route.route_id, 'RTE-BUG-VAL-JEEP');
  });

  test('offers a connecting alternative when a direct route also exists', () => {
    const result = expectOk(search({ destinationId: 'MUN-09' }));
    assert.deepEqual(
      result.direct.map((option) => option.route.route_id),
      ['RTE-SJB-LIB-BUS']
    );
    assert.equal(result.transfers.length, 1);
    assert.equal(result.transfers[0].leg2.route.route_id, 'RTE-PAN-LIB-VAN');
  });

  test('never creates a transfer through the origin or destination', () => {
    for (const destination of ['MUN-13', 'MUN-05', 'MUN-18', 'MUN-09']) {
      const result = expectOk(search({ destinationId: destination }));
      for (const journey of result.transfers) {
        assert.notEqual(journey.transferMunicipality.municipality_id, 'MUN-12');
        assert.notEqual(journey.transferMunicipality.municipality_id, destination);
      }
    }
  });

  test('does not build transfers against recorded one-way directions', () => {
    const result = expectOk(
      search({ originId: 'MUN-06', destinationId: 'MUN-12' })
    );
    assert.equal(result.transfers.length, 0);
  });

  test('adds no estimated total fare or travel time when legs lack verified data', () => {
    const result = expectOk(search({ destinationId: 'MUN-13' }));
    for (const journey of result.transfers) {
      assert.equal(journey.totalVerifiedFare, null);
      assert.match(journey.totalFareNote, /unavailable/i);
      assert.equal(journey.totalTravelTime, null);
      assert.match(journey.totalTravelTimeNote, /unavailable/i);
    }
  });

  test('deduplicates journeys and keeps a stable order', () => {
    const first = expectOk(search({ destinationId: 'MUN-05' }));
    const second = expectOk(search({ destinationId: 'MUN-05' }));
    assert.deepEqual(
      first.transfers.map((journey) => journey.id),
      second.transfers.map((journey) => journey.id)
    );
    assert.equal(
      new Set(first.transfers.map((journey) => journey.id)).size,
      first.transfers.length
    );
  });

  test('countDocumentedJourneys mirrors the search meta', () => {
    const counts = countDocumentedJourneys('MUN-12', 'MUN-13');
    assert.equal(counts.direct, 0);
    assert.equal(counts.transfers, 2);
    assert.deepEqual(countDocumentedJourneys('MUN-12', 'MUN-12'), {
      direct: 0,
      transfers: 0,
    });
  });
});

describe('6. unavailable information is labelled, never fabricated', () => {
  test('duration and distance are not recorded', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      assert.equal(option.travelTimeMinutes, null);
      assert.equal(option.travelTimeLabel, 'Not recorded');
      assert.equal(option.distanceKm, null);
      assert.equal(option.distanceLabel, 'Not recorded');
    }
  });

  test('no fare is exposed as verified', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      assert.equal(option.fare.verified, false);
      assert.equal(option.fare.amount, null);
      assert.equal(option.fare.displayAmount, null);
    }
  });

  test('unverified schedule prose stays labelled pending', () => {
    const result = expectOk(search());
    const bus = result.direct.find(
      (option) => option.route.route_id === 'RTE-SJB-CUL-BUS'
    );
    assert.ok(bus);
    assert.equal(bus!.schedule.status, 'pending');
    assert.equal(bus!.schedule.verified, false);
  });

  test('an explicitly unavailable schedule is reported as unavailable', () => {
    const result = expectOk(search());
    const van = result.direct.find(
      (option) => option.route.route_id === 'RTE-SJB-CUL-VAN'
    );
    assert.ok(van);
    assert.equal(van!.schedule.status, 'unavailable');
    assert.equal(van!.schedule.departureText, null);
  });

  test('does not fabricate intermediate stops', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      assert.deepEqual(option.intermediateStops, []);
    }
  });

  test('does not borrow a terminal from another transportation type', () => {
    const result = expectOk(search());
    const bus = result.direct.find(
      (option) => option.route.route_id === 'RTE-SJB-CUL-BUS'
    );
    assert.ok(bus);
    assert.ok(bus!.terminals.origin, 'San Jose has a bus terminal record');
    assert.equal(
      bus!.terminals.destination,
      null,
      'Culasi only has ferry terminals, which must not be assigned to a bus'
    );
  });

  test('attaches terminals when the municipality and mode match', () => {
    const result = expectOk(search({ destinationId: 'MUN-15' }));
    const jeep = result.direct.find(
      (option) => option.route.route_id === 'RTE-SJB-SIB-JEEP'
    );
    assert.ok(jeep);
    assert.equal(jeep!.terminals.origin?.terminal_id, 'TRM-SJB-JEEP');
    assert.equal(jeep!.terminals.destination?.terminal_id, 'TRM-SIB-MKT');
  });
});

describe('7. verification and direction display', () => {
  test('every option keeps the three dimensions independent', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      const { corridor, operational, tariff } = option.verification;
      assert.ok(corridor.status);
      // A verified corridor never upgrades the other dimensions.
      if (corridor.status === 'Verified') {
        assert.notEqual(operational.status, 'Verified');
      }
      assert.notEqual(tariff.status, 'Verified');
    }
    const bus = result.direct.find(
      (option) => option.route.route_id === 'RTE-SJB-CUL-BUS'
    );
    assert.equal(bus!.verification.tariff.status, 'Pending verification');
  });

  test('labels one-way corridors explicitly', () => {
    const result = expectOk(search());
    for (const option of result.direct) {
      assert.equal(
        option.directionLabel,
        'One-way record · origin → destination'
      );
      assert.equal(option.isReverse, false);
    }
  });

  test('labels the intra-municipality ferry correctly in the browse list', () => {
    const ferry = getDocumentedCorridors().find(
      (option) => option.route.route_id === 'RTE-CUL-MAL-FERRY'
    );
    assert.ok(ferry);
    assert.equal(ferry!.directionLabel, 'Within one municipality');
    assert.equal(ferry!.fromMunicipalityId, ferry!.toMunicipalityId);
  });
});

describe('8. browse list and duplicate prevention', () => {
  test('browse list contains every production corridor exactly once', () => {
    const corridors = getDocumentedCorridors();
    assert.equal(corridors.length, 21);
    assert.equal(
      new Set(corridors.map((option) => option.route.route_id)).size,
      21
    );
    assert.ok(!corridors.some((option) => option.route.is_sample_demo));
  });

  test('query equality normalises whitespace and compares filters', () => {
    const a = baseQuery();
    const b = baseQuery({ originId: ' MUN-12 ', destinationId: 'MUN-06 ' });
    assert.equal(queriesEqual(a, b), true);
    assert.equal(
      queriesEqual(a, { ...a, filters: { ...a.filters, verifiedOnly: true } }),
      false
    );
    assert.equal(
      queriesEqual(a, { ...a, transportationTypeId: 'TYPE-BUS' }),
      false
    );
  });

  test('normalisation applies defaults without mutating the input', () => {
    const input = {
      originId: ' MUN-12 ',
      destinationId: ' MUN-06 ',
      transportationTypeId: '',
      filters: undefined as unknown as typeof DEFAULT_FILTERS,
    } as unknown as RouteSearchQuery;
    const normalized = normalizeQuery(input);
    assert.equal(normalized.originId, 'MUN-12');
    assert.equal(normalized.transportationTypeId, 'all');
    assert.deepEqual(normalized.filters, DEFAULT_FILTERS);
  });

  test('repeating a search returns identical results', () => {
    const first = expectOk(search({ destinationId: 'MUN-13' }));
    const second = expectOk(search({ destinationId: 'MUN-13' }));
    assert.deepEqual(
      first.transfers.map((journey) => journey.id),
      second.transfers.map((journey) => journey.id)
    );
  });
});

describe('9. exhaustive municipality matrix', () => {
  test('all 324 ordered pairs resolve without throwing or fabricating legs', () => {
    const ids = municipalities.map(
      (municipality) => municipality.municipality_id
    );
    assert.equal(ids.length, 18);

    for (const originId of ids) {
      for (const destinationId of ids) {
        const outcome = search({
          originId,
          destinationId,
          transportationTypeId: 'all',
        });

        if (originId === destinationId) {
          assert.equal(outcome.status, 'invalid');
          continue;
        }

        const result = expectOk(outcome);
        assert.ok(result.direct.length + result.transfers.length <= 18);

        for (const option of result.direct) {
          assert.equal(option.fromMunicipalityId, originId);
          assert.equal(option.toMunicipalityId, destinationId);
          assert.equal(option.route.is_sample_demo, undefined);
          assert.ok(!Number.isNaN(option.travelTimeMinutes ?? 0));
        }

        for (const journey of result.transfers) {
          assert.equal(journey.leg1.fromMunicipalityId, originId);
          assert.equal(journey.leg2.toMunicipalityId, destinationId);
          assert.equal(
            journey.leg1.toMunicipalityId,
            journey.leg2.fromMunicipalityId
          );
          assert.notEqual(
            journey.transferMunicipality.municipality_id,
            originId
          );
          assert.notEqual(
            journey.transferMunicipality.municipality_id,
            destinationId
          );
        }

        assert.equal(
          new Set(result.direct.map((option) => option.key)).size,
          result.direct.length
        );
      }
    }
  });
});
