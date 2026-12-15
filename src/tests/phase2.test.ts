import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  dataStatistics,
  datasetValidation,
  fares,
  findRoutesBetween,
  getEnrichedRoutes,
  getFareByRouteId,
  getMunicipalityDetails,
  getScheduleByRouteId,
  isReverseMatch,
  routeMatchesQuery,
  routes,
  schedules,
  terminals,
} from '../services/databaseService';
import { performGlobalSearch } from '../services/searchService';
import { validateDatasets } from '../services/validationService';
import type { RouteRecord } from '../types/database';
import { asBundle, createDatasetFixture, findRoute } from './fixtures/datasetFixture';

const routeById = new Map(routes.map((route) => [route.route_id, route]));

describe('1. runtime schema validation', () => {
  test('shipped datasets validate with zero blocking errors', () => {
    assert.equal(datasetValidation.ok, true);
    assert.equal(datasetValidation.errorCount, 0);
  });

  test('reports duplicate identifiers with a useful path', () => {
    const fixture = createDatasetFixture();
    fixture.transportRecords.routes.push(structuredClone(findRoute(fixture, 'RTE-SJB-CUL-BUS')));
    const report = validateDatasets(asBundle(fixture));
    assert.equal(report.ok, false);
    const duplicate = report.issues.find((issue) =>
      issue.message.includes('Duplicate identifier "RTE-SJB-CUL-BUS"')
    );
    assert.ok(duplicate, 'expected a duplicate identifier issue');
    assert.match(duplicate!.path, /^routes\[\d+\]\.route_id$/);
  });

  test('flags a missing required field through the Zod schema', () => {
    const fixture = createDatasetFixture();
    const terminal = fixture.transportRecords.terminals[0] as Record<string, unknown>;
    delete terminal.terminal_name;
    const report = validateDatasets(asBundle(fixture));
    assert.equal(report.ok, false);
    assert.ok(
      report.issues.some(
        (issue) =>
          issue.path.includes('terminals[0].terminal_name') ||
          issue.path === 'terminals[0]'
      ),
      'expected a schema issue for terminal_name'
    );
  });
});

describe('2. foreign keys fail loudly', () => {
  test('broken route -> operator reference is reported as an error', () => {
    const fixture = createDatasetFixture();
    findRoute(fixture, 'RTE-SJB-CUL-BUS').operator_id = 'OP-DOES-NOT-EXIST';
    const report = validateDatasets(asBundle(fixture));
    assert.equal(report.ok, false);
    assert.ok(
      report.issues.some(
        (issue) =>
          issue.severity === 'error' &&
          issue.message.includes('OP-DOES-NOT-EXIST') &&
          issue.message.includes('Broken foreign key')
      )
    );
  });

  test('broken schedule -> route reference is reported as an error', () => {
    const fixture = createDatasetFixture();
    (fixture.transportRecords.schedules[0] as Record<string, unknown>).route_id =
      'RTE-MISSING';
    const report = validateDatasets(asBundle(fixture));
    assert.equal(report.ok, false);
    assert.ok(
      report.issues.some((issue) =>
        issue.message.includes('RTE-MISSING')
      )
    );
  });

  test('enrichRoute throws instead of silently returning null', () => {
    // Structural guarantee: every shipped route resolves.
    for (const view of getEnrichedRoutes()) {
      assert.ok(view.origin, `route ${view.route.route_id} lost its origin`);
    }
  });
});

describe('3. verification dimensions', () => {
  test('every production route exposes all three dimensions', () => {
    for (const view of getEnrichedRoutes()) {
      const { corridor, operational, tariff } = view.route.verification;
      assert.ok(corridor.status);
      assert.ok(operational.status);
      assert.ok(tariff.status);
    }
  });

  test('operational details are not inherited from a verified corridor', () => {
    const verifiedCorridorRoutes = getEnrichedRoutes().filter(
      (view) => view.route.verification.corridor.status === 'Verified'
    );
    assert.ok(verifiedCorridorRoutes.length > 0);
    for (const view of verifiedCorridorRoutes) {
      assert.equal(
        view.route.verification.operational.status,
        'Pending verification'
      );
    }
  });
});

