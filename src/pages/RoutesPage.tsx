import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  CircleAlert,
  CircleHelp,
  Info,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { municipalities } from '../services/databaseService';
import {
  DEFAULT_FILTERS,
  getDocumentedCorridors,
  getTransportationTypeOptions,
  queriesEqual,
  searchRoutes,
  validateRouteQuery,
  type RouteOption,
  type RouteSearchFilters,
  type RouteSearchQuery,
  type RouteSearchResult,
  type SearchValidationError,
} from '../services/routeFinderService';
import { RouteOptionCard } from '../components/route-finder/RouteOptionCard';
import { TransferJourneyCard } from '../components/route-finder/TransferJourneyCard';
import { TransportTypeIcon } from '../components/route-finder/TransportTypeIcon';
import { MunicipalityCombobox } from '../components/route-finder/MunicipalityCombobox';
import {
  routeDetailFromSearch,
  routeQueryFromSearch,
  routeQueryToSearch,
  setRouteDetailInSearch,
} from '../services/routeUrlState';

interface RoutesPageProps {
  onOpenChatbotWithQuestion: (question: string) => void;
}

type SearchPhase = 'idle' | 'loading' | 'ready' | 'invalid' | 'error';

const QUICK_PICKS: Array<{ originId: string; destinationId: string; label: string }> = [
  { originId: 'MUN-12', destinationId: 'MUN-06', label: 'San Jose → Culasi' },
  { originId: 'MUN-12', destinationId: 'MUN-15', label: 'San Jose → Sibalom' },
  { originId: 'MUN-12', destinationId: 'MUN-13', label: 'San Jose → San Remigio' },
  { originId: 'MUN-12', destinationId: 'MUN-05', label: 'San Jose → Caluya' },
];

const typeOptions = getTransportationTypeOptions();

function municipalityName(id: string): string {
  return (
    municipalities.find((municipality) => municipality.municipality_id === id)
      ?.municipality_name ?? id
  );
}

function ResultsSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1].map((key) => (
        <div
          key={key}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="h-4 w-40 rounded bg-slate-200" />
          <div className="mt-4 h-3 w-3/4 rounded bg-slate-100" />
          <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="h-14 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyPanel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center">
      <CircleHelp
        className="mx-auto h-8 w-8 text-slate-400"
        aria-hidden="true"
      />
      <h3 className="mt-3 font-display text-base font-bold text-slate-900">
        {title}
      </h3>
      <div className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
        {children}
      </div>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

function FiltersPanel({
  filters,
  onChange,
}: {
  filters: RouteSearchFilters;
  onChange: (next: RouteSearchFilters) => void;
}) {
  const items: Array<{ key: keyof RouteSearchFilters; label: string; hint: string }> = [
    {
      key: 'includeDirect',
      label: 'Direct routes',
      hint: 'Corridors recorded between the two municipalities.',
    },
    {
      key: 'includeTransfers',
      label: 'Routes with transfers',
      hint: 'Two recorded legs joined at a shared municipality.',
    },
    {
      key: 'verifiedOnly',
      label: 'Verified corridors only',
      hint: 'Only routes whose corridor dimension is Verified.',
    },
    {
      key: 'hasFareRecord',
      label: 'Has fare record',
      hint: 'Routes with a fare record (verification is still shown).',
    },
    {
      key: 'hasScheduleRecord',
      label: 'Has schedule record',
      hint: 'Routes with usable departure or operating-day information.',
    },
  ];

  return (
    <fieldset className="mt-4 border-t border-slate-100 pt-4">
      <legend className="sr-only">Result filters</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {items.map((item) => (
          <label
            key={item.key}
            title={item.hint}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600"
          >
            <input
              type="checkbox"
              checked={filters[item.key]}
              onChange={(event) =>
                onChange({ ...filters, [item.key]: event.target.checked })
              }
              className="h-4 w-4 accent-teal-700"
            />
            {item.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function RoutesPage({ onOpenChatbotWithQuestion }: RoutesPageProps) {
  const [initialQuery] = useState<RouteSearchQuery | null>(() =>
    routeQueryFromSearch(window.location.search)
  );
  const [initialRouteKey] = useState<string | null>(() =>
    routeDetailFromSearch(window.location.search)
  );
  const [routeKey, setRouteKey] = useState<string | null>(initialRouteKey);
  const [originId, setOriginId] = useState(initialQuery?.originId ?? '');
  const [destinationId, setDestinationId] = useState(initialQuery?.destinationId ?? '');
  const [transportationTypeId, setTransportationTypeId] = useState(
    initialQuery?.transportationTypeId ?? 'all'
  );
  const [filters, setFilters] = useState<RouteSearchFilters>(
    initialQuery?.filters ?? DEFAULT_FILTERS
  );

  const [phase, setPhase] = useState<SearchPhase>('idle');
  const [result, setResult] = useState<RouteSearchResult | null>(null);
  const [errors, setErrors] = useState<SearchValidationError[]>([]);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [submittedQuery, setSubmittedQuery] = useState<RouteSearchQuery | null>(
    null
  );

  const timerRef = useRef<number | null>(null);
  const resultsRef = useRef<HTMLHeadingElement | null>(null);
  const detailHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const focusResultsOnPopRef = useRef(false);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const draftQuery = useMemo<RouteSearchQuery>(
    () => ({
      originId,
      destinationId,
      transportationTypeId,
      filters,
    }),
    [originId, destinationId, transportationTypeId, filters]
  );

  const duplicateSearch =
    phase === 'ready' &&
    submittedQuery !== null &&
    queriesEqual(draftQuery, submittedQuery);

  const filtersChanged =
    phase === 'ready' &&
    submittedQuery !== null &&
    !queriesEqual(draftQuery, submittedQuery);

  const errorFor = (field: string) =>
    errors.find((error) => error.field === field)?.message;

  const executeSearch = (
    query: RouteSearchQuery,
    urlMode: 'initial' | 'push' | 'none' = 'push'
  ) => {
    if (phase === 'loading') return;
    if (
      submittedQuery !== null &&
      phase === 'ready' &&
      queriesEqual(query, submittedQuery)
    ) {
      return; // duplicate search prevention
    }

    const validation = validateRouteQuery(query);
    if (!validation.ok) {
      setErrors(validation.errors);
      setResult(null);
      setPhase('invalid');
      return;
    }

    setErrors([]);
    setFatalError(null);
    setPhase('loading');

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      try {
        const outcome = searchRoutes(query);
        if (outcome.status === 'invalid') {
          setErrors(outcome.errors);
          setPhase('invalid');
          return;
        }
        setResult(outcome.result);
        setSubmittedQuery(query);
        setPhase('ready');
        const nextSearch =
          urlMode === 'initial'
            ? routeQueryToSearch(query, initialRouteKey)
            : routeQueryToSearch(query);
        if (urlMode !== 'none' && window.location.search !== nextSearch) {
          const url = `${window.location.pathname}${nextSearch}`;
          if (urlMode === 'initial') {
            window.history.replaceState({ routeQuery: query }, '', url);
          } else {
            setRouteKey(null);
            window.history.pushState({ routeQuery: query }, '', url);
          }
        }
        window.requestAnimationFrame(() => resultsRef.current?.focus());
      } catch {
        setFatalError(
          'The route search could not be completed. The dataset may have failed to load.'
        );
        setPhase('error');
      }
    }, 320);
  };

  const handleSearch = () => executeSearch(draftQuery);

  const executeSearchRef = useRef(executeSearch);
  executeSearchRef.current = executeSearch;

  useEffect(() => {
    if (initialQuery && initialQuery.originId && initialQuery.destinationId) {
      executeSearchRef.current(initialQuery, 'initial');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const query = routeQueryFromSearch(window.location.search);
      setRouteKey(routeDetailFromSearch(window.location.search));
      if (focusResultsOnPopRef.current) {
        focusResultsOnPopRef.current = false;
        window.requestAnimationFrame(() => {
          resultsRef.current?.scrollIntoView({ block: 'start' });
          resultsRef.current?.focus({ preventScroll: true });
        });
      }
      if (!query) {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        setOriginId('');
        setDestinationId('');
        setTransportationTypeId('all');
        setFilters(DEFAULT_FILTERS);
        setErrors([]);
        setFatalError(null);
        setResult(null);
        setSubmittedQuery(null);
        setPhase('idle');
        return;
      }
      setOriginId(query.originId);
      setDestinationId(query.destinationId);
      setTransportationTypeId(query.transportationTypeId);
      setFilters(query.filters);
      if (query.originId && query.destinationId) {
        executeSearchRef.current(query, 'none');
      } else {
        setErrors([]);
        setResult(null);
        setSubmittedQuery(null);
        setPhase('idle');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwap = () => {
    setOriginId(destinationId);
    setDestinationId(originId);
  };

  const handleClear = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setOriginId('');
    setDestinationId('');
    setTransportationTypeId('all');
    setFilters(DEFAULT_FILTERS);
    setErrors([]);
    setFatalError(null);
    setResult(null);
    setSubmittedQuery(null);
    setRouteKey(null);
    setPhase('idle');
    if (window.location.search) {
      window.history.pushState({}, '', window.location.pathname);
    }
  };

  const openRouteDetail = (key: string) => {
    setRouteKey(key);
    const search = setRouteDetailInSearch(window.location.search, key);
    window.history.pushState(
      { routeDetail: key },
      '',
      `${window.location.pathname}${search}`
    );
    window.requestAnimationFrame(() => {
      detailHeadingRef.current?.scrollIntoView({ block: 'start' });
      detailHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  const closeRouteDetail = () => {
    setRouteKey(null);
    const search = setRouteDetailInSearch(window.location.search, null);
    if (window.history.state?.routeDetail) {
      focusResultsOnPopRef.current = true;
      window.history.back();
      return;
    }
    window.history.replaceState(
      { routeQuery: submittedQuery },
      '',
      `${window.location.pathname}${search}`
    );
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ block: 'start' });
      resultsRef.current?.focus({ preventScroll: true });
    });
  };

  const clearFiltersAndSearch = () => {
    setFilters(DEFAULT_FILTERS);
    setTransportationTypeId('all');
    executeSearch({
      ...draftQuery,
      transportationTypeId: 'all',
      filters: DEFAULT_FILTERS,
    });
  };

  const quickPick = (origin: string, destination: string) => {
    if (phase === 'loading') return;
    setOriginId(origin);
    setDestinationId(destination);
    executeSearch({ ...draftQuery, originId: origin, destinationId: destination });
  };

  const loadCorridor = (option: RouteOption) => {
    if (phase === 'loading') return;
    setOriginId(option.fromMunicipalityId);
    setDestinationId(option.toMunicipalityId);
    executeSearch({
      ...draftQuery,
      originId: option.fromMunicipalityId,
      destinationId: option.toMunicipalityId,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const browseCorridors = useMemo(() => getDocumentedCorridors(), []);
  const interMunicipalCorridors = browseCorridors.filter(
    (option) => option.fromMunicipalityId !== option.toMunicipalityId
  );

  const chatbotQuestion =
    result && result.query.originId && result.query.destinationId
      ? `How can I travel from ${municipalityName(result.query.originId)} to ${municipalityName(result.query.destinationId)}?`
      : null;

  const hasResults =
    result !== null && (result.direct.length > 0 || result.transfers.length > 0);

  const detailOption =
    result && routeKey
      ? result.direct.find((option) => option.key === routeKey) ?? null
      : null;
  const detailJourney =
    result && routeKey
      ? result.transfers.find((journey) => journey.id === routeKey) ?? null
      : null;
  const hasRouteDetail = Boolean(detailOption || detailJourney);
  const routeDetailNotFound =
    routeKey !== null && phase === 'ready' && result !== null && !hasRouteDetail;

  const availableModes = result
    ? Array.from(
        new Set(
          [
            ...result.direct.map((option) => option.transportType.type_name),
            ...result.transfers.flatMap((journey) => [
              journey.leg1.transportType.type_name,
              journey.leg2.transportType.type_name,
            ]),
          ].filter(Boolean)
        )
      )
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] text-teal-700 uppercase">
            Route Finder
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-sky-950">
            Find a documented way across Antique
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Choose two of the 18 municipalities. The finder matches recorded
            corridors, shows each verification dimension separately, and labels
            missing fares, schedules, distances and travel times as{' '}
            <em>not recorded</em>. It never invents a connection.
          </p>
        </div>
        {chatbotQuestion && (
          <button
            type="button"
            onClick={() => onOpenChatbotWithQuestion(chatbotQuestion)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Ask the chatbot about this journey
          </button>
        )}
      </div>

      <section
        aria-label="Route search"
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)]">
          <MunicipalityCombobox
            id="route-origin"
            label="From"
            placeholder="Type a municipality name"
            value={originId}
            onChange={setOriginId}
            options={municipalities}
            invalid={Boolean(errorFor('originId'))}
            error={errorFor('originId')}
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap origin and destination municipalities"
              title="Swap origin and destination"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sky-900 transition-colors hover:border-teal-500 hover:bg-teal-50"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <MunicipalityCombobox
            id="route-destination"
            label="To"
            placeholder="Type a municipality name"
            value={destinationId}
            onChange={setDestinationId}
            options={municipalities}
            invalid={Boolean(errorFor('destinationId'))}
            error={errorFor('destinationId')}
          />
        </div>

        <div className="mt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Transportation type
          </p>
          <div
            role="group"
            aria-label="Transportation type"
            className="mt-2 flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              aria-pressed={transportationTypeId === 'all'}
              onClick={() => setTransportationTypeId('all')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                transportationTypeId === 'all'
                  ? 'border-sky-950 bg-sky-950 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-600 hover:text-teal-700'
              }`}
            >
              All modes
            </button>
            {typeOptions.map((type) => {
              const disabled = type.routeCount === 0;
              const active = transportationTypeId === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  title={
                    disabled
                      ? `No route records for ${type.name}`
                      : `${type.routeCount} recorded route(s)`
                  }
                  onClick={() => setTransportationTypeId(type.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    disabled
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : active
                        ? 'cursor-pointer border-sky-950 bg-sky-950 text-white'
                        : 'cursor-pointer border-slate-200 bg-white text-slate-600 hover:border-teal-600 hover:text-teal-700'
                  }`}
                >
                  <TransportTypeIcon iconKey={type.iconKey} className="h-3.5 w-3.5" />
                  {type.name}
                  <span
                    className={`text-[10px] font-normal ${
                      active ? 'text-sky-200' : 'text-slate-400'
                    }`}
                  >
                    {type.routeCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <FiltersPanel filters={filters} onChange={setFilters} />

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleSearch}
            disabled={phase === 'loading' || duplicateSearch}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {phase === 'loading' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            {phase === 'loading'
              ? 'Searching…'
              : duplicateSearch
                ? 'Results shown'
                : 'Search routes'}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:border-slate-300 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Clear search
          </button>

          {filtersChanged && (
            <span className="text-xs font-medium text-amber-800">
              Search settings changed — search again to apply.
            </span>
          )}
        </div>

        {phase === 'idle' && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[11px] font-semibold text-slate-500">
              Try:
            </span>
            {QUICK_PICKS.map((pick) => (
              <button
                key={pick.label}
                type="button"
                onClick={() => quickPick(pick.originId, pick.destinationId)}
                className="cursor-pointer text-[11.5px] font-semibold text-teal-700 underline decoration-teal-300 underline-offset-2 hover:text-teal-800"
              >
                {pick.label}
              </button>
            ))}
          </div>
        )}

        {errors.length > 0 && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
          >
            <ul className="list-inside list-disc space-y-0.5">
              {errors.map((error) => (
                <li key={`${error.code}-${error.field}`}>{error.message}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section
        aria-label="Route results"
        aria-live="polite"
        aria-busy={phase === 'loading'}
        className="mt-8"
      >
        {phase === 'idle' && (
          <EmptyPanel title="Select an origin and destination">
            The finder only matches corridors that exist in the dataset. If no
            record connects two towns, it says so instead of inventing a route,
            fare or departure time.
          </EmptyPanel>
        )}

        {phase === 'loading' && <ResultsSkeleton />}

        {phase === 'error' && (
          <EmptyPanel
            title="Route search failed"
            action={
              <button
                type="button"
                onClick={handleSearch}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-950"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Try again
              </button>
            }
          >
            {fatalError}
          </EmptyPanel>
        )}

        {phase === 'invalid' && (
          <EmptyPanel title="Check the search fields">
            Fix the highlighted fields above. Origin and destination must be two
            different municipalities among the 18 in Antique.
          </EmptyPanel>
        )}

        {phase === 'ready' && result && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2
                ref={resultsRef}
                tabIndex={-1}
                className="scroll-mt-24 font-display text-xl font-bold text-sky-950 outline-none"
              >
                {municipalityName(result.query.originId)} →{' '}
                {municipalityName(result.query.destinationId)}
              </h2>
              <p className="text-xs text-slate-500">
                {result.direct.length} direct · {result.transfers.length}{' '}
                connecting
                {result.meta.hiddenByFilters > 0
                  ? ` · ${result.meta.hiddenByFilters} hidden by filters`
                  : ''}
              </p>
            </div>

            {availableModes.length > 0 && (
              <p className="-mt-1 text-xs text-slate-500">
                Recorded modes:{' '}
                <span className="font-semibold text-slate-700">
                  {availableModes.join(', ')}
                </span>
              </p>
            )}

            {result.notices.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                {result.notices.map((notice) => (
                  <li key={notice} className="flex gap-1.5">
                    <Info className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
                    <span>{notice}</span>
                  </li>
                ))}
              </ul>
            )}

            {routeDetailNotFound && (
              <p className="mb-3 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <Info className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
                The linked route was not found in these results. Showing the
                full result list instead.
              </p>
            )}

            {hasResults ? (
              hasRouteDetail ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      ref={detailHeadingRef}
                      tabIndex={-1}
                      className="flex scroll-mt-24 items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase outline-none"
                    >
                      Route detail
                    </h3>
                    <button
                      type="button"
                      onClick={closeRouteDetail}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Show all results
                    </button>
                  </div>
                  {detailOption && (
                    <RouteOptionCard
                      option={detailOption}
                      onAskChatbot={onOpenChatbotWithQuestion}
                    />
                  )}
                  {detailJourney && (
                    <TransferJourneyCard
                      journey={detailJourney}
                      onAskChatbot={onOpenChatbotWithQuestion}
                    />
                  )}
                  <p className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                    This link keeps the original search and this result. Share
                    the page URL to open the same route again.
                  </p>
                </div>
              ) : (
              <>
                {result.direct.length > 0 && (
                  <div>
                    <h3 className="mb-2 flex items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase">
                      Direct routes ({result.direct.length})
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </h3>
                    <div className="space-y-3">
                      {result.direct.map((option, index) => (
                        <RouteOptionCard
                          key={option.key}
                          option={option}
                          alternative={index > 0}
                          onAskChatbot={onOpenChatbotWithQuestion}
                          onOpenDetail={openRouteDetail}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {result.direct.length === 0 && result.transfers.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                    <Info className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
                    No direct corridor is recorded. The connecting journeys
                    below use two recorded legs.
                  </p>
                )}

                {result.transfers.length > 0 && (
                  <div>
                    <h3 className="mb-2 mt-4 flex items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase">
                      Connecting routes ({result.transfers.length})
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </h3>
                    <div className="space-y-3">
                      {result.transfers.map((journey) => (
                        <TransferJourneyCard
                          key={journey.id}
                          journey={journey}
                          onAskChatbot={onOpenChatbotWithQuestion}
                          onOpenDetail={openRouteDetail}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <p className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                  Fares, schedules, distances and durations appear only when they
                  exist in the dataset. “Not recorded” means nobody has collected
                  that value yet — it is not an estimate.
                </p>
              </>
              )
            ) : (
              <EmptyPanel
                title={
                  result.meta.hiddenByFilters > 0
                    ? 'No results match these filters'
                    : 'No documented route found'
                }
                action={
                  result.meta.hiddenByFilters > 0 ? (
                    <button
                      type="button"
                      onClick={clearFiltersAndSearch}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-950"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear filters and search again
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChatbotWithQuestion(
                          `How can I travel from ${municipalityName(
                            result.query.originId
                          )} to ${municipalityName(
                            result.query.destinationId
                          )}?`
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                    >
                      <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Ask the chatbot for guidance
                    </button>
                  )
                }
              >
                {result.meta.hiddenByFilters > 0 ? (
                  <>
                    {result.meta.hiddenByFilters} documented option(s) exist for{' '}
                    {municipalityName(result.query.originId)} →{' '}
                    {municipalityName(result.query.destinationId)} but were
                    removed by the selected transportation type or filters.
                  </>
                ) : (
                  <>
                    No corridor record connects{' '}
                    <strong>{municipalityName(result.query.originId)}</strong> and{' '}
                    <strong>{municipalityName(result.query.destinationId)}</strong>.
                    This does not prove travel is impossible — the dataset is
                    incomplete. Many trips connect through hubs such as San Jose
                    de Buenavista or Culasi. Verify locally before travelling.
                  </>
                )}
              </EmptyPanel>
            )}
          </div>
        )}
      </section>

      {interMunicipalCorridors.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-8">
          <h2 className="font-display text-lg font-bold text-sky-950">
            Browse documented corridors
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Jump straight to a recorded corridor. Each chip is a real route
            record, not a suggestion.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {interMunicipalCorridors.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => loadCorridor(option)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-700"
              >
                <TransportTypeIcon
                  iconKey={option.transportType.icon_key}
                  className="h-3.5 w-3.5 text-teal-700"
                />
                {option.origin.municipality_name} →{' '}
                {option.destination.municipality_name}
                <span className="font-normal text-slate-400">
                  · {option.transportType.type_name}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {interMunicipalCorridors.length} inter-municipality corridors are
            recorded. The Culasi local crossing to Mararison Island is listed on
            the Transportation page.
          </p>
        </section>
      )}

      <p className="mt-6 flex items-center gap-1.5 text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
        Every result is a recorded dataset entry. Verification dimensions are
        independent: a verified corridor does not imply a verified fare,
        schedule or boarding point.
      </p>
    </div>
  );
}
