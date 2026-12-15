import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  HelpCircle,
  MapPin,
  MessageSquare,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import {
  getMunicipalityDetails,
  municipalities,
} from '../services/databaseService';
import { normalizeText } from '../services/chatbotEngine';
import { MunicipalityArtwork } from '../components/MunicipalityArtwork';
import { VerificationBadges } from '../components/VerificationBadges';
import { VerificationLabel } from '../components/VerificationLabel';
import type { LanguageCode, Municipality } from '../types/database';

interface MunicipalitiesPageProps {
  selectedMunicipalityId: string | null;
  onSelectMunicipality: (id: string | null) => void;
  language: LanguageCode;
  onAskChatbot: (question: string) => void;
}

type ZoneFilter =
  | 'all'
  | Municipality['district_zone'];

export function MunicipalitiesPage({
  selectedMunicipalityId,
  onSelectMunicipality,
  language,
  onAskChatbot,
}: MunicipalitiesPageProps) {
  const [search, setSearch] = useState('');
  const [zone, setZone] = useState<ZoneFilter>('all');

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return municipalities.filter((m) => {
      if (zone !== 'all' && m.district_zone !== zone) return false;
      if (q) {
        const hay = normalizeText(
          `${m.municipality_name} ${m.description} ${m.nearby_destinations.join(' ')} ${m.district_zone}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, zone]);

  const details = useMemo(() => {
    if (!selectedMunicipalityId) return null;
    return getMunicipalityDetails(selectedMunicipalityId);
  }, [selectedMunicipalityId]);

  if (details) {
    const { municipality, routes, terminals, faqs, availableTypes, source } =
      details;

    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectMunicipality(null)}
          className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-sky-800 hover:text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to all 18 municipalities</span>
        </button>

        {/* Consistent Municipality Detail Header */}
        <div className="mt-6 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
          <div className="lg:col-span-5">
            <MunicipalityArtwork
              municipality={municipality}
              aspectClass="aspect-[4/3] lg:h-full"
            />
          </div>
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-teal-700">
                  {municipality.district_zone} · Province of Antique
                </span>
                <VerificationLabel status={municipality.verification_status} />
              </div>

              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-sky-950">
                {municipality.municipality_name}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                {municipality.description}
              </p>

              <div className="mt-5">
                <h2 className="text-xs font-semibold text-slate-500">
                  Nearby Destinations & Landmarks
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {municipality.nearby_destinations.join(' · ')}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
              <span className="text-xs text-slate-500">
                Source: {source?.source_name ?? 'Antique LGU Reference'}
              </span>
              <button
                type="button"
                onClick={() =>
                  onAskChatbot(
                    `What transportation is available in ${municipality.municipality_name}?`
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-900"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ask Chatbot about {municipality.municipality_name}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Consistent 4-Block Detail Layout */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Transportation Options */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-sky-950">
              Transportation Options
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Documented transportation categories serving{' '}
              {municipality.municipality_name}.
            </p>
            <div className="mt-4 space-y-3">
              {availableTypes.length === 0 && (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                  No transportation category is currently recorded for{' '}
                  {municipality.municipality_name}. Availability is only shown
                  when a supporting route or terminal record exists.
                </p>
              )}
              {availableTypes.map((t) => (
                <div
                  key={t.transportation_type_id}
                  className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {t.type_name}
                    </span>
                    <VerificationLabel status={t.verification_status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {t.availability_note}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Known Terminals or Loading Areas */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-sky-950">
              Known Terminals & Loading Areas
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Verified or pending-verification loading points within{' '}
              {municipality.municipality_name}.
            </p>
            {terminals.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                Dedicated terminal address records for{' '}
                {municipality.municipality_name} are currently pending
                verification. Passengers generally board provincial buses or
                jeepneys at the town Poblacion highway stop or public market.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {terminals.map((term) => (
                  <div
                    key={term.terminal_id}
                    className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        {term.terminal_name}
                      </span>
                      <VerificationLabel status={term.verification_status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {term.address_or_location}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Contact: {term.contact_information}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Available Routes */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-sky-950">
              <RouteIcon className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Available Routes</span>
            </h2>
            {routes.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                Specific point-to-point route records for{' '}
                {municipality.municipality_name} are currently pending
                verification in the database.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {routes.map((r) => (
                  <div
                    key={r.route.route_id}
                    className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-sky-950">
                        {r.route.direction === 'intra_municipality' ? (
                          <>
                            {r.origin.municipality_name}{' '}
                            <span className="font-normal text-slate-500">
                              · local crossing
                            </span>
                          </>
                        ) : (
                          <>
                            {r.origin.municipality_name}{' '}
                            {r.route.direction === 'bidirectional' ? '↔' : '→'}{' '}
                            {r.destination.municipality_name}
                          </>
                        )}
                      </span>
                      <VerificationBadges verification={r.route.verification} />
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-teal-700">
                      {r.transportType.type_name}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {r.route.route_description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Municipality FAQs */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-sky-950">
              <HelpCircle className="h-4 w-4 text-sky-700" aria-hidden="true" />
              <span>Frequently Asked Questions</span>
            </h2>
            {faqs.length === 0 ? (
              <div className="mt-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                <p>
                  No municipality-specific FAQ entries have been published yet
                  for {municipality.municipality_name}. You can still query the
                  chatbot for general corridor and municipal guidance.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onAskChatbot(
                      `Tell me about transportation in ${municipality.municipality_name}`
                    )
                  }
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 font-semibold text-sky-800 hover:text-teal-700"
                >
                  <span>Ask chatbot now</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {faqs.map((faq) => {
                  const q =
                    language === 'fil'
                      ? faq.question_fil
                      : language === 'kar'
                        ? faq.question_kar
                        : faq.question_en;
                  const a =
                    language === 'fil'
                      ? faq.answer_fil
                      : language === 'kar'
                        ? faq.answer_kar
                        : faq.answer_en;
                  return (
                    <div
                      key={faq.faq_id}
                      className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                    >
                      <p className="text-sm font-semibold text-slate-900">
                        {q}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {a}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-sky-950">
          18 Municipalities of Antique Province
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Select any municipality to inspect verified transportation modes,
          documented terminals or highway stops, corridor links, and local
          destinations.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              'all',
              'Southern Antique',
              'Central Antique',
              'Northern Antique',
              'Island Municipality',
            ] as ZoneFilter[]
          ).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                zone === z
                  ? 'bg-white text-sky-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {z === 'all' ? 'All Zones (18)' : z}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="mun-search" className="sr-only">
            Search municipalities
          </label>
          <input
            id="mun-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or destination..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Municipality Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Compass className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-2 font-display text-base font-semibold text-slate-900">
            No municipalities match “{search}”
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setZone('all');
            }}
            className="mt-3 cursor-pointer text-xs font-semibold text-sky-800 hover:text-teal-700"
          >
            Reset municipality filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mun) => {
            const det = getMunicipalityDetails(mun.municipality_id);
            const modes =
              det?.availableTypes.map((t) => t.type_name).join(' · ') ?? '';
            return (
              <article
                key={mun.municipality_id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-teal-500"
              >
                <MunicipalityArtwork municipality={mun} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-sky-950">
                      {mun.municipality_name}
                    </h2>
                    <VerificationLabel status={mun.verification_status} />
                  </div>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {mun.description}
                  </p>
                  <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <strong className="text-emerald-700">Modes:</strong> {modes}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectMunicipality(mun.municipality_id)}
                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-sky-900 transition-colors hover:border-teal-600 hover:bg-teal-50"
                  >
                    <span>View details</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
