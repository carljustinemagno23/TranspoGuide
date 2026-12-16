import {
  ArrowDown,
  CalendarClock,
  Link2,
  MessageSquare,
  Wallet,
} from 'lucide-react';
import type {
  RouteOption,
  TransferJourney,
} from '../../services/routeFinderService';
import { VerificationBadges } from '../VerificationBadges';
import { TransportTypeIcon } from './TransportTypeIcon';

interface TransferJourneyCardProps {
  journey: TransferJourney;
  onAskChatbot: (question: string) => void;
  onOpenDetail?: (journeyId: string) => void;
}

function LegSummary({
  option,
  step,
}: {
  option: RouteOption;
  step: 1 | 2;
}) {
  return (
    <div className="py-3">
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-full border border-teal-100 bg-teal-50 text-[11px] font-bold text-teal-700">
          {step}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-950">
              <TransportTypeIcon
                iconKey={option.transportType.icon_key}
                className="h-4 w-4 text-teal-700"
              />
              {option.transportType.type_name}
            </span>
            <span className="text-xs text-slate-500">
              {option.origin.municipality_name} →{' '}
              {option.destination.municipality_name}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Board: {option.boardingLocation} · Drop-off:{' '}
            {option.dropoffLocation}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
            <span>
              Travel time:{' '}
              {option.travelTimeMinutes !== null
                ? option.travelTimeLabel
                : 'Not recorded'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3 w-3" aria-hidden="true" />
              {option.fare.status === 'verified'
                ? option.fare.displayAmount
                : option.fare.status === 'not_recorded'
                  ? 'No fare record'
                  : 'Fare not verified'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3 w-3" aria-hidden="true" />
              {option.schedule.status === 'verified'
                ? 'Schedule verified'
                : option.schedule.status === 'pending'
                  ? 'Schedule pending'
                  : 'Schedule unavailable'}
            </span>
          </div>
          <div className="mt-1.5">
            <VerificationBadges verification={option.verification} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * A two-leg journey that only exists because the dataset contains both legs and
 * the first leg ends exactly where the second begins. Costs are summed only
 * when both fares are verified.
 */
export function TransferJourneyCard({
  journey,
  onAskChatbot,
  onOpenDetail,
}: TransferJourneyCardProps) {
  return (
    <article
      aria-label={`Connecting route via ${journey.transferMunicipality.municipality_name}`}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-950 px-4 py-2.5 sm:px-5">
        <h3 className="font-display text-sm font-bold text-white">
          1 transfer · via {journey.transferMunicipality.municipality_name}
        </h3>
        <span className="rounded-md border border-sky-700 bg-sky-900 px-2 py-0.5 text-[10px] font-semibold text-sky-100">
          {journey.leg1.origin.municipality_name} →{' '}
          {journey.leg2.destination.municipality_name}
        </span>
      </div>

      <div className="divide-y divide-slate-100 px-4 sm:px-5">
        <LegSummary option={journey.leg1} step={1} />

        <div className="flex items-center gap-2 py-2.5">
          <ArrowDown className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <p className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
            {journey.transferLabel} — confirm the connecting bay locally
          </p>
        </div>

        <LegSummary option={journey.leg2} step={2} />
      </div>

      <div className="space-y-1 border-t border-slate-100 bg-slate-50 px-4 py-3 text-[11px] text-slate-600 sm:px-5">
        <p>
          <strong className="text-slate-800">Total fare:</strong>{' '}
          {journey.totalVerifiedFare ?? journey.totalFareNote}
        </p>
        <p>
          <strong className="text-slate-800">Total travel time:</strong>{' '}
          {journey.totalTravelTime ?? journey.totalTravelTimeNote}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 sm:px-5">
        <p className="text-[11px] text-slate-500">
          Both legs are recorded corridor records. Verify transfers, fares and
          departure times locally.
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(journey.id)}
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
                `How do I travel from ${journey.leg1.origin.municipality_name} to ${journey.leg2.destination.municipality_name} with a transfer at ${journey.transferMunicipality.municipality_name}?`
              )
            }
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Ask about this transfer
          </button>
        </div>
      </div>
    </article>
  );
}
