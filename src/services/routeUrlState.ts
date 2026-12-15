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
export function routeQueryToSearch(query: RouteSearchQuery): string {
  const params = new URLSearchParams();
  if (query.originId) params.set('origin', query.originId);
  if (query.destinationId) params.set('destination', query.destinationId);
  if (query.transportationTypeId) params.set('type', query.transportationTypeId);
  for (const { key, param } of FILTER_PARAMS) {
    params.set(param, flag(query.filters[key]));
  }
  return `?${params.toString()}`;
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
