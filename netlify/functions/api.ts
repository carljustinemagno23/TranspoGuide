/**
 * TranspoGuide read-only data API — Netlify Function (v2, Web Request/Response).
 *
 * Serves the validated dataset that ships with this repository. It never
 * invents records: every response is a direct read or filter of the JSON data
 * in src/data. Only production records are returned; sample/demo records are
 * excluded.
 *
 * Routes (all GET):
 *   /api/health
 *   /api/municipalities            ?zone=
 *   /api/municipalities/:id
 *   /api/transportation-types
 *   /api/operators
 *   /api/routes                    ?origin=&destination=&type=
 *   /api/routes/:id
 *   /api/fares                     ?route_id=
 *   /api/schedules                 ?route_id=
 *   /api/terminals                 ?municipality_id=
 */
import {
  dataSources,
  datasetValidation,
  datasetVersion,
  fares,
  findRoutesBetween,
  getEnrichedRoutes,
  getMunicipalityDetails,
  municipalities,
  operators,
  routes,
  schedules,
  terminals,
  transportationTypes,
} from '../../src/services/databaseService';
import type { EnrichedRouteView } from '../../src/types/database';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'public, max-age=0, must-revalidate',
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function notFound(message: string) {
  return json({ error: 'Not found', message }, 404);
}

function pathSegments(url: URL): string[] {
  let path = url.pathname;
  if (path.startsWith('/.netlify/functions/api')) {
    path = path.slice('/.netlify/functions/api'.length);
  } else if (path.startsWith('/api')) {
    path = path.slice('/api'.length);
  }
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
}

/** Production enriched routes (sample/demo records excluded). */
function productionRoutes(): EnrichedRouteView[] {
  return getEnrichedRoutes({ includeSampleDemo: false });
}

function filterRoutes(url: URL): EnrichedRouteView[] {
  const origin = (url.searchParams.get('origin') ?? '').trim();
  const destination = (url.searchParams.get('destination') ?? '').trim();
  const type = (url.searchParams.get('type') ?? '').trim();

  let list =
    origin && destination
      ? findRoutesBetween(origin, destination, { includeSampleDemo: false })
      : productionRoutes();

  if (!(origin && destination)) {
    if (origin) {
      list = list.filter(
        (entry) =>
          entry.route.origin_municipality_id === origin ||
          (entry.route.direction === 'bidirectional' &&
            entry.route.destination_municipality_id === origin)
      );
    }
    if (destination) {
      list = list.filter(
        (entry) =>
          entry.route.destination_municipality_id === destination ||
          (entry.route.direction === 'bidirectional' &&
            entry.route.origin_municipality_id === destination)
      );
    }
  }
  if (type) {
    list = list.filter(
      (entry) => entry.route.transportation_type_id === type
    );
  }
  return list;
}

function handleGet(url: URL): Response {
  let segments: string[];
  try {
    segments = pathSegments(url);
  } catch {
    return json({ error: 'Bad request', message: 'Malformed URL path.' }, 400);
  }

  if (segments.length === 0) {
    return json({
      name: 'TranspoGuide Antique data API',
      version: datasetVersion.schema_version,
      endpoints: [
        '/api/health',
        '/api/municipalities',
        '/api/municipalities/:id',
        '/api/transportation-types',
        '/api/operators',
        '/api/routes',
        '/api/routes/:id',
        '/api/fares',
        '/api/schedules',
        '/api/terminals',
      ],
    });
  }

  const [resource, id] = segments;
  if (segments.length > 2) return notFound('Unknown API path.');

  switch (resource) {
    case 'health':
      if (segments.length !== 1) return notFound('Unknown API path.');
      return json({
        status: 'ok',
        dataset: {
          schema_version: datasetVersion.schema_version,
          migrated_at: datasetVersion.migrated_at,
          validation: {
            ok: datasetValidation.ok,
            errors: datasetValidation.errorCount,
            warnings: datasetValidation.warningCount,
          },
          counts: {
            municipalities: municipalities.length,
            transportationTypes: transportationTypes.length,
            operators: operators.length,
            routes: productionRoutes().length,
            fares: fares.filter((fare) => !fare.is_sample_demo).length,
            schedules: schedules.filter((schedule) => !schedule.is_sample_demo)
              .length,
            terminals: terminals.filter((terminal) => !terminal.is_sample_demo)
              .length,
            dataSources: dataSources.length,
          },
        },
      });

    case 'municipalities': {
      if (id) {
        const details = getMunicipalityDetails(id);
        return details
          ? json({ data: details })
          : notFound(`Municipality ${id} was not found.`);
      }
      const zone = (url.searchParams.get('zone') ?? '').trim().toLowerCase();
      const list = zone
        ? municipalities.filter(
            (municipality) =>
              (municipality.district_zone ?? '').toLowerCase() === zone
          )
        : municipalities;
      return json({ count: list.length, data: list });
    }

    case 'transportation-types':
      if (segments.length !== 1) return notFound('Unknown API path.');
      return json({ count: transportationTypes.length, data: transportationTypes });

    case 'operators':
      if (segments.length !== 1) return notFound('Unknown API path.');
      return json({ count: operators.length, data: operators });

    case 'routes': {
      if (id) {
        const option = productionRoutes().find(
          (entry) => entry.route.route_id === id
        );
        return option
          ? json({ data: option })
          : notFound(`Route ${id} was not found.`);
      }
      const list = filterRoutes(url);
      return json({ count: list.length, data: list });
    }

    case 'fares': {
      if (segments.length !== 1) return notFound('Unknown API path.');
      const routeId = (url.searchParams.get('route_id') ?? '').trim();
      const list = fares.filter(
        (fare) => !fare.is_sample_demo && (!routeId || fare.route_id === routeId)
      );
      return json({ count: list.length, data: list });
    }

    case 'schedules': {
      if (segments.length !== 1) return notFound('Unknown API path.');
      const routeId = (url.searchParams.get('route_id') ?? '').trim();
      const list = schedules.filter(
        (schedule) =>
          !schedule.is_sample_demo && (!routeId || schedule.route_id === routeId)
      );
      return json({ count: list.length, data: list });
    }

    case 'terminals': {
      if (segments.length !== 1) return notFound('Unknown API path.');
      const municipalityId = (url.searchParams.get('municipality_id') ?? '').trim();
      const list = terminals.filter(
        (terminal) =>
          !terminal.is_sample_demo &&
          (!municipalityId || terminal.municipality_id === municipalityId)
      );
      return json({ count: list.length, data: list });
    }

    default:
      return notFound('Unknown API path.');
  }
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: JSON_HEADERS });
  }
  if (request.method !== 'GET') {
    return json(
      { error: 'Method not allowed', message: 'This API is read-only. Use GET.' },
      405,
      { Allow: 'GET, OPTIONS' }
    );
  }

  try {
    return handleGet(new URL(request.url));
  } catch (error) {
    console.error('TranspoGuide data API failed', error);
    return json(
      {
        error: 'Internal server error',
        message: 'The data API could not complete this request.',
      },
      500
    );
  }
}

