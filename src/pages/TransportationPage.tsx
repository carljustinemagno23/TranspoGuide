import { useMemo, useState } from 'react';
import { Filter, Search, RotateCcw } from 'lucide-react';
import {
  getEnrichedRoutes,
  municipalities,
  transportationTypes,
} from '../services/databaseService';
import { normalizeText } from '../services/chatbotEngine';
import { VerificationBadges } from '../components/VerificationBadges';
import type { RouteRecord, VerificationState } from '../types/database';

const ANY_DIMENSION_MATCHES = (
  route: RouteRecord,
  status: VerificationState
): boolean =>
  [route.verification.corridor, route.verification.operational, route.verification.tariff].some(
    (dimension) => dimension.status === status
  );

export function TransportationPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [municipalityFilter, setMunicipalityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [originFilter, setOriginFilter] = useState('all');
  const [destinationFilter, setDestinationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationState>('all');
  const [includeSampleDemo, setIncludeSampleDemo] = useState(false);

  const allRoutes = useMemo(
    () => getEnrichedRoutes({ includeSampleDemo }),
    [includeSampleDemo]
  );

  const filteredRoutes = useMemo(() => {
    const q = normalizeText(searchTerm);
    return allRoutes.filter((item) => {
      if (
        municipalityFilter !== 'all' &&
        item.route.origin_municipality_id !== municipalityFilter &&
        item.route.destination_municipality_id !== municipalityFilter
      ) {
        return false;
      }
      if (
        typeFilter !== 'all' &&
        item.transportType.transportation_type_id !== typeFilter
      ) {
        return false;
      }
      if (
        originFilter !== 'all' &&
        item.route.origin_municipality_id !== originFilter
      ) {
        return false;
      }
      if (
        destinationFilter !== 'all' &&
        item.route.destination_municipality_id !== destinationFilter
      ) {
        return false;
      }
      if (
        statusFilter !== 'all' &&
        !ANY_DIMENSION_MATCHES(item.route, statusFilter)
      ) {
        return false;
      }
      if (q) {
        const text = normalizeText(
          `${item.route.route_id} ${item.transportType.type_name} ${item.operator.operator_name} ${item.origin.municipality_name} ${item.destination.municipality_name} ${item.route.route_description} ${item.route.boarding_location} ${item.route.dropoff_location}`
        );
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [
    allRoutes,
    searchTerm,
    municipalityFilter,
    typeFilter,
    originFilter,
    destinationFilter,
    statusFilter,
  ]);

  const resetFilters = () => {
    setSearchTerm('');
    setMunicipalityFilter('all');
    setTypeFilter('all');
    setOriginFilter('all');
    setDestinationFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-sky-950">
          Transportation Information Directory
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Structured records across Antique Province’s 18 municipalities. Exact
          fares or schedules without confirmed LGU or operator verification are
          explicitly marked as pending verification or unavailable.
        </p>
      </div>

      {/* Filters Panel */}
      <section
        aria-label="Transportation filters"
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-sky-950">
            <Filter className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Search & Filters
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeSampleDemo}
                onChange={(e) => setIncludeSampleDemo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span>Show sample interface demo records</span>
            </label>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-sky-800 hover:text-teal-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="dir-search"
              className="block text-xs font-medium text-slate-600"
            >
              Keyword search
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="dir-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ID, operator, boarding area..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-mun"
              className="block text-xs font-medium text-slate-600"
            >
              Municipality (Any)
            </label>
            <select
              id="filter-mun"
              value={municipalityFilter}
              onChange={(e) => setMunicipalityFilter(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="all">All 18 Municipalities</option>
              {municipalities.map((m) => (
                <option key={m.municipality_id} value={m.municipality_id}>
                  {m.municipality_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-type"
              className="block text-xs font-medium text-slate-600"
            >
              Transportation Type
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="all">All Types</option>
              {transportationTypes.map((t) => (
                <option
                  key={t.transportation_type_id}
                  value={t.transportation_type_id}
                >
                  {t.type_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-origin"
              className="block text-xs font-medium text-slate-600"
            >
              Origin
            </label>
            <select
              id="filter-origin"
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Any Origin</option>
              {municipalities.map((m) => (
                <option key={m.municipality_id} value={m.municipality_id}>
                  {m.municipality_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-dest"
              className="block text-xs font-medium text-slate-600"
            >
              Destination
            </label>
            <select
              id="filter-dest"
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Any Destination</option>
              {municipalities.map((m) => (
                <option key={m.municipality_id} value={m.municipality_id}>
                  {m.municipality_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status segmented tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { val: 'all', label: 'All Statuses' },
                { val: 'Verified', label: 'Any dimension verified' },
                { val: 'Pending verification', label: 'Pending verification' },
                { val: 'Unverified', label: 'Unverified' },
                { val: 'Outdated', label: 'Outdated' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.val}
                type="button"
                onClick={() => setStatusFilter(tab.val)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.val
                    ? 'bg-white text-sky-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            Showing{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredRoutes.length}
            </strong>{' '}
            transportation records
          </p>
        </div>
      </section>

      {/* Records List */}
      <div className="mt-6 space-y-4">
        {filteredRoutes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              No transportation records match the selected filters
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Adjust your municipality, type, or verification status filters to
              view available Antique transportation records.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sky-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-900"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          filteredRoutes.map((item) => (
            <article
              key={item.route.route_id}
              className={`rounded-2xl border p-5 sm:p-6 ${
                item.route.is_sample_demo
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700 tabular-nums">
                      {item.route.route_id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-teal-700">
                      {item.transportType.type_name}
                    </span>
                    {item.route.is_sample_demo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-800">
                          Sample Demonstration Record (Not Live Data)
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-sky-950">
                    {item.origin.municipality_name} →{' '}
                    {item.destination.municipality_name}
                  </h2>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <VerificationBadges verification={item.route.verification} />
                  <span className="text-xs text-slate-500">
                    Availability: {item.route.availability_status}
                  </span>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Operator / Organization
                  </dt>
                  <dd className="mt-0.5 text-slate-900">
                    {item.operator.operator_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Boarding Location
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.route.boarding_location}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Drop-off Location
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.route.dropoff_location}
                  </dd>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs font-medium text-slate-500">
                    Route Description
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.route.route_description}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Fare</dt>
                  <dd className="mt-0.5 text-slate-900">
                    {item.fare
                      ? item.fare.fare_amount
                      : 'Pending verification — confirm at boarding terminal'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Operating Schedule & Days
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.schedule
                      ? `${item.schedule.departure_time} (${
                          item.schedule.operating_days_note ||
                          item.schedule.operating_days.join(', ') ||
                          'Operating days pending verification'
                        })`
                      : 'Pending verification — confirm dispatch schedule locally'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Direction
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.route.direction === 'bidirectional'
                      ? 'Recorded in both directions'
                      : item.route.direction === 'intra_municipality'
                        ? 'Intra-municipality connection (within one town)'
                        : item.route.direction === 'circular'
                          ? 'Circular route'
                          : 'Recorded origin → destination only'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Contact Information
                  </dt>
                  <dd className="mt-0.5 text-slate-800">
                    {item.operator.contact_information}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Data source: {item.source.source_name}</span>
                <span className="font-mono tabular-nums">
                  Last verified: {item.source.verification_date}
                </span>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
