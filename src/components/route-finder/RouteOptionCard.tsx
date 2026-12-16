import {
  Building2,
  CalendarClock,
  Clock,
  Link2,
  MapPin,
  MessageSquare,
  Route as RouteIcon,
  Wallet,
} from 'lucide-react';
import type {
  FareInfoStatus,
  RouteOption,
  ScheduleInfoStatus,
} from '../../services/routeFinderService';
import { VerificationBadges } from '../VerificationBadges';
import { VerificationLabel } from '../VerificationLabel';
import { RouteTimeline } from './RouteTimeline';
import { TransportTypeIcon } from './TransportTypeIcon';

interface RouteOptionCardProps {
  option: RouteOption;
  alternative?: boolean;
  onAskChatbot: (question: string) => void;
  onOpenDetail?: (routeKey: string) => void;
}

const INFO_STYLES: Record<
  FareInfoStatus | ScheduleInfoStatus,
  { label: string; className: string }
> = {
  verified: {
    label: 'Verified',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  pending: {
    label: 'Pending',
    className: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  unavailable: {
    label: 'Unavailable',
    className: 'border-slate-200 bg-slate-50 text-slate-600',
  },
  not_recorded: {
    label: 'Not recorded',
    className: 'border-slate-200 bg-slate-50 text-slate-500',
  },
};

function InfoChip({ status }: { status: keyof typeof INFO_STYLES }) {
  const style = INFO_STYLES[status];
  return (
    <span
      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${style.className}`}
    >
      {style.label}
    </span>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  available,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  available: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
      <dt className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
        <Icon className="h-3 w-3" aria-hidden="true" />
        {label}
      </dt>
      <dd
        className={`mt-0.5 text-xs font-semibold ${
          available ? 'text-slate-800' : 'text-slate-400'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function FareDetails({ option }: { option: RouteOption }) {
  const { fare } = option;

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
          <Wallet className="h-3 w-3" aria-hidden="true" />
          Fare
        </p>
        <InfoChip status={fare.status} />
      </div>

      {fare.status === 'verified' && fare.displayAmount ? (
        <p className="mt-1 text-sm font-bold text-sky-950">
          {fare.displayAmount}
        </p>
      ) : (
        <p className="mt-1 text-xs font-medium text-slate-600">
          {fare.status === 'not_recorded'
            ? 'No fare record for this route.'
            : fare.status === 'unavailable'
              ? 'Fare information is unavailable.'
              : 'Fare not verified — confirm the approved tariff before boarding.'}
        </p>
      )}

      {fare.status !== 'verified' && fare.recordedText && (
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Dataset note: {fare.recordedText}
        </p>
      )}

      {fare.status === 'verified' && fare.matrix && fare.matrix.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
          {fare.matrix.map((entry) => (
            <li key={entry.passenger_category}>
              {entry.passenger_category}:{' '}
              {entry.amount !== null ? `PHP ${entry.amount.toFixed(2)}` : '—'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScheduleDetails({ option }: { option: RouteOption }) {
  const { schedule } = option;

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
          <CalendarClock className="h-3 w-3" aria-hidden="true" />
          Schedule
        </p>
        <InfoChip status={schedule.status} />
      </div>

      {schedule.status === 'not_recorded' ? (
        <p className="mt-1 text-xs font-medium text-slate-600">
          No schedule record for this route.
        </p>
      ) : schedule.status === 'unavailable' ? (
        <p className="mt-1 text-xs font-medium text-slate-600">
          Departure times are unavailable.
        </p>
      ) : (
        <>
          {schedule.departureText && (
            <p className="mt-1 text-xs font-semibold text-slate-800">
              {schedule.departureText}
            </p>
          )}
          {schedule.daysText && (
            <p className="mt-0.5 text-[11px] text-slate-600">
              {schedule.daysText}
            </p>
          )}
          {schedule.frequency && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              Frequency: {schedule.frequency}
            </p>
          )}
          {schedule.seasonal && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              Seasonal: {schedule.seasonal}
            </p>
          )}
          {schedule.status === 'pending' && (
            <p className="mt-1 text-[11px] text-amber-800">
              Recorded only — verify dispatch locally before travelling.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function TerminalDetails({ option }: { option: RouteOption }) {
  const items = [
    {
      label: 'Origin terminal',
      terminal: option.terminals.origin,
      municipality: option.origin.municipality_name,
    },
    {
      label: 'Destination terminal',
      terminal: option.terminals.destination,
      municipality: option.destination.municipality_name,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-slate-200 bg-white p-3"
        >
          <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
            <Building2 className="h-3 w-3" aria-hidden="true" />
            {item.label}
          </p>
          {item.terminal ? (
            <>
              <p className="mt-1 text-xs font-semibold text-slate-800">
                {item.terminal.terminal_name}
              </p>
              <div className="mt-0.5">
                <VerificationLabel status={item.terminal.verification_status} />
              </div>
            </>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              No terminal record for {option.transportType.type_name} in{' '}
              {item.municipality}.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * A single direct route option. Unavailable values are labelled, never
 * estimated. The three verification dimensions are always shown separately.
 */
export function RouteOptionCard({
  option,
  alternative = false,
  onAskChatbot,
  onOpenDetail,
}: RouteOptionCardProps) {
  const missingDetails =
    option.travelTimeMinutes === null ||
    option.distanceKm === null ||
    option.fare.status !== 'verified' ||
    option.schedule.status !== 'verified';

  return (
    <article
      aria-label={`${option.transportType.type_name} from ${option.origin.municipality_name} to ${option.destination.municipality_name}`}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="border-b border-slate-100 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
              <TransportTypeIcon iconKey={option.transportType.icon_key} className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-sky-950">
                  {option.transportType.type_name}
                </h3>
                {alternative && (
                  <span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-900">
                    Alternative
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                {option.route.route_id} · {option.operator.operator_name}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <VerificationBadges verification={option.verification} />
            <span className="rounded-md border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
              {option.directionLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <RouteTimeline option={option} />

        <div className="space-y-3">
          <dl className="grid grid-cols-2 gap-2">
            <Metric
              icon={Clock}
              label="Travel time"
              value={option.travelTimeLabel}
              available={option.travelTimeMinutes !== null}
            />
            <Metric
              icon={RouteIcon}
              label="Distance"
              value={option.distanceLabel}
              available={option.distanceKm !== null}
            />
          </dl>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <FareDetails option={option} />
            <ScheduleDetails option={option} />
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 p-4 sm:p-5">
        <TerminalDetails option={option} />

        {missingDetails && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
            Some details for this corridor are not recorded yet (duration,
            distance, fare or schedule). Nothing on this card is estimated.
          </p>
        )}

        <details className="rounded-xl border border-slate-200 bg-slate-50">
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-700 select-none">
            Route details, operator &amp; source
          </summary>
          <div className="space-y-2 border-t border-slate-200 px-3 py-3 text-xs text-slate-600">
            <p className="leading-relaxed">{option.route.route_description}</p>
            <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Availability
                </dt>
                <dd>{option.route.availability_status}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Direction
                </dt>
                <dd>{option.directionLabel}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Operator
                </dt>
                <dd>{option.operator.operator_name}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Source
                </dt>
                <dd>
                  {option.source.source_name} · verified{' '}
                  {option.source.verification_date}
                </dd>
              </div>
            </dl>
            {option.terminals.origin === null && option.terminals.destination === null && (
              <p className="flex items-center gap-1.5 text-slate-500">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                No terminal coordinates are recorded for this corridor.
              </p>
            )}
          </div>
        </details>

        <div className="flex flex-wrap justify-end gap-2">
          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(option.key)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Open direct link
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onAskChatbot(
                `How can I travel from ${option.origin.municipality_name} to ${option.destination.municipality_name} by ${option.transportType.type_name.toLowerCase()}?`
              )
            }
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Ask about this route
          </button>
        </div>
      </div>
    </article>
  );
}
