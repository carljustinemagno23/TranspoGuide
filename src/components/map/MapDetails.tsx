import {
  ArrowLeftRight,
  Building2,
  CalendarClock,
  CircleAlert,
  Compass,
  ExternalLink,
  Flag,
  Info,
  Landmark,
  MapPin,
  MessageSquare,
  Route as RouteIcon,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  getMapRouteVisual,
  getMapTerminals,
  getMapTransferVisual,
  getMapRoutes,
  getMunicipalityBoundary,
  getMunicipalityLabelPoint,
  type MapRouteVisual,
  type MapTerminal,
  type MapTransferVisual,
} from '../../services/mapService';
import { getMunicipalityDetails } from '../../services/databaseService';
import type { RouteOption, TransferJourney } from '../../services/routeFinderService';
import { VerificationBadges } from '../VerificationBadges';
import { VerificationLabel } from '../VerificationLabel';
import { TransportTypeIcon } from '../route-finder/TransportTypeIcon';

export type MapSelection =
  | { kind: 'municipality'; municipalityId: string }
  | { kind: 'terminal'; terminalId: string }
  | { kind: 'landmark'; municipalityId: string; label: string }
  | { kind: 'route'; option: RouteOption }
  | { kind: 'transfer'; journey: TransferJourney }
  | null;

interface MapDetailsProps {
  selection: MapSelection;
  onSelectMunicipality: (municipalityId: string) => void;
  onSelectTerminal: (terminalId: string) => void;
  onClearSelection: () => void;
  onOpenRouteFinder: (option: RouteOption) => void;
  onAskChatbot: (question: string) => void;
}

const FARE_LABELS = {
  verified: 'Verified',
  pending: 'Pending verification',
  unavailable: 'Unavailable',
  not_recorded: 'Not recorded',
} as const;

const SCHEDULE_LABELS = {
  verified: 'Verified',
  pending: 'Pending verification',
  unavailable: 'Unavailable',
  not_recorded: 'Not recorded',
} as const;

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: typeof MapPin;
  children: React.ReactNode;
}) {
  return (
    <h3 className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] text-slate-500 uppercase">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </h3>
  );
}

function LocationPrecisionNote({ terminal }: { terminal: MapTerminal }) {
  if (terminal.locationPrecision === 'exact') {
    return (
      <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] leading-relaxed text-emerald-900">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        This terminal record contains coordinates. The marker uses those
        recorded coordinates.
      </p>
    );
  }
  return (
    <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
      <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
      Exact terminal coordinates are not recorded. The marker sits on the{' '}
      {terminal.municipality.municipality_name} municipality label point for
      context only — do not treat it as the facility location. Confirm locally
      before travelling.
    </p>
  );
}

function GeometryNotice({ visual }: { visual: MapRouteVisual }) {
  if (visual.geometryStatus === 'recorded' && visual.geometry) {
    return (
      <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] leading-relaxed text-emerald-900">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        Recorded route geometry is drawn on the map. Origin and destination are
        highlighted.
      </p>
    );
  }
  if (visual.geometryStatus === 'invalid') {
    return (
      <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] leading-relaxed text-rose-900">
        <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        The recorded geometry failed coordinate validation and was not drawn.
        No replacement line has been invented.
      </p>
    );
  }
  return (
    <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
      <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
      Route geometry is not recorded. <strong>No route line is drawn.</strong>{' '}
      The map highlights the origin and destination municipality locations and
      lists the recorded stops. The dataset does not contain intermediate
      coordinates or road geometry.
    </p>
  );
}

