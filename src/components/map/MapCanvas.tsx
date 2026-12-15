import { useEffect, useRef, useState } from 'react';
import {
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  ScaleControl,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  MUNICIPALITY_BOUNDARIES,
  mapBounds,
  type MapBounds,
  type MapPoint,
  type MapRouteVisual,
  type MapTerminal,
  type MapTransferVisual,
  type MunicipalityBoundaryFeature,
} from '../../services/mapService';
import type { RouteOption, TransferJourney } from '../../services/routeFinderService';
import {
  createEndpointMarkerIcon,
  createMunicipalityMarkerIcon,
  createTransportMarkerIcon,
  modeColor,
} from './mapIcons';

export interface MapFocus {
  token: number;
  point?: [number, number];
  zoom?: number;
  bounds?: [[number, number], [number, number]];
}

interface MapCanvasProps {
  modeIds: Set<string>;
  selectedMunicipalityId: string | null;
  selectedTerminalId: string | null;
  selectedRoute: RouteOption | null;
  selectedJourney: TransferJourney | null;
  routeVisual: MapRouteVisual | null;
  transferVisual: MapTransferVisual | null;
  terminals: MapTerminal[];
  showPendingTerminals: boolean;
  focus: MapFocus | null;
  onSelectMunicipality: (municipalityId: string) => void;
  onSelectTerminal: (terminalId: string) => void;
}

const ZONE_COLORS: Record<string, string> = {
  'Southern Antique': '#0f766e',
  'Central Antique': '#4338ca',
  'Northern Antique': '#b45309',
  'Island Municipality': '#0369a1',
};

function asTuple(point: MapPoint): [number, number] {
  return [point.latitude, point.longitude];
}

function provinceBounds(bounds: MapBounds): [[number, number], [number, number]] {
  return [
    [bounds.south, bounds.west],
    [bounds.north, bounds.east],
  ];
}

function FocusController({ focus }: { focus: MapFocus | null }) {
  const map = useMap();

  useEffect(() => {
    if (!focus) return;
    if (focus.bounds) {
      map.fitBounds(focus.bounds, { padding: [40, 40], maxZoom: 13 });
      return;
    }
    if (focus.point) {
      map.flyTo(focus.point, focus.zoom ?? 12, { duration: 0.5 });
    }
  }, [focus, map]);

  return null;
}

function ResizeHandler() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  return null;
}

