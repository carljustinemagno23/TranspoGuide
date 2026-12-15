import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  CircleAlert,
  Compass,
  Info,
  Landmark,
  Map as MapIcon,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  getMapRoutes,
  getMapRouteRequestResult,
  getMapRouteVisual,
  getMapSummary,
  getMapTerminals,
  getMapTransferVisual,
  getMunicipalityLabelPoint,
  getSupportedTransportModes,
  getUnsupportedTransportModes,
  mapGeoMetadata,
  searchMapLocations,
  type MapRouteRequest,
  type MapRouteRequestResult,
  type MapSearchResult,
} from '../services/mapService';
import type { RouteOption, TransferJourney } from '../services/routeFinderService';
import { MapCanvas, type MapFocus } from '../components/map/MapCanvas';
import { MapDetails, type MapSelection } from '../components/map/MapDetails';
import { TransportTypeIcon } from '../components/route-finder/TransportTypeIcon';
import { modeColor } from '../components/map/mapIcons';
import './map.css';

interface MapPageProps {
  request: MapRouteRequest | null;
  onClearRequest: () => void;
  onOpenRouteFinder: (option: RouteOption) => void;
  onAskChatbot: (question: string) => void;
}

const modes = getSupportedTransportModes();
const unsupportedModes = getUnsupportedTransportModes();
const summary = getMapSummary();

function municipalityPoint(municipalityId: string): [number, number] | null {
  const point = getMunicipalityLabelPoint(municipalityId);
  return point ? [point.latitude, point.longitude] : null;
}

function boundsForPoints(
  points: Array<[number, number]>
): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  const lats = points.map((point) => point[0]);
  const lngs = points.map((point) => point[1]);
  const latSpan = Math.max(...lats) - Math.min(...lats);
  const lngSpan = Math.max(...lngs) - Math.min(...lngs);
  // A zero-area box (for example the Culasi local crossing, where both ends
  // share one municipality label point) must not be handed to fitBounds.
  if (Math.max(latSpan, lngSpan) < 0.02) return null;
  return [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ];
}

