import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import handler from '../../netlify/functions/api';
import {
  fares,
  municipalities,
  routes,
  schedules,
  terminals,
} from '../services/databaseService';

function call(path: string, init?: RequestInit) {
  return handler(new Request(`https://example.test${path}`, init));
}

describe('Netlify data API', () => {
  test('health reports the validated dataset counts', async () => {
    const response = await call('/api/health');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /application\/json/);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.dataset.validation.ok, true);
    assert.equal(body.dataset.validation.errors, 0);
    assert.equal(body.dataset.counts.municipalities, municipalities.length);
    assert.equal(body.dataset.counts.routes, routes.filter((r) => !r.is_sample_demo).length);
  });

  test('lists all municipalities, types, fares, schedules and terminals', async () => {
    const lists: Array<[string, number]> = [
      ['/api/municipalities', municipalities.length],
      ['/api/transportation-types', 6],
      ['/api/fares', fares.filter((f) => !f.is_sample_demo).length],
      ['/api/schedules', schedules.filter((s) => !s.is_sample_demo).length],
      ['/api/terminals', terminals.filter((t) => !t.is_sample_demo).length],
    ];
    for (const [path, count] of lists) {
      const response = await call(path);
      assert.equal(response.status, 200, path);
      const body = await response.json();
      assert.equal(body.count, count, path);
      assert.equal(body.data.length, count, path);
    }
  });

  test('returns one municipality with its recorded details, or 404', async () => {
    const ok = await call('/api/municipalities/MUN-12');
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.data.municipality.municipality_name, 'San Jose de Buenavista');
    assert.ok(Array.isArray(body.data.routes));

    const missing = await call('/api/municipalities/MUN-99');
    assert.equal(missing.status, 404);
  });

  test('filters routes by origin and destination in the recorded direction only', async () => {
    const response = await call('/api/routes?origin=MUN-12&destination=MUN-06');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(body.count > 0);
    for (const entry of body.data) {
      const route = entry.route;
      const matchesForward =
        route.origin_municipality_id === 'MUN-12' &&
        route.destination_municipality_id === 'MUN-06';
      const matchesBidirectional =
        route.direction === 'bidirectional' &&
        route.destination_municipality_id === 'MUN-12' &&
        route.origin_municipality_id === 'MUN-06';
      assert.ok(matchesForward || matchesBidirectional);
    }
  });

  test('returns one route and filters fares and schedules by route_id', async () => {
    const routeId = routes.find((route) => !route.is_sample_demo)?.route_id;
    assert.ok(routeId);
    const route = await call(`/api/routes/${routeId}`);
    assert.equal(route.status, 200);
    const routeBody = await route.json();
    assert.equal(routeBody.data.route.route_id, routeId);

    const fareResponse = await call(`/api/fares?route_id=${routeId}`);
    const fareBody = await fareResponse.json();
    assert.ok(fareBody.data.every((fare: { route_id: string }) => fare.route_id === routeId));

    const scheduleResponse = await call(`/api/schedules?route_id=${routeId}`);
    const scheduleBody = await scheduleResponse.json();
    assert.ok(
      scheduleBody.data.every(
        (schedule: { route_id: string }) => schedule.route_id === routeId
      )
    );

    const missing = await call('/api/routes/NOPE');
    assert.equal(missing.status, 404);
  });

  test('works through the /api rewrite path and the function URL', async () => {
    const rewritten = await call('/.netlify/functions/api/health');
    assert.equal(rewritten.status, 200);
    const functionUrl = await call('/.netlify/functions/api');
    assert.equal(functionUrl.status, 200);
    const body = await functionUrl.json();
    assert.ok(body.endpoints.includes('/api/routes'));
  });

  test('rejects write methods and unknown paths', async () => {
    const post = await call('/api/routes', { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('allow'), 'GET, OPTIONS');

    const options = await call('/api/routes', { method: 'OPTIONS' });
    assert.equal(options.status, 204);

    const unknown = await call('/api/unknown');
    assert.equal(unknown.status, 404);
  });
});
