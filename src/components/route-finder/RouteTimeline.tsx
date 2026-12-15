import type { RouteOption } from '../../services/routeFinderService';

interface RouteTimelineProps {
  option: RouteOption;
}

/**
 * Origin → intermediate stops → destination.
 *
 * Intermediate stops come from `route.stops`. When the dataset has none, the
 * gap is stated instead of being filled with towns mentioned in prose.
 */
export function RouteTimeline({ option }: RouteTimelineProps) {
  return (
    <ol className="relative ml-1 space-y-4 border-l-2 border-slate-200 pl-5">
      <li className="relative">
        <span
          className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-teal-700 bg-white"
          aria-hidden="true"
        />
        <p className="text-sm font-bold text-sky-950">
          {option.origin.municipality_name}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Board · {option.boardingLocation}
        </p>
      </li>

      {option.intermediateStops.length > 0 ? (
        option.intermediateStops.map((stop) => (
          <li key={`${stop.sequence}-${stop.name}`} className="relative">
            <span
              className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-slate-300"
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-slate-700">{stop.name}</p>
            {stop.barangay && (
              <p className="text-[11px] text-slate-500">{stop.barangay}</p>
            )}
          </li>
        ))
      ) : (
        <li className="relative">
          <span
            className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-slate-300"
            aria-hidden="true"
          />
          <p className="text-[11px] text-slate-500 italic">
            No structured intermediate stops recorded
          </p>
        </li>
      )}

      <li className="relative">
        <span
          className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-teal-700"
          aria-hidden="true"
        />
        <p className="text-sm font-bold text-sky-950">
          {option.destination.municipality_name}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Drop-off · {option.dropoffLocation}
        </p>
      </li>
    </ol>
  );
}
