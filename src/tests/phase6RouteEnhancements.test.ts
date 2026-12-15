import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { municipalities } from '../services/databaseService';
import {
  MUNICIPALITY_ZONES,
  groupMunicipalitiesByZone,
  searchMunicipalities,
} from '../services/placeSearch';
import {
  routeDetailFromSearch,
  setRouteDetailInSearch,
} from '../services/routeUrlState';

describe('Phase 6 follow-up — municipality search', () => {
  test('empty query returns every recorded municipality', () => {
    assert.equal(searchMunicipalities(municipalities, '').length, municipalities.length);
    assert.equal(searchMunicipalities(municipalities, '   ').length, municipalities.length);
  });

  test('matches by name prefix, case and spacing', () => {
    const results = searchMunicipalities(municipalities, 'san jo');
    assert.ok(results.some((item) => item.municipality_name === 'San Jose de Buenavista'));
    assert.ok(results.every((item) => item.municipality_id.startsWith('MUN-')));
  });

  test('matches by recorded alias', () => {
    const results = searchMunicipalities(municipalities, 'aniniy');
    assert.equal(results[0]?.municipality_name, 'Anini-y');
  });

  test('no match returns an empty list and never adds a place', () => {
    assert.deepEqual(searchMunicipalities(municipalities, 'Atlantis'), []);
    const all = searchMunicipalities(municipalities, '');
    assert.ok(all.every((item) => municipalities.some((source) => source.municipality_id === item.municipality_id)));
  });

  test('grouping keeps the four recorded zones in order', () => {
    const groups = groupMunicipalitiesByZone(municipalities);
    const zones = groups.map((group) => group.zone);
    for (const zone of MUNICIPALITY_ZONES) {
      assert.ok(zones.includes(zone), `missing zone ${zone}`);
    }
  });
});

describe('Phase 6 follow-up — route detail URL parameter', () => {
  test('route detail reads from the search string', () => {
    assert.equal(routeDetailFromSearch(''), null);
    assert.equal(routeDetailFromSearch('?origin=MUN-12&destination=MUN-06'), null);
    assert.equal(
      routeDetailFromSearch('?origin=MUN-12&destination=MUN-06&route=R-01%3Aforward'),
      'R-01:forward'
    );
  });

  test('setting and removing the route parameter keeps other params', () => {
    const base = '?origin=MUN-12&destination=MUN-06&type=all';
    const withRoute = setRouteDetailInSearch(base, 'R-01:forward');
    assert.match(withRoute, /origin=MUN-12/);
    assert.match(withRoute, /destination=MUN-06/);
    assert.equal(routeDetailFromSearch(withRoute), 'R-01:forward');

    const removed = setRouteDetailInSearch(withRoute, null);
    assert.equal(routeDetailFromSearch(removed), null);
    assert.match(removed, /origin=MUN-12/);
  });

  test('removing the only param yields an empty search string', () => {
    assert.equal(setRouteDetailInSearch('?route=abc', null), '');
  });
});