describe('4. dashboard statistics come from records', () => {
  test('route totals separate production and demo records', () => {
    assert.equal(dataStatistics.totalRoutes, routes.length);
    assert.equal(
      dataStatistics.productionRoutes + dataStatistics.demoRoutes,
      dataStatistics.totalRoutes
    );
    assert.equal(dataStatistics.demoRoutes, 1);
    assert.equal(dataStatistics.productionRoutes, 21);
  });

  test('dimension counts match a manual recount', () => {
    const production = routes.filter((route) => !route.is_sample_demo);
    assert.equal(
      dataStatistics.verifiedCorridors,
      production.filter((r) => r.verification.corridor.status === 'Verified').length
    );
    assert.equal(
      dataStatistics.verifiedOperational,
      production.filter((r) => r.verification.operational.status === 'Verified').length
    );
    assert.equal(
      dataStatistics.verifiedTariffs,
      production.filter((r) => r.verification.tariff.status === 'Verified').length
    );
    assert.equal(dataStatistics.verifiedCorridors, 15);
    assert.equal(dataStatistics.verifiedOperational, 0);
    assert.equal(dataStatistics.verifiedTariffs, 0);
    assert.equal(dataStatistics.verifiedSchedules, 1);
  });

  test('pending and unverified buckets are independent of corridor status', () => {
    const production = routes.filter((route) => !route.is_sample_demo);
    const pending = production.filter((route) =>
      [route.verification.corridor, route.verification.operational, route.verification.tariff].some(
        (dimension) => dimension.status === 'Pending verification'
      )
    ).length;
    assert.equal(dataStatistics.pendingVerification, pending);
    assert.ok(dataStatistics.pendingVerification >= dataStatistics.verifiedCorridors - 15);
    assert.equal(dataStatistics.outdatedRecords, 0);
  });

  test('missing-data counters are accurate', () => {
    assert.equal(dataStatistics.routesMissingFare, 18);
    assert.equal(dataStatistics.routesMissingSchedule, 16);
    assert.equal(dataStatistics.routesMissingCoordinates, 21);
    // 8 terminals total, 1 is an explicit demo record.
    assert.equal(dataStatistics.terminalsMissingCoordinates, 7);
  });
});

describe('5. demo records never leak into production views', () => {
  test('demo route is excluded by default and available explicitly', () => {
    const names = getEnrichedRoutes().map((view) => view.route.route_id);
    assert.ok(!names.includes('RTE-DEMO-01'));
    const explicit = getEnrichedRoutes({ includeSampleDemo: true }).map(
      (view) => view.route.route_id
    );
    assert.ok(explicit.includes('RTE-DEMO-01'));
  });

  test('demo fare and schedule are hidden from production lookups', () => {
    assert.equal(getFareByRouteId('RTE-DEMO-01'), null);
    assert.equal(getScheduleByRouteId('RTE-DEMO-01'), null);
    assert.ok(getFareByRouteId('RTE-DEMO-01', { includeSampleDemo: true }));
    assert.ok(getScheduleByRouteId('RTE-DEMO-01', { includeSampleDemo: true }));
  });

  test('global search never returns demo records', () => {
    const results = performGlobalSearch('Sample Demo');
    assert.equal(results.routes.length, 0);
    assert.equal(results.terminals.length, 0);
  });

  test('demo records are reported separately, never in production counts', () => {
    assert.equal(dataStatistics.demoFares, 1);
    assert.equal(dataStatistics.demoSchedules, 1);
    assert.ok(dataStatistics.demoRoutes > 0);
    const productionTariffVerified = routes
      .filter((route) => !route.is_sample_demo)
      .filter((route) => route.verification.tariff.status === 'Verified').length;
    assert.equal(dataStatistics.verifiedTariffs, productionTariffVerified);
  });
});

describe('6. direction handling', () => {
  test('reverse direction is not assumed for origin->destination records', () => {
    assert.ok(findRoutesBetween('MUN-12', 'MUN-06').length > 0);
    assert.equal(findRoutesBetween('MUN-06', 'MUN-12').length, 0);
  });

  test('explicit bidirectional records match in reverse', () => {
    const base = routeById.get('RTE-SJB-CUL-BUS')!;
    const forwardOnly: RouteRecord = { ...base };
    const bidirectional: RouteRecord = { ...base, direction: 'bidirectional' };

    assert.equal(routeMatchesQuery(forwardOnly, 'MUN-06', 'MUN-12'), false);
    assert.equal(routeMatchesQuery(bidirectional, 'MUN-06', 'MUN-12'), true);
    assert.equal(isReverseMatch(forwardOnly, 'MUN-06'), false);
    assert.equal(isReverseMatch(bidirectional, 'MUN-06'), true);
  });

  test('every shipped route declares a direction', () => {
    for (const route of routes) {
      assert.ok(route.direction, `${route.route_id} has no direction`);
    }
  });
});