function RouteRequestPanel({
  result,
  request,
  selectedRoute,
  selectedJourney,
  onSelectRoute,
  onSelectJourney,
  onClear,
}: {
  result: MapRouteRequestResult;
  request: MapRouteRequest;
  selectedRoute: RouteOption | null;
  selectedJourney: TransferJourney | null;
  onSelectRoute: (option: RouteOption) => void;
  onSelectJourney: (journey: TransferJourney) => void;
  onClear: () => void;
}) {
  const total = result.direct.length + result.transfers.length;
  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-sky-700 uppercase">
            Opened from Route Finder
          </p>
          <h2 className="mt-0.5 font-display text-sm font-bold text-sky-950">
            {result.origin?.municipality_name ?? request.originId} →{' '}
            {result.destination?.municipality_name ?? request.destinationId}
          </h2>
          <p className="text-[10px] text-slate-600">
            {total} recorded option{total === 1 ? '' : 's'} in the dataset
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-md border border-sky-200 bg-white text-slate-500 hover:bg-sky-50"
          aria-label="Clear Route Finder hand-off"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {total === 0 ? (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
          No supported-mode route record exists for this hand-off. The map does
          not invent a route.
        </p>
      ) : (
        <div className="mt-2.5 space-y-1.5">
          {result.direct.map((option) => {
            const active = selectedRoute?.key === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => onSelectRoute(option)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] ${
                  active
                    ? 'border-sky-800 bg-white text-sky-950'
                    : 'border-sky-200 bg-white/70 text-slate-700 hover:border-sky-500'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <TransportTypeIcon
                    iconKey={option.transportType.icon_key}
                    className="h-3.5 w-3.5 flex-none text-teal-700"
                  />
                  <span className="truncate">
                    Direct · {option.transportType.type_name}
                  </span>
                </span>
                <span className="flex-none font-mono text-[9px] text-slate-400">
                  {option.route.route_id}
                </span>
              </button>
            );
          })}
          {result.transfers.map((journey) => {
            const active = selectedJourney?.id === journey.id;
            return (
              <button
                key={journey.id}
                type="button"
                onClick={() => onSelectJourney(journey)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] ${
                  active
                    ? 'border-sky-800 bg-white text-sky-950'
                    : 'border-sky-200 bg-white/70 text-slate-700 hover:border-sky-500'
                }`}
              >
                <span className="truncate">
                  Connecting via {journey.transferMunicipality.municipality_name}
                </span>
                <span className="flex-none font-mono text-[9px] text-slate-400">
                  2 legs
                </span>
              </button>
            );
          })}
        </div>
      )}

      {result.notices.length > 0 && (
        <ul className="mt-2 space-y-1 text-[10px] leading-relaxed text-amber-900">
          {result.notices.map((notice) => (
            <li key={notice}>· {notice}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MapLegend({ selectedModeId }: { selectedModeId: string }) {
  const [open, setOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px)').matches
  );
  const visibleModes = modes.filter(
    (mode) => selectedModeId === 'all' || mode.id === selectedModeId
  );
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="absolute left-3 top-3 z-[520] w-[186px] max-w-[calc(100%-4rem)] rounded-xl border border-slate-200 bg-white/95 shadow-sm backdrop-blur-sm"
    >
      <summary className="cursor-pointer px-2.5 py-2 text-[10px] font-bold tracking-[0.12em] text-slate-600 uppercase select-none">
        Map legend
      </summary>
      <div className="max-h-[42vh] space-y-2 overflow-y-auto border-t border-slate-100 px-2.5 py-2 text-[10px] text-slate-600">
        <div>
          <p className="font-semibold text-slate-700">Municipality areas</p>
          <ul className="mt-1 space-y-1">
            {[
              ['Southern Antique', '#0f766e'],
              ['Central Antique', '#4338ca'],
              ['Northern Antique', '#b45309'],
              ['Island Municipality', '#0369a1'],
            ].map(([label, color]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-3.5 rounded-sm border border-slate-300"
                  style={{ backgroundColor: `${color}33` }}
                  aria-hidden="true"
                />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-slate-700">Supported modes</p>
          <ul className="mt-1 space-y-1">
            {visibleModes.map((mode) => (
              <li key={mode.id} className="flex items-center gap-1.5">
                <span
                  className="grid h-4 w-4 place-items-center rounded-full border border-white text-white shadow-sm"
                  style={{ backgroundColor: modeColor(mode.iconKey) }}
                  aria-hidden="true"
                >
                  <TransportTypeIcon
                    iconKey={mode.iconKey}
                    className="h-2.5 w-2.5"
                  />
                </span>
                {mode.name}
              </li>
            ))}
          </ul>
          {unsupportedModes.length > 0 && (
            <p className="mt-1.5 text-[9px] leading-relaxed text-slate-400">
              Not shown: {unsupportedModes.map((mode) => mode.name).join(', ')} —
              no verified corridor record.
            </p>
          )}
        </div>
        <div>
          <p className="font-semibold text-slate-700">Route marks</p>
          <ul className="mt-1 space-y-1">
            <li className="flex items-center gap-1.5">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-teal-700 text-[8px] font-bold text-white">
                A
              </span>
              Origin
            </li>
            <li className="flex items-center gap-1.5">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-sky-700 text-[8px] font-bold text-white">
                B
              </span>
              Destination
            </li>
            <li className="flex items-center gap-1.5">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-amber-600 text-[8px] font-bold text-white">
                T
              </span>
              Transfer
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-dashed border-amber-500 bg-white" />
              Approx. terminal point
            </li>
          </ul>
        </div>
        <p className="border-t border-slate-100 pt-1.5 text-[9px] leading-relaxed text-slate-400">
          No route line is drawn unless the dataset contains recorded geometry.
        </p>
      </div>
    </details>
  );
}

export function MapPage({
  request,
  onClearRequest,
  onOpenRouteFinder,
  onAskChatbot,
}: MapPageProps) {
  const [selection, setSelection] = useState<MapSelection>(null);
  const [selectedModeId, setSelectedModeId] = useState<string>('all');
  const [showPendingTerminals, setShowPendingTerminals] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [requestResult, setRequestResult] =
    useState<MapRouteRequestResult | null>(null);
  const focusToken = useRef(0);
  const handledRequest = useRef<string | null>(null);

  const activeModeIds = useMemo(() => {
    const ids = modes.map((mode) => mode.id);
    return new Set(selectedModeId === 'all' ? ids : [selectedModeId]);
  }, [selectedModeId]);

  const terminals = useMemo(
    () =>
      getMapTerminals({
        includePending: showPendingTerminals,
        transportationTypeId:
          selectedModeId === 'all' ? undefined : selectedModeId,
      }),
    [selectedModeId, showPendingTerminals]
  );

  const routes = useMemo(
    () =>
      getMapRoutes(selectedModeId === 'all' ? undefined : selectedModeId),
    [selectedModeId]
  );

  const searchResults = useMemo(
    () => (searchQuery.trim().length >= 2 ? searchMapLocations(searchQuery) : []),
    [searchQuery]
  );

  const selectedRoute =
    selection?.kind === 'route' ? selection.option : null;
  const selectedJourney =
    selection?.kind === 'transfer' ? selection.journey : null;
  const selectedMunicipalityId =
    selection?.kind === 'municipality'
      ? selection.municipalityId
      : selection?.kind === 'landmark'
        ? selection.municipalityId
        : null;
  const selectedTerminalId =
    selection?.kind === 'terminal' ? selection.terminalId : null;

  const pushFocus = (next: Omit<MapFocus, 'token'>) => {
    focusToken.current += 1;
    setFocus({ ...next, token: focusToken.current });
  };

  const focusMunicipality = (municipalityId: string) => {
    const point = municipalityPoint(municipalityId);
    if (point) pushFocus({ point, zoom: 11 });
  };

  const focusPoints = (points: Array<[number, number]>) => {
    const bounds = boundsForPoints(points);
    if (bounds) {
      pushFocus({ bounds });
      return;
    }
    if (points.length > 0) pushFocus({ point: points[0], zoom: 12 });
  };

  const focusRoute = (option: RouteOption) => {
    focusPoints(
      [
        municipalityPoint(option.origin.municipality_id),
        municipalityPoint(option.destination.municipality_id),
      ].filter((point): point is [number, number] => point !== null)
    );
  };

  const focusJourney = (journey: TransferJourney) => {
    focusPoints(
      [
        municipalityPoint(journey.leg1.origin.municipality_id),
        municipalityPoint(journey.transferMunicipality.municipality_id),
        municipalityPoint(journey.leg2.destination.municipality_id),
      ].filter((point): point is [number, number] => point !== null)
    );
  };

  const selectMunicipality = (municipalityId: string) => {
    setSelection({ kind: 'municipality', municipalityId });
    focusMunicipality(municipalityId);
  };

  const selectTerminal = (terminalId: string) => {
    const terminal = getMapTerminals({ includePending: true }).find(
      (entry) => entry.terminal.terminal_id === terminalId
    );
    setSelection({ kind: 'terminal', terminalId });
    if (terminal) {
      pushFocus({
        point: [
          terminal.displayPoint.latitude,
          terminal.displayPoint.longitude,
        ],
        zoom: terminal.locationPrecision === 'exact' ? 14 : 11,
      });
    }
  };

  const selectLandmark = (municipalityId: string, label: string) => {
    setSelection({ kind: 'landmark', municipalityId, label });
    focusMunicipality(municipalityId);
  };

  const selectRoute = (option: RouteOption) => {
    setSelection({ kind: 'route', option });
    focusRoute(option);
  };

  const selectJourney = (journey: TransferJourney) => {
    setSelection({ kind: 'transfer', journey });
    focusJourney(journey);
  };

  useEffect(() => {
    if (!request) {
      setRequestResult(null);
      handledRequest.current = null;
      return;
    }
    const key = JSON.stringify(request);
    if (handledRequest.current === key) return;
    handledRequest.current = key;

    const result = getMapRouteRequestResult(request);
    setRequestResult(result);
    if (result.selectedJourney) {
      setSelection({ kind: 'transfer', journey: result.selectedJourney });
      focusJourney(result.selectedJourney);
      return;
    }
    if (result.selectedRoute) {
      setSelection({ kind: 'route', option: result.selectedRoute });
      focusRoute(result.selectedRoute);
      return;
    }
    const points = [
      result.origin ? municipalityPoint(result.origin.municipality_id) : null,
      result.destination
        ? municipalityPoint(result.destination.municipality_id)
        : null,
    ].filter((point): point is [number, number] => point !== null);
    focusPoints(points);
  }, [request]);

  const handleSearchResult = (result: MapSearchResult) => {
    setSearchOpen(false);
    setSearchQuery(result.label);
    if (result.kind === 'municipality') {
      selectMunicipality(result.municipalityIds[0]);
      return;
    }
    if (result.kind === 'terminal') {
      selectTerminal(result.id.replace('terminal:', ''));
      return;
    }
    if (result.kind === 'landmark') {
      selectLandmark(result.municipalityIds[0], result.label);
      return;
    }
    const route = routes.find(
      (option) => option.route.route_id === result.routeId
    );
    if (route) {
      selectRoute(route);
      return;
    }
    const points = result.municipalityIds
      .map(municipalityPoint)
      .filter((point): point is [number, number] => point !== null);
    focusPoints(points);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] text-teal-700 uppercase">
            Interactive map
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-sky-950">
            Antique transportation map
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
            All 18 municipalities on an OpenStreetMap boundary base. Supported
            modes, verified terminal records and documented routes come from the
            transportation dataset. Missing coordinates and route geometry are
            disclosed — never invented.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">
            {summary.municipalities} municipalities
          </span>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-sky-900">
            {summary.supportedModes} supported modes
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {summary.productionRoutes} supported-mode route records
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {summary.verifiedTerminalRecords} verified terminal records
          </span>
        </div>
      </header>

      <section
        aria-label="Map search and filters"
        className="mt-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="relative w-full max-w-xl">
            <label
              htmlFor="map-search"
              className="block text-[11px] font-semibold text-slate-600"
            >
              Search municipalities, terminals, landmarks or routes
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="map-search"
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                placeholder="e.g. Culasi, Lipata Port, Malalison, Sibalom route"
                autoComplete="off"
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label="Clear map search"
                  className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full z-[600] mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                {searchResults.length > 0 ? (
                  <ul className="space-y-0.5">
                    {searchResults.map((result) => (
                      <li key={result.id}>
                        <button
                          type="button"
                          onClick={() => handleSearchResult(result)}
                          className="flex w-full cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-teal-50"
                        >
                          <span className="mt-0.5 text-teal-700">
                            {result.kind === 'municipality' ? (
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : result.kind === 'terminal' ? (
                              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : result.kind === 'landmark' ? (
                              <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-slate-800">
                              {result.label}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {result.subtitle}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-2.5 py-3 text-xs text-slate-500">
                    No recorded municipality, terminal, landmark or route matches
                    “{searchQuery}”.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Transportation mode
              </p>
              <div
                role="group"
                aria-label="Filter transportation modes"
                className="mt-1.5 flex flex-wrap gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={selectedModeId === 'all'}
                  onClick={() => setSelectedModeId('all')}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                    selectedModeId === 'all'
                      ? 'border-sky-950 bg-sky-950 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-teal-600'
                  }`}
                >
                  All supported
                </button>
                {modes.map((mode) => {
                  const active = selectedModeId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedModeId(mode.id)}
                      title={`${mode.verifiedRoutes} verified corridor record(s) · ${mode.productionRoutes} production route(s)`}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                        active
                          ? 'border-sky-950 bg-sky-950 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-teal-600'
                      }`}
                    >
                      <span
                        className="grid h-4 w-4 place-items-center rounded-full text-white"
                        style={{ backgroundColor: modeColor(mode.iconKey) }}
                        aria-hidden="true"
                      >
                        <TransportTypeIcon
                          iconKey={mode.iconKey}
                          className="h-2.5 w-2.5"
                        />
                      </span>
                      {mode.name}
                      <span className="font-normal opacity-70">
                        {mode.verifiedRoutes}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[10px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={showPendingTerminals}
                onChange={(event) =>
                  setShowPendingTerminals(event.target.checked)
                }
                className="h-3.5 w-3.5 accent-teal-700"
              />
              Show pending terminal records
            </label>
          </div>
        </div>

        {unsupportedModes.length > 0 && (
          <p className="mt-2.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
            <Info className="mt-0.5 h-3 w-3 flex-none" aria-hidden="true" />
            Modes without a verified production corridor are not shown as map
            categories:{' '}
            {unsupportedModes
              .map((mode) => `${mode.name} (${mode.reason.toLowerCase()})`)
              .join(' ')}
          </p>
        )}
      </section>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section
          aria-label="Interactive Antique map"
          className="relative min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <MapCanvas
            modeIds={activeModeIds}
            selectedMunicipalityId={selectedMunicipalityId}
            selectedTerminalId={selectedTerminalId}
            selectedRoute={selectedRoute}
            selectedJourney={selectedJourney}
            routeVisual={
              selectedRoute ? getMapRouteVisual(selectedRoute) : null
            }
            transferVisual={
              selectedJourney ? getMapTransferVisual(selectedJourney) : null
            }
            terminals={terminals}
            showPendingTerminals={showPendingTerminals}
            focus={focus}
            onSelectMunicipality={selectMunicipality}
            onSelectTerminal={selectTerminal}
          />
          <MapLegend selectedModeId={selectedModeId} />
        </section>

        <aside className="min-w-0 space-y-4">
          {request && requestResult && (
            <RouteRequestPanel
              result={requestResult}
              request={request}
              selectedRoute={selectedRoute}
              selectedJourney={selectedJourney}
              onSelectRoute={selectRoute}
              onSelectJourney={selectJourney}
              onClear={onClearRequest}
            />
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <MapDetails
              selection={selection}
              onSelectMunicipality={selectMunicipality}
              onSelectTerminal={selectTerminal}
              onClearSelection={() => setSelection(null)}
              onOpenRouteFinder={onOpenRouteFinder}
              onAskChatbot={onAskChatbot}
            />
          </div>

          <details open className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="cursor-pointer px-4 py-3 font-display text-sm font-bold text-sky-950 select-none">
              Documented routes ({routes.length})
            </summary>
            <div className="max-h-72 space-y-1 overflow-y-auto border-t border-slate-100 p-2">
              {routes.map((option) => {
                const active = selectedRoute?.key === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => selectRoute(option)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] ${
                      active
                        ? 'border-sky-800 bg-sky-50 text-sky-950'
                        : 'border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <TransportTypeIcon
                        iconKey={option.transportType.icon_key}
                        className="h-3.5 w-3.5 flex-none text-teal-700"
                      />
                      <span className="truncate">
                        {option.origin.municipality_name} →{' '}
                        {option.destination.municipality_name}
                      </span>
                    </span>
                    <span className="flex-none text-[9px] text-slate-400">
                      {option.transportType.type_name}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="flex items-start gap-1.5 border-t border-slate-100 px-3 py-2 text-[9px] leading-relaxed text-slate-500">
              <Info className="mt-0.5 h-3 w-3 flex-none" aria-hidden="true" />
              Each row is a production route record. Selecting one highlights
              origin, destination and recorded stops; it does not add geometry.
            </p>
          </details>

          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 text-[10px] leading-relaxed text-slate-500 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] text-slate-500 uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Geographic data &amp; tiles
            </h2>
            <p className="mt-1.5">
              Boundaries and municipality label points:{' '}
              <a
                href={mapGeoMetadata.source_url}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-sky-800 underline decoration-sky-300 underline-offset-2"
              >
                OpenStreetMap
              </a>{' '}
              · {mapGeoMetadata.license}. Snapshot{' '}
              {mapGeoMetadata.fetched_on}; simplified at{' '}
              {mapGeoMetadata.simplification_tolerance_deg}° for display.
            </p>
            <p className="mt-1.5">
              Base tiles: OSM standard tile service, attribution shown on the
              map. This lightweight public map is for low-volume use; a
              high-traffic deployment must use a tile provider or self-hosted
              tiles. See <code>docs/MAP.md</code>.
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-amber-900">
              <CircleAlert className="mt-0.5 h-3 w-3 flex-none" aria-hidden="true" />
              {summary.terminalsWithExactCoordinates} of{' '}
              {summary.terminalRecords} supported-mode terminal records have
              exact coordinates; {summary.routesWithGeometry} of{' '}
              {summary.productionRoutes} routes have recorded geometry.
            </p>
          </section>
        </aside>
      </div>

      <p className="mt-5 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
        <MapIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-teal-700" aria-hidden="true" />
        Map selection never creates a record. Municipality areas come from OSM;
        terminals, routes, boarding points, stops and landmarks are shown only
        from the transportation dataset, with missing coordinates and geometry
        labelled explicitly.
      </p>
    </div>
  );
}