function ViewControls() {
  const map = useMap();
  const buttonClass =
    'grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700';

  return (
    <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1.5">
      <button
        type="button"
        className={buttonClass}
        onClick={() => map.zoomIn()}
        aria-label="Zoom in"
        title="Zoom in"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => map.zoomOut()}
        aria-label="Zoom out"
        title="Zoom out"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          map.closePopup();
          map.fitBounds(provinceBounds(mapBounds), {
            padding: [24, 24],
            maxZoom: 10,
          });
        }}
        aria-label="Reset map to Antique Province"
        title="Reset map to Antique Province"
      >
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function MunicipalityShape({
  feature,
  selected,
  onSelect,
}: {
  feature: MunicipalityBoundaryFeature;
  selected: boolean;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const layerRef = useRef<L.GeoJSON | null>(null);
  const color = ZONE_COLORS[feature.properties.district_zone] ?? '#0f766e';

  const style: L.PathOptions = {
    color: selected ? '#0f172a' : hovered ? '#0f766e' : '#475569',
    weight: selected ? 3 : hovered ? 2 : 1.1,
    opacity: selected ? 1 : 0.85,
    fillColor: color,
    fillOpacity: selected ? 0.34 : hovered ? 0.24 : 0.13,
    dashArray: selected ? undefined : '5 4',
    lineCap: 'round',
    lineJoin: 'round',
  };

  useEffect(() => {
    layerRef.current?.setStyle(style);
  }, [selected, hovered, color]);

  return (
    <GeoJSON
      ref={layerRef}
      data={feature as unknown as GeoJSON.Feature}
      style={style}
      eventHandlers={{
        click: onSelect,
        mouseover: () => setHovered(true),
        mouseout: () => setHovered(false),
      }}
    >
      <Tooltip sticky>
        <span className="font-semibold">{feature.properties.municipality_name}</span>
        <span className="block text-[11px] text-slate-500">
          {feature.properties.district_zone}
        </span>
        <span className="block text-[10px] text-slate-400">
          OSM boundary · click for details
        </span>
      </Tooltip>
    </GeoJSON>
  );
}

function endpointMarkers(
  routeVisual: MapRouteVisual | null,
  transferVisual: MapTransferVisual | null
): Array<{
  key: string;
  point: MapPoint;
  role: 'origin' | 'transfer' | 'destination';
  label: string;
}> {
  if (transferVisual) {
    return transferVisual.municipalities.map((entry) => ({
      key: `transfer-${entry.role}-${entry.municipality.municipality_id}`,
      point: entry.point,
      role: entry.role,
      label: entry.municipality.municipality_name,
    }));
  }
  if (!routeVisual) return [];

  const origin = {
    key: `route-origin-${routeVisual.option.origin.municipality_id}`,
    point: routeVisual.originPoint,
    role: 'origin' as const,
    label: routeVisual.option.origin.municipality_name,
  };
  const destination = {
    key: `route-destination-${routeVisual.option.destination.municipality_id}`,
    point: routeVisual.destinationPoint,
    role: 'destination' as const,
    label: routeVisual.option.destination.municipality_name,
  };
  if (
    Math.abs(origin.point.latitude - destination.point.latitude) < 1e-7 &&
    Math.abs(origin.point.longitude - destination.point.longitude) < 1e-7
  ) {
    return [
      {
        ...origin,
        key: `route-local-${routeVisual.option.route.route_id}`,
        role: 'origin',
        label: `${origin.label} · local crossing`,
      },
    ];
  }
  return [origin, destination];
}

export function MapCanvas({
  modeIds,
  selectedMunicipalityId,
  selectedTerminalId,
  selectedRoute,
  selectedJourney,
  routeVisual,
  transferVisual,
  terminals,
  showPendingTerminals,
  focus,
  onSelectMunicipality,
  onSelectTerminal,
}: MapCanvasProps) {
  const highlightIds = new Set<string>();
  if (selectedMunicipalityId) highlightIds.add(selectedMunicipalityId);
  if (selectedTerminalId) {
    const terminal = terminals.find(
      (entry) => entry.terminal.terminal_id === selectedTerminalId
    );
    if (terminal) highlightIds.add(terminal.municipality.municipality_id);
  }
  if (routeVisual) {
    highlightIds.add(routeVisual.option.origin.municipality_id);
    highlightIds.add(routeVisual.option.destination.municipality_id);
    for (const stop of routeVisual.stops) {
      if (stop.municipalityId) highlightIds.add(stop.municipalityId);
    }
  }
  if (transferVisual) {
    for (const entry of transferVisual.municipalities) {
      highlightIds.add(entry.municipality.municipality_id);
    }
  }

  const markers = endpointMarkers(
    selectedRoute ? routeVisual : null,
    selectedJourney ? transferVisual : null
  );
  const center: [number, number] = [
    (mapBounds.south + mapBounds.north) / 2,
    (mapBounds.west + mapBounds.east) / 2,
  ];
  const maxBounds: [[number, number], [number, number]] = [
    [mapBounds.south - 0.4, mapBounds.west - 0.4],
    [mapBounds.north + 0.4, mapBounds.east + 0.4],
  ];

  return (
    <div className="antique-map relative isolate h-[62vh] min-h-[440px] w-full overflow-hidden bg-sky-50 lg:h-[640px]">
      <MapContainer
        center={center}
        zoom={8}
        minZoom={7}
        maxZoom={18}
        maxBounds={maxBounds}
        maxBoundsViscosity={0.6}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
        aria-label="Interactive map of Antique Province municipalities, terminals and routes"
      >
        <ResizeHandler />
        <FocusController focus={focus} />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <ScaleControl position="bottomright" imperial={false} />
        <ViewControls />

        {MUNICIPALITY_BOUNDARIES.map((feature) => (
          <MunicipalityShape
            key={feature.properties.municipality_id}
            feature={feature}
            selected={highlightIds.has(feature.properties.municipality_id)}
            onSelect={() =>
              onSelectMunicipality(feature.properties.municipality_id)
            }
          />
        ))}

        {terminals
          .filter((terminal) => modeIds.has(terminal.terminal.transportation_type_id))
          .map((terminal) => {
            const iconKey = terminal.transportType?.icon_key ?? 'bus';
            const pending =
              showPendingTerminals &&
              terminal.terminal.verification_status !== 'Verified';
            return (
              <Marker
                key={terminal.terminal.terminal_id}
                position={asTuple(terminal.displayPoint)}
                icon={createTransportMarkerIcon(iconKey, {
                  selected:
                    selectedTerminalId === terminal.terminal.terminal_id,
                  approximate: terminal.locationPrecision === 'municipality',
                  pending,
                  label: terminal.terminal.terminal_name,
                })}
                title={`${terminal.terminal.terminal_name} (${
                  terminal.locationPrecision === 'exact'
                    ? 'recorded coordinates'
                    : 'municipality label point — approximate'
                })`}
                zIndexOffset={
                  selectedTerminalId === terminal.terminal.terminal_id ? 700 : 200
                }
                eventHandlers={{
                  click: () =>
                    onSelectTerminal(terminal.terminal.terminal_id),
                }}
              >
                <Tooltip direction="top" offset={[0, -36]}>
                  <span className="font-semibold">
                    {terminal.terminal.terminal_name}
                  </span>
                  <span className="block text-[11px] text-slate-600">
                    {terminal.transportType?.type_name ?? 'Type not recorded'} ·{' '}
                    {terminal.terminal.verification_status}
                  </span>
                  <span className="block text-[10px] text-amber-700">
                    {terminal.locationPrecision === 'exact'
                      ? 'Recorded terminal coordinates'
                      : 'Approximate municipality-level position — exact terminal coordinates not recorded'}
                  </span>
                </Tooltip>
              </Marker>
            );
          })}

        {MUNICIPALITY_BOUNDARIES.map((feature) => {
          const point = feature.properties.label_point;
          const selected = highlightIds.has(feature.properties.municipality_id);
          return (
            <Marker
              key={`municipality-marker-${feature.properties.municipality_id}`}
              position={[point[1], point[0]]}
              icon={createMunicipalityMarkerIcon({
                selected,
                label: feature.properties.municipality_name,
              })}
              title={`${feature.properties.municipality_name} municipality label point`}
              zIndexOffset={selected ? 650 : 100}
              eventHandlers={{
                click: () =>
                  onSelectMunicipality(feature.properties.municipality_id),
              }}
            >
              <Tooltip direction="top" offset={[0, -12]}>
                <span className="font-semibold">
                  {feature.properties.municipality_name}
                </span>
                <span className="block text-[10px] text-slate-500">
                  Municipality label point · OSM
                </span>
              </Tooltip>
            </Marker>
          );
        })}

        {markers.map((marker) => (
          <Marker
            key={marker.key}
            position={asTuple(marker.point)}
            icon={createEndpointMarkerIcon({
              label: marker.label,
              role: marker.role,
              title: `${marker.label} (${marker.role})`,
            })}
            zIndexOffset={800}
            interactive={false}
          />
        ))}

        {selectedRoute && routeVisual?.geometry && (
          <Polyline
            positions={routeVisual.geometry.map(asTuple)}
            pathOptions={{
              color: modeColor(selectedRoute.transportType.icon_key),
              weight: 5,
              opacity: 0.9,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          >
            <Tooltip sticky>
              Recorded route geometry · {selectedRoute.transportType.type_name}
            </Tooltip>
          </Polyline>
        )}

        {selectedJourney &&
          transferVisual?.legs.map((leg, index) =>
            leg.geometry ? (
              <Polyline
                key={`transfer-geometry-${leg.option.key}`}
                positions={leg.geometry.map(asTuple)}
                pathOptions={{
                  color: modeColor(leg.option.transportType.icon_key),
                  weight: 5,
                  opacity: 0.9,
                  dashArray: index === 0 ? undefined : '8 6',
                }}
              />
            ) : null
          )}
      </MapContainer>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] max-w-[230px] rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-[10px] leading-tight text-slate-600 shadow-sm">
        Boundaries and label points © OpenStreetMap contributors (ODbL)
      </div>
    </div>
  );
}