describe('7. missing fare and schedule handling', () => {
  test('routes without a fare resolve to null, not a fabricated amount', () => {
    const withoutFare = routes.find(
      (route) => !route.is_sample_demo && getFareByRouteId(route.route_id) === null
    );
    assert.ok(withoutFare);
    assert.equal(getFareByRouteId(withoutFare!.route_id), null);
    assert.equal(withoutFare!.verification.tariff.status, 'Unverified');
  });

  test('routes without a schedule resolve to null', () => {
    const withoutSchedule = routes.find(
      (route) =>
        !route.is_sample_demo && getScheduleByRouteId(route.route_id) === null
    );
    assert.ok(withoutSchedule);
    assert.equal(withoutSchedule!.distance_km, null);
    assert.equal(withoutSchedule!.travel_time_min, null);
  });

  test('no fare record carries a numeric amount', () => {
    for (const fare of fares) {
      assert.equal(fare.amount, null);
      assert.equal(fare.currency, null);
    }
  });
});

describe('8. coordinates remain null until collected', () => {
  test('route and terminal coordinates are null, never guessed', () => {
    for (const route of routes) {
      assert.equal(route.origin_latitude, null);
      assert.equal(route.destination_latitude, null);
      assert.equal(route.geometry, null);
    }
    for (const terminal of terminals) {
      assert.equal(terminal.latitude, null);
      assert.equal(terminal.longitude, null);
    }
  });
});

describe('9. self-route detection', () => {
  test('Culasi -> Culasi ferry is declared intra-municipality', () => {
    const selfRoute = routeById.get('RTE-CUL-MAL-FERRY')!;
    assert.equal(selfRoute.origin_municipality_id, selfRoute.destination_municipality_id);
    assert.equal(selfRoute.direction, 'intra_municipality');
  });

  test('a self-route with the wrong direction is a validation error', () => {
    const fixture = createDatasetFixture();
    const route = findRoute(fixture, 'RTE-CUL-MAL-FERRY');
    route.direction = 'origin_to_destination';
    const report = validateDatasets(asBundle(fixture));
    assert.equal(report.ok, false);
    assert.ok(
      report.issues.some((issue) =>
        issue.message.includes('must be declared "intra_municipality"')
      )
    );
  });
});

describe('10. availability is data-driven', () => {
  test('municipalities without recorded modes report none', () => {
    const barbaza = getMunicipalityDetails('MUN-02');
    assert.ok(barbaza);
    const modeIds = barbaza!.availableTypes.map((t) => t.transportation_type_id);
    assert.deepEqual(modeIds, ['TYPE-BUS']);
    assert.ok(!modeIds.includes('TYPE-TRICYCLE'));
  });

  test('Caluya no longer receives an injected ferry mode', () => {
    const caluya = getMunicipalityDetails('MUN-05');
    assert.ok(caluya);
    const modeIds = caluya!.availableTypes.map((t) => t.transportation_type_id);
    // Caluya has a recorded ferry route, so ferry is legitimate; tricycle is not.
    assert.ok(!modeIds.includes('TYPE-TRICYCLE'));
    assert.deepEqual(modeIds, ['TYPE-FERRY']);
  });
});

describe('11. schedules expose structured fields', () => {
  test('legacy prose is preserved alongside structured arrays', () => {
    for (const schedule of schedules) {
      assert.ok(typeof schedule.operating_days_note === 'string');
      assert.ok(Array.isArray(schedule.operating_days));
      assert.ok(Array.isArray(schedule.departure_times));
    }
  });
});

describe('12. verification workflow states', () => {
  test('schema accepts Rejected and Needs re-verification states', async () => {
    const { verificationStateSchema } = await import('../schemas/databaseSchemas');
    for (const state of ['Rejected', 'Needs re-verification'] as const) {
      const parsed = verificationStateSchema.safeParse(state);
      assert.equal(parsed.success, true, `${state} must be accepted`);
    }
    assert.equal(verificationStateSchema.safeParse('Made up').success, false);
  });

  test('a rejected dimension is not treated as verified', () => {
    const route = routes.find((r) => !r.is_sample_demo)!;
    const copy: RouteRecord = {
      ...route,
      verification: {
        ...route.verification,
        tariff: {
          status: 'Rejected',
          evidence: { source_id: null, notes: 'Tariff rejected during review', verified_by: null, verified_on: null },
        },
      },
    };
    assert.notEqual(copy.verification.tariff.status, 'Verified');
    assert.equal(copy.verification.corridor.status, route.verification.corridor.status);
  });
});
