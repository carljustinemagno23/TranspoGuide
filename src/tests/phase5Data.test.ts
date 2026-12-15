import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  dataSources,
  datasetVersion,
  faqs,
  fares,
  municipalities,
  operators,
  routes,
  schedules,
  terminals,
  transportationTypes,
} from '../services/databaseService';
import {
  computeDataCompleteness,
  type DataCompletenessReport,
} from '../services/dataCompletenessService';
import { renderDataCompletenessMarkdown } from '../services/dataCompletenessMarkdown';
import type { DatasetBundle } from '../services/validationService';

const bundle = {
  datasetVersion,
  dataSources,
  municipalities,
  transportationTypes,
  faqs,
  transportRecords: { operators, routes, schedules, fares, terminals },
} as unknown as DatasetBundle;

const report: DataCompletenessReport = computeDataCompleteness(bundle);

function coverageValue(
  section: 'routes' | 'fares' | 'schedules' | 'terminals' | 'operators' | 'municipalities' | 'faqs',
  field: string
) {
  const row = report.missing[section].find((item) => item.field === field);
  assert.ok(row, `coverage row "${field}" exists in ${section}`);
  return row!;
}

describe('Phase 5 — data completeness inventory', () => {
  test('counts match the shipped production records', () => {
    assert.equal(report.generatedFrom.municipalities, 18);
    assert.equal(report.generatedFrom.routesProduction, 21);
    assert.equal(report.generatedFrom.routesDemo, 1);
    assert.equal(report.inventory.verifiedCorridors, 15);
    assert.equal(report.inventory.verifiedOperational, 0);
    assert.equal(report.inventory.verifiedTariffs, 0);
  });

  test('demo records are reported separately and excluded from production counts', () => {
    assert.equal(report.generatedFrom.faresDemo, fares.filter((f) => f.is_sample_demo).length);
    assert.equal(report.generatedFrom.terminalsDemo, terminals.filter((t) => t.is_sample_demo).length);
    const productionRoutes = routes.filter((r) => !r.is_sample_demo).length;
    assert.equal(report.generatedFrom.routesProduction, productionRoutes);
  });

  test('verification dimensions stay independent', () => {
    const states = report.verification.corridor;
    const total = Object.values(states).reduce((sum, value) => sum + value, 0);
    assert.equal(total, report.generatedFrom.routesProduction);
    const operationalTotal = Object.values(report.verification.operational).reduce((a, b) => a + b, 0);
    assert.equal(operationalTotal, report.generatedFrom.routesProduction);
    assert.equal(report.verification.operational.Verified, 0);
    assert.equal(report.verification.tariff.Verified, 0);
  });

  test('missing fares, schedules, distances and times are counted, never filled', () => {
    const missingFare = coverageValue('routes', 'fare record');
    const missingSchedule = coverageValue('routes', 'schedule record');
    const missingDuration = coverageValue('routes', 'travel duration');
    const missingDistance = coverageValue('routes', 'distance');
    const numericFare = coverageValue('fares', 'numeric amount');
    assert.equal(missingFare.missing, report.inventory.routesMissingFare);
    assert.equal(missingSchedule.missing, report.inventory.routesMissingSchedule);
    assert.equal(missingDuration.recorded, 0);
    assert.equal(missingDistance.recorded, 0);
    assert.equal(numericFare.recorded, 0);
  });

  test('municipality coordinates remain unrecorded', () => {
    const lat = coverageValue('municipalities', 'latitude');
    assert.equal(lat.recorded, 0);
    assert.equal(lat.total, 18);
  });

  test('corridors without a return record are identified', () => {
    assert.equal(
      report.inventory.routesMissingReturnDirection,
      report.inventory.routesMissingReturnDirectionIds.length
    );
  });

  test('markdown report is deterministic and states the honesty rule', () => {
    const first = renderDataCompletenessMarkdown(report);
    const second = renderDataCompletenessMarkdown(computeDataCompleteness(bundle));
    assert.equal(first, second);
    assert.match(first, /Transportation information is currently unavailable or not yet verified\./);
    assert.match(first, /Data Completeness Report/);
  });
});