function RouteStops({ visual }: { visual: MapRouteVisual }) {
  if (visual.stops.length === 0) {
    return (
      <p className="mt-1 text-[11px] text-slate-500">
        No structured stops are recorded for this route.
      </p>
    );
  }
  return (
    <ol className="mt-2 space-y-1.5">
      {visual.stops.map((stop) => (
        <li
          key={`${stop.sequence}-${stop.name}`}
          className="flex items-start gap-2 text-[11px]"
        >
          <span className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full border border-slate-200 bg-slate-50 font-mono text-[9px] font-bold text-slate-600">
            {stop.sequence}
          </span>
          <span className="min-w-0">
            <span className="font-semibold text-slate-800">{stop.name}</span>
            <span className="ml-1 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-semibold text-slate-500 uppercase">
              {stop.kind}
            </span>
            {stop.municipalityName && (
              <span className="block text-slate-500">
                {stop.municipalityName}
              </span>
            )}
            <span className="block text-slate-400">
              {stop.coordinates
                ? 'Recorded stop coordinates'
                : stop.precision === 'municipality'
                  ? 'Municipality-level position only (stop coordinates not recorded)'
                  : 'No location coordinates recorded'}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function RouteDetails({
  option,
  visual,
  onOpenRouteFinder,
  onAskChatbot,
  onSelectMunicipality,
  onClearSelection,
}: {
  option: RouteOption;
  visual: MapRouteVisual;
  onOpenRouteFinder: (option: RouteOption) => void;
  onAskChatbot: (question: string) => void;
  onSelectMunicipality: (municipalityId: string) => void;
  onClearSelection: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.12em] text-teal-700 uppercase">
            Route on map
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-sky-950">
            {option.origin.municipality_name === option.destination.municipality_name
              ? `${option.origin.municipality_name} · local crossing`
              : `${option.origin.municipality_name} → ${option.destination.municipality_name}`}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
            <TransportTypeIcon
              iconKey={option.transportType.icon_key}
              className="h-3.5 w-3.5 text-teal-700"
            />
            {option.transportType.type_name} · {option.route.route_id}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
          aria-label="Close route details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1">
        <VerificationBadges verification={option.verification} />
        <span className="rounded-md border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
          {option.directionLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            onSelectMunicipality(option.origin.municipality_id)
          }
          className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:border-teal-500"
        >
          <span className="flex items-center gap-1 text-[9px] font-bold tracking-wide text-slate-500 uppercase">
            <Flag className="h-3 w-3" aria-hidden="true" /> Origin
          </span>
          <span className="mt-0.5 block text-xs font-semibold text-slate-800">
            {option.origin.municipality_name}
          </span>
          <span className="block text-[10px] text-slate-500">
            {visual.originPrecision === 'exact'
              ? 'Recorded endpoint coordinates'
              : 'Municipality label point'}
          </span>
        </button>
        <button
          type="button"
          onClick={() =>
            onSelectMunicipality(option.destination.municipality_id)
          }
          className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:border-teal-500"
        >
          <span className="flex items-center gap-1 text-[9px] font-bold tracking-wide text-slate-500 uppercase">
            <Flag className="h-3 w-3" aria-hidden="true" /> Destination
          </span>
          <span className="mt-0.5 block text-xs font-semibold text-slate-800">
            {option.destination.municipality_name}
          </span>
          <span className="block text-[10px] text-slate-500">
            {visual.destinationPrecision === 'exact'
              ? 'Recorded endpoint coordinates'
              : 'Municipality label point'}
          </span>
        </button>
      </div>

      <GeometryNotice visual={visual} />

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={Compass}>Route information</SectionTitle>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
          {option.route.route_description}
        </p>
        <dl className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
          <div>
            <dt className="text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
              Operator
            </dt>
            <dd className="text-slate-700">{option.operator.operator_name}</dd>
          </div>
          <div>
            <dt className="text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
              Availability
            </dt>
            <dd className="text-slate-700">{option.route.availability_status}</dd>
          </div>
          <div>
            <dt className="text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
              Source
            </dt>
            <dd className="text-slate-700">
              {option.source.source_name} · {option.source.verification_date}
            </dd>
          </div>
          <div>
            <dt className="text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
              Distance / duration
            </dt>
            <dd className="text-slate-700">
              {option.distanceLabel} · {option.travelTimeLabel}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={Building2}>Boarding & drop-off</SectionTitle>
        <p className="mt-1.5 text-[11px] text-slate-700">
          <strong className="text-slate-900">Board:</strong>{' '}
          {option.boardingLocation}
        </p>
        <p className="mt-1 text-[11px] text-slate-700">
          <strong className="text-slate-900">Drop-off:</strong>{' '}
          {option.dropoffLocation}
        </p>
        <p className="mt-1.5 flex items-start gap-1.5 text-[10px] text-slate-500">
          <MapPin className="mt-0.5 h-3 w-3 flex-none" aria-hidden="true" />
          Boarding and drop-off coordinates are not recorded, so no exact
          boarding pin is drawn. The written locations are shown exactly as the
          dataset records them.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={RouteIcon}>Recorded stops</SectionTitle>
        <RouteStops visual={visual} />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-3">
          <SectionTitle icon={Wallet}>Fare</SectionTitle>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[10px] font-semibold text-slate-500">
              {FARE_LABELS[option.fare.status]}
            </span>
          </div>
          {option.fare.status === 'verified' && option.fare.displayAmount ? (
            <p className="mt-1 text-sm font-bold text-sky-950">
              {option.fare.displayAmount}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-600">
              {option.fare.status === 'not_recorded'
                ? 'No fare record for this route.'
                : option.fare.status === 'unavailable'
                  ? 'Fare information is unavailable.'
                  : 'Fare not verified — no peso amount is shown.'}
            </p>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <SectionTitle icon={CalendarClock}>Schedule</SectionTitle>
          <p className="mt-1 text-[10px] font-semibold text-slate-500">
            {SCHEDULE_LABELS[option.schedule.status]}
          </p>
          {option.schedule.status === 'not_recorded' ? (
            <p className="mt-1 text-[11px] text-slate-600">
              No schedule record for this route.
            </p>
          ) : option.schedule.status === 'unavailable' ? (
            <p className="mt-1 text-[11px] text-slate-600">
              Departure times are unavailable.
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-600">
              {option.schedule.departureText ?? 'Departure details not verified'}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {option.origin.municipality_id !== option.destination.municipality_id && (
          <button
            type="button"
            onClick={() => onOpenRouteFinder(option)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open in Route Finder
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onAskChatbot(
              `How can I travel from ${option.origin.municipality_name} to ${option.destination.municipality_name} by ${option.transportType.type_name.toLowerCase()}?`
            )
          }
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700"
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Ask about this route
        </button>
      </div>
    </div>
  );
}

function TransferDetails({
  journey,
  visual,
  onOpenRouteFinder,
  onSelectMunicipality,
  onClearSelection,
}: {
  journey: TransferJourney;
  visual: MapTransferVisual;
  onOpenRouteFinder: (option: RouteOption) => void;
  onSelectMunicipality: (municipalityId: string) => void;
  onClearSelection: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-teal-700 uppercase">
            Connecting route on map
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-sky-950">
            {journey.leg1.origin.municipality_name} →{' '}
            {journey.leg2.destination.municipality_name}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            One transfer via {journey.transferMunicipality.municipality_name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          aria-label="Close connecting route details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {visual.municipalities.map((entry) => (
          <button
            key={`${entry.role}-${entry.municipality.municipality_id}`}
            type="button"
            onClick={() => onSelectMunicipality(entry.municipality.municipality_id)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-left text-[10px] hover:border-teal-500"
          >
            <span className="block font-bold text-slate-400 uppercase">
              {entry.role}
            </span>
            <span className="font-semibold text-slate-800">
              {entry.municipality.municipality_name}
            </span>
          </button>
        ))}
      </div>

      <p
        className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed ${
          visual.geometryStatus === 'recorded'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        {visual.geometryStatus === 'recorded'
          ? 'Both leg geometries are recorded and drawn on the map.'
          : visual.geometryStatus === 'partial'
            ? 'Only one leg has recorded geometry. No connecting line is invented between the legs.'
            : 'Neither leg has recorded geometry. No route line is drawn; the origin, transfer and destination municipalities are highlighted.'}
      </p>

      {visual.legs.map((leg, index) => (
        <div key={`${leg.option.key}-${index}`} className="rounded-xl border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-950">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-700">
                {index + 1}
              </span>
              {leg.option.origin.municipality_name} →{' '}
              {leg.option.destination.municipality_name}
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <TransportTypeIcon
                iconKey={leg.option.transportType.icon_key}
                className="h-3.5 w-3.5 text-teal-700"
              />
              {leg.option.transportType.type_name}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600">
            <strong className="text-slate-800">Board:</strong>{' '}
            {leg.boardingPoint}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            <strong className="text-slate-800">Drop-off:</strong>{' '}
            {leg.dropoffPoint}
          </p>
          <div className="mt-1.5">
            <VerificationBadges verification={leg.option.verification} />
          </div>
          <p className="mt-1 text-[10px] text-slate-500">
            Geometry: {leg.geometryStatus === 'recorded' ? 'recorded' : 'not recorded'} ·
            Fare: {FARE_LABELS[leg.option.fare.status]} · Schedule:{' '}
            {SCHEDULE_LABELS[leg.option.schedule.status]}
          </p>
          <button
            type="button"
            onClick={() => onOpenRouteFinder(leg.option)}
            className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-semibold text-sky-900 hover:bg-sky-100"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            Open this leg in Route Finder
          </button>
        </div>
      ))}

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
        <p>
          <strong>Total fare:</strong>{' '}
          {journey.totalVerifiedFare ?? journey.totalFareNote}
        </p>
        <p className="mt-0.5">
          <strong>Total travel time:</strong>{' '}
          {journey.totalTravelTime ?? journey.totalTravelTimeNote}
        </p>
      </div>
    </div>
  );
}

function MunicipalityDetails({
  municipalityId,
  onSelectTerminal,
  onClearSelection,
}: {
  municipalityId: string;
  onSelectTerminal: (terminalId: string) => void;
  onClearSelection: () => void;
}) {
  const details = getMunicipalityDetails(municipalityId);
  const boundary = getMunicipalityBoundary(municipalityId);
  const labelPoint = getMunicipalityLabelPoint(municipalityId);
  if (!details || !boundary || !labelPoint) {
    return (
      <p className="text-sm text-slate-600">
        Municipality boundary is missing from the geo dataset.
      </p>
    );
  }

  const mapRoutes = getMapRoutes().filter(
    (option) =>
      option.origin.municipality_id === municipalityId ||
      option.destination.municipality_id === municipalityId
  );
  const mapTerminals = getMapTerminals({ includePending: true }).filter(
    (terminal) => terminal.municipality.municipality_id === municipalityId
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-teal-700 uppercase">
            Municipality
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-sky-950">
            {details.municipality.municipality_name}
          </h2>
          <p className="text-[11px] text-slate-500">
            {details.municipality.district_zone}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          aria-label="Close municipality details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        {details.municipality.description}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <VerificationLabel
          status={details.municipality.verification_status}
        />
        <a
          href={boundary.properties.osm_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-800 underline decoration-sky-300 underline-offset-2"
        >
          OSM boundary relation {boundary.properties.osm_relation_id}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      <p className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-[10px] leading-relaxed text-sky-900">
        <Info className="mr-1 inline h-3 w-3" aria-hidden="true" />
        The map marker is the OSM place/label point ({labelPoint.latitude.toFixed(
          4
        )}, {labelPoint.longitude.toFixed(4)}). Municipality latitude/longitude
        are still <code>null</code> in the transportation dataset, so this is a
        label point, not a verified poblacion coordinate. Boundary geometry is
        OSM administrative data, not a cadastral survey.
      </p>

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={Landmark}>Landmarks recorded near this town</SectionTitle>
        {details.municipality.nearby_destinations.length > 0 ? (
          <ul className="mt-1.5 space-y-1">
            {details.municipality.nearby_destinations.map((landmark) => (
              <li key={landmark} className="text-[11px] text-slate-700">
                <span className="font-medium">{landmark}</span>
                <span className="block text-[10px] text-slate-400">
                  Landmark coordinates are not recorded; shown as municipality
                  context only.
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">
            No nearby destination is recorded.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={Building2}>Terminal records</SectionTitle>
        {mapTerminals.length > 0 ? (
          <ul className="mt-1.5 space-y-1.5">
            {mapTerminals.map((terminal) => (
              <li key={terminal.terminal.terminal_id}>
                <button
                  type="button"
                  onClick={() => onSelectTerminal(terminal.terminal.terminal_id)}
                  className="w-full cursor-pointer rounded-lg border border-slate-200 px-2.5 py-2 text-left hover:border-teal-500"
                >
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-800">
                    {terminal.transportType && (
                      <TransportTypeIcon
                        iconKey={terminal.transportType.icon_key}
                        className="h-3.5 w-3.5 text-teal-700"
                      />
                    )}
                    {terminal.terminal.terminal_name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                    <VerificationLabel
                      status={terminal.terminal.verification_status}
                    />
                    <span>
                      {terminal.locationPrecision === 'exact'
                        ? 'Recorded coordinates'
                        : 'Municipality-level position (approx.)'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">
            No terminal record for a supported map mode in this municipality.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={RouteIcon}>Recorded routes touching this town</SectionTitle>
        {mapRoutes.length > 0 ? (
          <ul className="mt-1.5 space-y-1 text-[11px] text-slate-700">
            {mapRoutes.map((option) => (
              <li key={option.key}>
                {option.origin.municipality_name} →{' '}
                {option.destination.municipality_name}
                <span className="text-slate-400">
                  {' '}
                  · {option.transportType.type_name}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">
            No supported-mode route touches this municipality.
          </p>
        )}
      </div>
    </div>
  );
}

function TerminalDetails({
  terminalId,
  onSelectMunicipality,
  onClearSelection,
}: {
  terminalId: string;
  onSelectMunicipality: (municipalityId: string) => void;
  onClearSelection: () => void;
}) {
  const terminal = getMapTerminals({ includePending: true }).find(
    (entry) => entry.terminal.terminal_id === terminalId
  );
  if (!terminal) {
    return (
      <p className="text-sm text-slate-600">
        This terminal is not part of a supported map mode.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-teal-700 uppercase">
            Terminal record
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-sky-950">
            {terminal.terminal.terminal_name}
          </h2>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
            {terminal.transportType && (
              <TransportTypeIcon
                iconKey={terminal.transportType.icon_key}
                className="h-3.5 w-3.5 text-teal-700"
              />
            )}
            {terminal.transportType?.type_name ?? 'Type not recorded'} ·{' '}
            {terminal.municipality.municipality_name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          aria-label="Close terminal details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <VerificationLabel status={terminal.terminal.verification_status} />
      <LocationPrecisionNote terminal={terminal} />

      <div className="rounded-xl border border-slate-200 p-3">
        <SectionTitle icon={MapPin}>Recorded location</SectionTitle>
        <p className="mt-1 text-[11px] text-slate-700">
          {terminal.terminal.address_or_location}
        </p>
        <p className="mt-1 text-[11px] text-slate-600">
          <strong>Contact:</strong> {terminal.terminal.contact_information}
        </p>
        {terminal.coordinates && (
          <p className="mt-1 font-mono text-[10px] text-slate-500">
            {terminal.coordinates.latitude.toFixed(5)},{' '}
            {terminal.coordinates.longitude.toFixed(5)}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() =>
          onSelectMunicipality(terminal.municipality.municipality_id)
        }
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
      >
        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
        View {terminal.municipality.municipality_name} municipality
      </button>
    </div>
  );
}

function LandmarkDetails({
  municipalityId,
  label,
  onSelectMunicipality,
  onClearSelection,
}: {
  municipalityId: string;
  label: string;
  onSelectMunicipality: (municipalityId: string) => void;
  onClearSelection: () => void;
}) {
  const boundary = getMunicipalityBoundary(municipalityId);
  if (!boundary) {
    return <p className="text-sm text-slate-600">Unknown landmark municipality.</p>;
  }
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-teal-700 uppercase">
            Landmark record
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-sky-950">
            {label}
          </h2>
          <p className="text-[11px] text-slate-500">
            {boundary.properties.municipality_name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          aria-label="Close landmark details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
        <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        No landmark coordinates are recorded in the dataset. The map shows the{' '}
        {boundary.properties.municipality_name} municipality area as context
        only; it does not place a landmark pin.
      </p>

      <button
        type="button"
        onClick={() => onSelectMunicipality(municipalityId)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
      >
        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
        View {boundary.properties.municipality_name} municipality
      </button>
    </div>
  );
}

export function MapDetails({
  selection,
  onSelectMunicipality,
  onSelectTerminal,
  onClearSelection,
  onOpenRouteFinder,
  onAskChatbot,
}: MapDetailsProps) {
  if (!selection) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
        <Compass className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
        <h2 className="mt-2 font-display text-sm font-bold text-sky-950">
          Select a municipality, terminal or route
        </h2>
        <p className="mx-auto mt-1 max-w-xs text-[11px] leading-relaxed text-slate-500">
          Click the map, use the search box, or choose a documented route. The
          detail panel only shows records stored in the dataset.
        </p>
      </div>
    );
  }

  if (selection.kind === 'municipality') {
    return (
      <MunicipalityDetails
        municipalityId={selection.municipalityId}
        onSelectTerminal={onSelectTerminal}
        onClearSelection={onClearSelection}
      />
    );
  }
  if (selection.kind === 'terminal') {
    return (
      <TerminalDetails
        terminalId={selection.terminalId}
        onSelectMunicipality={onSelectMunicipality}
        onClearSelection={onClearSelection}
      />
    );
  }
  if (selection.kind === 'landmark') {
    return (
      <LandmarkDetails
        municipalityId={selection.municipalityId}
        label={selection.label}
        onSelectMunicipality={onSelectMunicipality}
        onClearSelection={onClearSelection}
      />
    );
  }
  if (selection.kind === 'route') {
    return (
      <RouteDetails
        option={selection.option}
        visual={getMapRouteVisual(selection.option)}
        onOpenRouteFinder={onOpenRouteFinder}
        onAskChatbot={onAskChatbot}
        onSelectMunicipality={onSelectMunicipality}
        onClearSelection={onClearSelection}
      />
    );
  }
  return (
    <TransferDetails
      journey={selection.journey}
      visual={getMapTransferVisual(selection.journey)}
      onOpenRouteFinder={onOpenRouteFinder}
      onSelectMunicipality={onSelectMunicipality}
      onClearSelection={onClearSelection}
    />
  );
}
