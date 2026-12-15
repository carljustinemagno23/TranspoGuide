import type {
  RouteVerification,
  VerificationDimension,
  VerificationState,
} from '../types/database';

const STATE_STYLES: Record<
  VerificationState,
  { label: string; className: string; dot: string }
> = {
  Verified: {
    label: 'Verified',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-600',
  },
  'Pending verification': {
    label: 'Pending',
    className: 'border-amber-200 bg-amber-50 text-amber-900',
    dot: 'bg-amber-500',
  },
  Unverified: {
    label: 'Unverified',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
    dot: 'bg-rose-500',
  },
  Outdated: {
    label: 'Outdated',
    className: 'border-violet-200 bg-violet-50 text-violet-800',
    dot: 'bg-violet-500',
  },
  Rejected: {
    label: 'Rejected',
    className: 'border-rose-300 bg-rose-100 text-rose-900',
    dot: 'bg-rose-700',
  },
  'Needs re-verification': {
    label: 'Needs re-verification',
    className: 'border-orange-200 bg-orange-50 text-orange-900',
    dot: 'bg-orange-500',
  },
  'Not applicable': {
    label: 'N/A',
    className: 'border-slate-200 bg-slate-50 text-slate-600',
    dot: 'bg-slate-400',
  },
};

const DIMENSION_LABELS = {
  corridor: 'Corridor',
  operational: 'Operational',
  tariff: 'Tariff',
} as const;

export type VerificationDimensionName = keyof typeof DIMENSION_LABELS;

interface VerificationDimensionBadgeProps {
  dimension: VerificationDimension;
  name: VerificationDimensionName | string;
  title?: string;
}

export function VerificationDimensionBadge({
  dimension,
  name,
  title,
}: VerificationDimensionBadgeProps) {
  const style = STATE_STYLES[dimension.status];
  const evidence = dimension.evidence;
  const tooltip = [
    `${name}: ${dimension.status}`,
    evidence.notes,
    evidence.verified_on ? `Verified on ${evidence.verified_on}` : null,
    evidence.verified_by ? `Verified by ${evidence.verified_by}` : null,
    evidence.source_id ? `Source: ${evidence.source_id}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <span
      title={title ?? tooltip}
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${style.className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
        aria-hidden="true"
      />
      <span className="text-slate-500">{name}</span>
      <span>{style.label}</span>
    </span>
  );
}

interface VerificationBadgesProps {
  verification: RouteVerification;
  className?: string;
}

/**
 * Three independent verification dimensions. There is deliberately no single
 * "Verified" badge: a route can have a confirmed corridor while its tariff and
 * operational details remain unverified.
 */
export function VerificationBadges({
  verification,
  className = '',
}: VerificationBadgesProps) {
  return (
    <div
      role="group"
      aria-label="Independent verification status"
      className={`flex flex-wrap items-center gap-1 ${className}`}
    >
      {(Object.keys(DIMENSION_LABELS) as Array<keyof typeof DIMENSION_LABELS>).map(
        (key) => (
          <VerificationDimensionBadge
            key={key}
            name={DIMENSION_LABELS[key]}
            dimension={verification[key]}
          />
        )
      )}
    </div>
  );
}
