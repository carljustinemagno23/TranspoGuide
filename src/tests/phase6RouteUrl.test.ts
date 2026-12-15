import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_FILTERS, type RouteSearchQuery } from '../services/routeFinderService';
import {
  routeQueryFromSearch,
  routeQueryToSearch,
  emptyRouteSearch,
} from '../services/routeUrlState';

describe('Phase 6 — Route Finder URL state', () => {
  test('empty search has no state', () => {
    assert.equal(routeQueryFromSearch(''), null);
    assert.equal(routeQueryFromSearch('?type=all'), null);
    assert.equal(emptyRouteSearch(), '');
  });

  test('a query round-trips through the URL', () => {
    const query: RouteSearchQuery = {
      originId: 'MUN-12',
      destinationId: 'MUN-06',
      transportationTypeId: 'TYPE-BUS',
      filters: {
        includeDirect: true,
        includeTransfers: false,
        verifiedOnly: true,
        hasFareRecord: false,
        hasScheduleRecord: true,
      },
    };
    const search = routeQueryToSearch(query);
    assert.match(search, /origin=MUN-12/);
    assert.match(search, /destination=MUN-06/);
    assert.match(search, /type=TYPE-BUS/);
    const parsed = routeQueryFromSearch(search);
    assert.deepEqual(parsed, query);
  });

  test('missing filters fall back to defaults', () => {
    const parsed = routeQueryFromSearch('?origin=MUN-12&destination=MUN-15');
    assert.ok(parsed);
    assert.deepEqual(parsed!.filters, DEFAULT_FILTERS);
    assert.equal(parsed!.transportationTypeId, 'all');
  });

  test('invalid flag values keep the default and unknown params are ignored', () => {
    const parsed = routeQueryFromSearch(
      '?origin=MUN-12&destination=MUN-15&direct=maybe&fare=1&utm_source=test'
    );
    assert.ok(parsed);
    assert.equal(parsed!.filters.includeDirect, DEFAULT_FILTERS.includeDirect);
    assert.equal(parsed!.filters.hasFareRecord, true);
    assert.equal('utm_source' in parsed!, false);
  });

  test('partial state (one endpoint only) is preserved for validation', () => {
    const parsed = routeQueryFromSearch('?origin=MUN-12');
    assert.ok(parsed);
    assert.equal(parsed!.originId, 'MUN-12');
    assert.equal(parsed!.destinationId, '');
  });

  test('special characters are encoded and decoded safely', () => {
    const query: RouteSearchQuery = {
      originId: 'MUN-12',
      destinationId: 'MUN-06',
      transportationTypeId: 'all',
      filters: DEFAULT_FILTERS,
    };
    const search = routeQueryToSearch(query);
    assert.ok(!search.includes(' '));
    assert.deepEqual(routeQueryFromSearch(search), query);
  });
});
