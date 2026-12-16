/**
 * Phase 6 — URL search state for the Route Finder.
 *
 * Pure helpers so the route search can be shared, refreshed and navigated with
 * the browser Back and Forward buttons without replacing the current UI.
 */
import {
  DEFAULT_FILTERS,
  type RouteSearchFilters,
  type RouteSearchQuery,
} from './routeFinderService';

const FILTER_PARAMS: Array<{ key: keyof RouteSearchFilters; param: string }> = [
  { key: 'includeDirect', param: 'direct' },
  { key: 'includeTransfers', param: 'transfers' },
  { key: 'verifiedOnly', param: 'verified' },
  { key: 'hasFareRecord', param: 'fare' },
  { key: 'hasScheduleRecord', param: 'schedule' },
];

function flag(value: boolean): string {
  return value ? '1' : '0';
}

function parseFlag(value: string | null, fallback: boolean): boolean {
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return fallback;
}

/** Serialise a search query to a query string (including the leading `?`). */
export function routeQueryToSearch(
  query: RouteSearchQuery,
  routeKey?: string | null
): string {
  const params = new URLSearchParams();
  if (query.originId) params.set('origin', query.originId);
  if (query.destinationId) params.set('destination', query.destinationId);
  if (query.transportationTypeId) params.set('type', query.transportationTypeId);
  for (const { key, param } of FILTER_PARAMS) {
    params.set(param, flag(query.filters[key]));
  }
  if (routeKey) params.set('route', routeKey);
  return `?${params.toString()}`;
}

/** The linked direct route or transfer journey key from a search string. */
export function routeDetailFromSearch(search: string): string | null {
  const value = (new URLSearchParams(search).get('route') ?? '').trim();
  return value || null;
}

/**
 * Set or remove the `route` detail parameter without touching the other URL
 * parameters. Returns a search string with a leading `?`, or '' when empty.
 */
export function setRouteDetailInSearch(
  search: string,
  routeKey: string | null
): string {
  const params = new URLSearchParams(search);
  if (routeKey) params.set('route', routeKey);
  else params.delete('route');
  const value = params.toString();
  return value ? `?${value}` : '';
}

/**
 * Parse a location search string back into a Route Search query.
 * Returns null when no origin or destination is present.
 */
export function routeQueryFromSearch(search: string): RouteSearchQuery | null {
  const params = new URLSearchParams(search);
  const originId = (params.get('origin') ?? '').trim();
  const destinationId = (params.get('destination') ?? '').trim();
  if (!originId && !destinationId) return null;

  const filters: RouteSearchFilters = {
    includeDirect: parseFlag(params.get('direct'), DEFAULT_FILTERS.includeDirect),
    includeTransfers: parseFlag(params.get('transfers'), DEFAULT_FILTERS.includeTransfers),
    verifiedOnly: parseFlag(params.get('verified'), DEFAULT_FILTERS.verifiedOnly),
    hasFareRecord: parseFlag(params.get('fare'), DEFAULT_FILTERS.hasFareRecord),
    hasScheduleRecord: parseFlag(params.get('schedule'), DEFAULT_FILTERS.hasScheduleRecord),
  };

  return {
    originId,
    destinationId,
    transportationTypeId: (params.get('type') ?? '').trim() || 'all',
    filters,
  };
}

/** A location search string for the empty search form. */
export function emptyRouteSearch(): string {
  return '';
}
