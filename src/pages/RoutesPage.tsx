import { useMemo, useState } from 'react';
import { ArrowLeftRight, Info, MapPin, MessageSquare } from 'lucide-react';
import {
  findRoutesBetween,
  getEnrichedRoutes,
  getMunicipalityById,
  isReverseMatch,
  municipalities,
} from '../services/databaseService';
import { VerificationBadges } from '../components/VerificationBadges';

interface RoutesPageProps {
  onOpenChatbotWithQuestion: (question: string) => void;
}

export function RoutesPage({ onOpenChatbotWithQuestion }: RoutesPageProps) {
  const [originId, setOriginId] = useState('MUN-12'); // San Jose de Buenavista
  const [destinationId, setDestinationId] = useState('MUN-06'); // Culasi

  const matchingRoutes = useMemo(() => {
    if (!originId || !destinationId) return [];
    return findRoutesBetween(originId, destinationId, {
      includeSampleDemo: false,
    });
  }, [originId, destinationId]);

  const allCorridors = useMemo(
    () => getEnrichedRoutes({ includeSampleDemo: false }),
    []
  );

  const originMun = getMunicipalityById(originId);
  const destMun = getMunicipalityById(destinationId);

  const handleSwap = () => {
    setOriginId(destinationId);
    setDestinationId(originId);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-sky-950">
          Antique Route Directory
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Select an origin and destination municipality within Antique Province
          to compare documented transportation options, boarding points,
          drop-off areas, and verified fare or schedule status. Travel times and
          map polylines are intentionally omitted unless backed by a verified
          routing service.
        </p>
      </div>

      {/* Route Selector Card */}
      <section
        aria-label="Route finder controls"
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-11">
          <div className="md:col-span-5">
            <label
              htmlFor="route-origin"
              className="block text-xs font-semibold text-slate-600"
            >
              Origin Municipality
            </label>
            <select
              id="route-origin"
              value={originId}
              onChange={(e) => setOriginId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              {municipalities.map((m) => (
                <option key={m.municipality_id} value={m.municipality_id}>
                  {m.municipality_name} ({m.district_zone})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center md:col-span-1">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap origin and destination municipalities"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sky-900 transition-colors hover:border-teal-500 hover:bg-teal-50"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor="route-destination"
              className="block text-xs font-semibold text-slate-600"
            >
              Destination Municipality
            </label>
            <select
              id="route-destination"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              {municipalities.map((m) => (
                <option key={m.municipality_id} value={m.municipality_id}>
                  {m.municipality_name} ({m.district_zone})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Matching Route Results */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-sky-950">
            {originMun?.municipality_name} → {destMun?.municipality_name}
          </h2>
          {originMun && destMun && (
            <button
              type="button"
              onClick={() =>
                onOpenChatbotWithQuestion(
                  `How can I travel from ${originMun.municipality_name} to ${destMun.municipality_name}?`
                )
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask Chatbot about this route</span>
            </button>
          )}
        </div>

        {matchingRoutes.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <Info
              className="mx-auto h-8 w-8 text-slate-400"
              aria-hidden="true"
            />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
              No direct route information currently available
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
              There is currently no verified direct route record between{' '}
              <strong>{originMun?.municipality_name}</strong> and{' '}
              <strong>{destMun?.municipality_name}</strong>. Reverse trips are
              shown only when a corridor is explicitly recorded as
              bidirectional. Many inter-municipal trips in Antique connect
              through <strong>San Jose de Buenavista</strong> (or{' '}
              <strong>Culasi</strong> for northern/island transfers). Please
              verify transfer options at your municipal public market or tourism
              office.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Comparison Table for Verified/Pending Options */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Transportation Type</th>
                    <th className="px-4 py-3">Route & Corridor</th>
                    <th className="px-4 py-3">Boarding & Drop-off</th>
                    <th className="px-4 py-3">Fare Status</th>
                    <th className="px-4 py-3">Schedule Status</th>
                    <th className="px-4 py-3">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matchingRoutes.map((item) => {
                    const isReversed = isReverseMatch(item.route, originId);
                    const boarding = isReversed
                      ? item.route.dropoff_location
                      : item.route.boarding_location;
                    const dropoff = isReversed
                      ? item.route.boarding_location
                      : item.route.dropoff_location;
                    const scheduleText = item.schedule
                      ? `${item.schedule.departure_time} · ${
                          item.schedule.operating_days_note ||
                          item.schedule.operating_days.join(', ') ||
                          'Operating days pending verification'
                        }`
                      : 'Not yet verified — confirm dispatch schedule at terminal';

                    return (
                      <tr key={item.route.route_id} className="align-top hover:bg-slate-50/70">
                        <td className="px-4 py-4 font-semibold text-sky-950 whitespace-nowrap">
                          {item.transportType.type_name}
                          <div className="mt-0.5 font-mono text-xs font-normal text-slate-500 tabular-nums">
                            {item.route.route_id}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700 max-w-xs">
                          <p>{item.route.route_description}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Operator: {item.operator.operator_name}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-700 max-w-xs">
                          <p>
                            <strong className="text-slate-900">Board:</strong>{' '}
                            {boarding}
                          </p>
                          <p className="mt-1">
                            <strong className="text-slate-900">Drop-off:</strong>{' '}
                            {dropoff}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-700 max-w-[200px]">
                          {item.fare
                            ? item.fare.fare_amount
                            : 'Not yet verified — confirm approved fare before boarding'}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-700 max-w-[220px]">
                          {scheduleText}
                        </td>
                        <td className="px-4 py-4">
                          <VerificationBadges verification={item.route.verification} />
                          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                            {item.source.verification_date}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Quick Browse of Documented Corridors */}
      <section className="mt-12 border-t border-slate-200 pt-8">
        <h2 className="font-display text-lg font-bold text-sky-950">
          All Documented Antique Corridors ({allCorridors.length})
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Click any documented corridor below to load it into the route
          comparison view above.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allCorridors.map((item) => (
            <button
              key={item.route.route_id}
              type="button"
              onClick={() => {
                setOriginId(item.origin.municipality_id);
                setDestinationId(item.destination.municipality_id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-teal-500"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-950">
                  <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  {item.route.direction === 'intra_municipality' ? (
                    <>
                      {item.origin.municipality_name}
                      <span className="font-normal text-slate-500">
                        {' '}
                        · local crossing
                      </span>
                    </>
                  ) : (
                    <>
                      {item.origin.municipality_name} →{' '}
                      {item.destination.municipality_name}
                    </>
                  )}
                </span>
                <VerificationBadges verification={item.route.verification} />
              </div>
              <p className="mt-1.5 text-xs text-teal-700 font-medium">
                {item.transportType.type_name}
              </p>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                {item.route.route_description}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
