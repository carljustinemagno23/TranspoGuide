import { useMemo, useState } from 'react';
import { Search, X, ArrowRight, MapPin, Bus, Route as RouteIcon, HelpCircle } from 'lucide-react';
import { performGlobalSearch } from '../services/searchService';
import { VerificationLabel } from './VerificationLabel';
import { VerificationBadges } from './VerificationBadges';
import type { LanguageCode } from '../types/database';

interface GlobalSearchBarProps {
  language: LanguageCode;
  onSelectMunicipality: (municipalityId: string) => void;
  onAskChatbotQuestion: (question: string) => void;
  onNavigatePage: (page: 'transportation' | 'routes' | 'municipalities') => void;
}

export function GlobalSearchBar({
  language,
  onSelectMunicipality,
  onAskChatbotQuestion,
  onNavigatePage,
}: GlobalSearchBarProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => performGlobalSearch(query), [query]);
  const hasQuery = query.trim().length > 0;

  return (
    <div className="w-full">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <label htmlFor="global-search-input" className="sr-only">
          Search municipalities, transportation types, routes, terminals, and FAQs
        </label>
        <input
          id="global-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Antique municipalities, routes, terminals, jeepneys, or FAQs (English / Filipino / Kinaray-a)..."
          className="h-12 w-full rounded-xl border border-slate-200 bg-white pr-11 pl-12 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {hasQuery && (
        <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {results.totalCount === 0 ? (
            <div className="py-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-800">
                No matching records found for “{query}”
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try searching one of Antique’s 18 municipalities (e.g., Culasi, Tibiao, Pandan, Sibalom), a vehicle type, or ask the multilingual chatbot.
              </p>
              <button
                type="button"
                onClick={() => onAskChatbotQuestion(query)}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sky-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-900"
              >
                <span>Ask the Chatbot about “{query}”</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs text-slate-500">
                <span>
                  Found <strong className="font-mono tabular-nums text-slate-900">{results.totalCount}</strong> matching records across Antique Province
                </span>
              </div>

              {results.municipalities.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Municipalities ({results.municipalities.length})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {results.municipalities.slice(0, 6).map((m) => (
                      <button
                        key={m.municipality_id}
                        type="button"
                        onClick={() => onSelectMunicipality(m.municipality_id)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-teal-500 hover:bg-teal-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-sky-950">
                            {m.municipality_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {m.district_zone}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.transportationTypes.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Bus className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                    Transportation Types ({results.transportationTypes.length})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {results.transportationTypes.map((t) => (
                      <button
                        key={t.transportation_type_id}
                        type="button"
                        onClick={() => onNavigatePage('transportation')}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-teal-500"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {t.type_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {t.availability_note}
                          </p>
                        </div>
                        <VerificationLabel status={t.verification_status} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.routes.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <RouteIcon className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                    Routes ({results.routes.length})
                  </h4>
                  <div className="space-y-2">
                    {results.routes.slice(0, 4).map((r) => (
                      <button
                        key={r.route.route_id}
                        type="button"
                        onClick={() => onNavigatePage('routes')}
                        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-teal-500"
                      >
                        <div>
                          <p className="text-sm font-semibold text-sky-950">
                            {r.origin.municipality_name} → {r.destination.municipality_name}
                            <span className="ml-2 text-xs font-medium text-teal-700">
                              ({r.transportType.type_name})
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">
                            {r.route.route_description}
                          </p>
                        </div>
                        <VerificationBadges verification={r.route.verification} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.terminals.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Terminals & Loading Areas ({results.terminals.length})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {results.terminals.map((term) => (
                      <div
                        key={term.terminal_id}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-slate-900">
                            {term.terminal_name}
                          </p>
                          <VerificationLabel status={term.verification_status} />
                        </div>
                        <p className="mt-1 text-slate-600">
                          {term.address_or_location}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.faqs.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <HelpCircle className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                    Frequently Asked Questions ({results.faqs.length})
                  </h4>
                  <div className="space-y-2">
                    {results.faqs.slice(0, 4).map((faq) => {
                      const qText =
                        language === 'fil'
                          ? faq.question_fil
                          : language === 'kar'
                            ? faq.question_kar
                            : faq.question_en;
                      return (
                        <button
                          key={faq.faq_id}
                          type="button"
                          onClick={() => onAskChatbotQuestion(qText)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-sky-900 hover:border-teal-500 hover:bg-teal-50/40"
                        >
                          <span>{qText}</span>
                          <span className="ml-3 shrink-0 text-teal-700 font-semibold">
                            Open in Chatbot →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
