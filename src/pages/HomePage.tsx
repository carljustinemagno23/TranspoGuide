import { useState } from 'react';
import {
  ArrowRight,
  Bus,
  Compass,
  HelpCircle,
  MapPin,
  MessageSquare,
  Route as RouteIcon,
  ShieldCheck,
  CarTaxiFront,
} from 'lucide-react';
import {
  getDataStatistics,
  getMunicipalityDetails,
  municipalities,
  transportationTypes,
} from '../services/databaseService';
import { SUGGESTED_QUESTIONS } from '../services/chatbotEngine';
import { MunicipalityArtwork } from '../components/MunicipalityArtwork';
import { VerificationLabel } from '../components/VerificationLabel';
import { GlobalSearchBar } from '../components/GlobalSearchBar';
import type { LanguageCode } from '../types/database';
import type { ActivePage } from '../components/Navbar';

interface HomePageProps {
  language: LanguageCode;
  onOpenChatbot: (initialQuestion?: string) => void;
  onNavigate: (page: ActivePage) => void;
  onSelectMunicipality: (municipalityId: string) => void;
}

export function HomePage({
  language,
  onOpenChatbot,
  onNavigate,
  onSelectMunicipality,
}: HomePageProps) {
  const stats = getDataStatistics();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-sky-950 text-white">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/antique_coast_hero_1797241560087.jpg"
            alt="Coastal road overlooking the Sulu Sea and green mountains in Antique Province, Philippines"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-sky-950/90 via-sky-950/75 to-teal-950/55"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-teal-200">
              Antique Province, Western Visayas · 18 Municipalities
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.75rem)] leading-[1.1] font-bold tracking-tight text-white [text-wrap:balance]">
              Explore Antique with Ease
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-100 sm:text-lg">
              Your transportation information companion in Antique Province.
              Look up verified transport categories, municipal corridors,
              terminals, and multilingual FAQ answers in English, Filipino, and
              Kinaray-a.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenChatbot()}
                className="inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Ask the Chatbot</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('transportation')}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Explore Transportation</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Information Cards (Verified Database Counts Only) */}
      <section
        aria-label="Verified database summary"
        className="mx-auto -mt-20 relative z-10 max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('municipalities')}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-teal-500"
          >
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-xs font-medium text-slate-500">
                Geographic Coverage
              </span>
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-sky-950 tabular-nums">
              {stats.municipalities}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              18 Municipalities
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Exclusively Antique Province
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('transportation')}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-teal-500"
          >
            <div className="flex items-center justify-between text-sky-700">
              <span className="text-xs font-medium text-slate-500">
                Transport Categories
              </span>
              <Bus className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-sky-950 tabular-nums">
              {stats.transportationTypesVerified}
              <span className="ml-1 text-base font-normal text-slate-400">
                / {stats.transportationTypes}
              </span>
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              Available Transportation Types
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Verified active modes (taxis unverified)
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('routes')}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-teal-500"
          >
            <div className="flex items-center justify-between text-teal-700">
              <span className="text-xs font-medium text-slate-500">
                Documented Corridors
              </span>
              <RouteIcon className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-sky-950 tabular-nums">
              {stats.productionRoutes}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              Transportation Routes
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {stats.verifiedCorridors} with a verified corridor · demo entries
              excluded
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenChatbot()}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-teal-500"
          >
            <div className="flex items-center justify-between text-sky-700">
              <span className="text-xs font-medium text-slate-500">
                Rule-Based Knowledge
              </span>
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-sky-950 tabular-nums">
              {stats.faqs}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              Frequently Asked Questions
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              English · Filipino · Kinaray-a
            </p>
          </button>
        </div>
      </section>

      {/* Verification snapshot — dimensions are never summed into one badge */}
      <section
        aria-label="Verification status summary"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-sky-950">
              Verification Snapshot
            </h2>
            <p className="text-xs text-slate-500">
              Schema v{stats.schemaVersion} · each dimension is counted
              independently
            </p>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Verified corridors', value: stats.verifiedCorridors },
              { label: 'Verified operations', value: stats.verifiedOperational },
              { label: 'Verified fares', value: stats.verifiedTariffs },
              { label: 'Verified schedules', value: stats.verifiedSchedules },
              { label: 'Pending verification', value: stats.pendingVerification },
              { label: 'Unverified records', value: stats.unverifiedRecords },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
              >
                <dt className="text-[11px] leading-tight font-medium text-slate-500">
                  {item.label}
                </dt>
                <dd className="mt-0.5 font-display text-xl font-bold text-sky-950 tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Fares, schedules and operational details are counted only when their
            own dimension is verified. {stats.routesMissingFare} of{' '}
            {stats.productionRoutes} routes have no fare record and{' '}
            {stats.routesMissingSchedule} have no schedule record.
          </p>
        </div>
      </section>

      {/* Global Search Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-slate-100/70 p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-sky-950">
                Search Transportation & Municipality Records
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Search across municipalities, transport types, corridors,
                terminals, and multilingual FAQs.
              </p>
            </div>
          </div>
          <GlobalSearchBar
            language={language}
            onSelectMunicipality={onSelectMunicipality}
            onAskChatbotQuestion={(q) => onOpenChatbot(q)}
            onNavigatePage={(p) => onNavigate(p)}
          />
        </div>
      </section>

      {/* Transportation Categories Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-sky-950 sm:text-3xl">
              Transportation in Antique Province
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Availability differs between coastal highway towns, inland
              mountain municipalities, and island communities. Only verified
              transportation capabilities are shown.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transportation')}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-sky-800 hover:text-teal-700"
          >
            <span>Open full directory</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {transportationTypes.map((type) => (
            <article
              key={type.transportation_type_id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              {type.image ? (
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  <img
                    src={type.image}
                    alt={`${type.type_name} in Antique Province`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center bg-slate-100 p-6 text-center text-slate-500">
                  <CarTaxiFront className="h-12 w-12 text-slate-400" aria-hidden="true" />
                  <p className="mt-3 text-xs font-medium text-slate-600">
                    No verified metered taxi image or service record
                  </p>
                </div>
              )}

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-sky-950">
                    {type.type_name}
                  </h3>
                  <VerificationLabel status={type.verification_status} />
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  {type.description}
                </p>
                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {type.availability_note}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* All 18 Municipalities Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-sky-950 sm:text-3xl">
              All 18 Municipalities of Antique
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Browse verified municipal profiles, known terminals and loading
              areas, and available corridor connections from Anini-y in the
              south to Caluya and Libertad in the north.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('municipalities')}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-sky-800 hover:text-teal-700"
          >
            <span>Explore municipality directory</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {municipalities.map((mun) => {
            const details = getMunicipalityDetails(mun.municipality_id);
            const modesSummary =
              details?.availableTypes.map((t) => t.type_name).join(' · ') ||
              'Pending verification';

            return (
              <article
                key={mun.municipality_id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-teal-500"
              >
                <MunicipalityArtwork municipality={mun} />

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-sky-950">
                      {mun.municipality_name}
                    </h3>
                    <VerificationLabel status={mun.verification_status} />
                  </div>

                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {mun.description}
                  </p>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="text-xs font-medium text-emerald-700">
                      Available modes: <span className="text-slate-700 font-normal">{modesSummary}</span>
                    </p>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => onSelectMunicipality(mun.municipality_id)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-sky-900 transition-colors hover:border-teal-600 hover:bg-teal-50"
                    >
                      <span>View details</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Chatbot Introduction Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 overflow-hidden rounded-2xl border border-slate-200 bg-sky-950 p-6 text-white sm:p-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Deterministic Rule-Based FAQ Engine · Zero Fabricated Answers
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                Multilingual Transportation Assistant for Antique
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100 sm:text-base">
                Get structured answers in <strong>English</strong>,{' '}
                <strong>Filipino/Tagalog</strong>, or{' '}
                <strong>Kinaray-a</strong>. Our chatbot matches your question
                against verified database records for routes, terminals,
                municipality transport options, and island jump-off guides—and
                transparently marks any unverified fares or timetables.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenChatbot()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-500"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>Open Multilingual Chatbot</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-teal-200 hover:text-white"
              >
                <span>How verification & rules work</span>
                <Compass className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-sky-800 bg-sky-900/60 p-5 lg:col-span-5">
            <h3 className="font-display text-sm font-semibold text-teal-200">
              Try a verified question now
            </h3>
            <div className="mt-3 flex flex-col gap-2">
              {SUGGESTED_QUESTIONS.slice(0, 5).map((sq) => (
                <button
                  key={sq.id}
                  type="button"
                  onClick={() => onOpenChatbot(sq[language])}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-sky-800 bg-sky-950/60 px-3.5 py-2.5 text-left text-xs font-medium text-sky-50 transition-colors hover:border-teal-500 hover:bg-sky-900"
                >
                  <span>{sq[language]}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-teal-300" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
