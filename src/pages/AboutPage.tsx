import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Globe,
  Play,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { dataSources } from '../services/databaseService';
import {
  runAllVerificationTests,
  type TestCaseResult,
} from '../tests/runSuite';

export function AboutPage() {
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);

  const handleRunTests = () => {
    const results = runAllVerificationTests();
    setTestResults(results);
  };

  const passedCount = testResults
    ? testResults.filter((r) => r.passed).length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-sky-950">
          About Antique Transportation Guide
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          An accessible, multilingual public transportation reference and
          deterministic rule-based FAQ chatbot built specifically for residents,
          commuters, students, and visitors traveling within Antique Province,
          Philippines.
        </p>
      </div>

      {/* Overview & Objectives */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-xl font-bold text-sky-950">
            Project Overview & Objectives
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Navigating provincial buses, inter-town jeepneys, municipal
            tricycles, commuter vans, and coastal island boats across Antique can
            be challenging for first-time visitors and daily commuters alike.
            This platform organizes municipal transport availability, corridor
            descriptions, terminals, and frequently asked travel questions into
            one structured database.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li>
              • Make verified Antique transportation information searchable and
              easy to navigate on mobile and desktop.
            </li>
            <li>
              • Support commuters in English, Filipino/Tagalog, and Kinaray-a
              without relying on generative AI guesses.
            </li>
            <li>
              • Clearly distinguish verified guidance from pending-verification
              fares, timetables, and demonstration records.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-xl font-bold text-sky-950">
            Geographic Scope & Coverage
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            This system exclusively covers the{' '}
            <strong>18 municipalities of Antique Province</strong>—from Anini-y
            in the south to Libertad and the island municipality of Caluya in
            the north. It intentionally does not cover the rest of Panay Island.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <h3 className="font-semibold text-sky-950">
                Supported Languages
              </h3>
              <p className="mt-1 text-slate-600">
                English · Filipino/Tagalog · Kinaray-a
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-sky-950">
                Transportation Types
              </h3>
              <p className="mt-1 text-slate-600">
                Jeepneys · Public Buses · Tricycles · Passenger Vans · Ferries &
                Boats · Taxis (availability unverified)
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How the Chatbot Works */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2 text-teal-700">
          <Globe className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-sky-950">
            How the Deterministic Rule-Based Chatbot Works
          </h2>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Unlike generative AI chatbots, every response comes deterministically
          from our predefined FAQ rule engine and structured relational database.
          No external AI API is called during chat interactions, and no fare,
          schedule, or terminal is ever invented.
        </p>

        <ol className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              step: '01. Normalize',
              desc: 'Receives the message, identifies the active language, and normalizes punctuation and diacritics.',
            },
            {
              step: '02. Keywords & Intent',
              desc: 'Matches multilingual keywords across 11 supported intents (routes, fares, schedules, terminals, etc.).',
            },
            {
              step: '03. Entity Extraction',
              desc: 'Extracts mentioned Antique municipalities (including aliases) and transportation vehicle types.',
            },
            {
              step: '04. Database Lookup',
              desc: 'Queries verified FAQ entries, routes, terminals, and data source verification dates.',
            },
            {
              step: '05. Honest Output',
              desc: 'Returns the localized response or explicitly marks missing/unverified details as unavailable.',
            },
          ].map((item) => (
            <li
              key={item.step}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="font-display text-sm font-bold text-sky-950">
                {item.step}
              </p>
              <p className="mt-1.5 leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Disclaimers & Data Sources */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-amber-900">
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">
              Information Verification Disclaimer
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-amber-950/90">
            Transportation schedules, local tricycle tariffs, LTFRB fare
            matrices, and sea crossings in Antique Province are subject to
            change by operators, municipal ordinances, and Philippine Coast
            Guard weather advisories. Where exact peso fares or timetables have
            not yet been verified directly, this application marks them{' '}
            <strong>Pending verification</strong> or{' '}
            <strong>Information unavailable</strong>.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-amber-900">
            <strong>Kinaray-a Language Note:</strong> Kinaray-a FAQ entries are
            structured community-oriented translations and must be reviewed by a
            competent local Kinaray-a speaker prior to official municipal
            publication.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2 text-sky-950">
            <Database className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">
              Data Sources & Verification Registry
            </h2>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Source ID</th>
                  <th className="px-3 py-2">Name & Reference</th>
                  <th className="px-3 py-2">Last Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataSources.map((src) => (
                  <tr key={src.source_id} className="align-top">
                    <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                      {src.source_id}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900">
                        {src.source_name}
                      </p>
                      <p className="mt-0.5 text-slate-600">{src.reference}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {src.verification_date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Interactive Automated Verification Suite */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-sky-950">
              Automated Rule-Based Chatbot & Database Verification Tests
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Execute deterministic tests verifying the 18-municipality scope,
              database queries, English/Filipino/Kinaray-a matching, unknown
              fallback, and search.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunTests}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-900"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run Verification Suite</span>
          </button>
        </div>

        {testResults && (
          <div className="mt-5 space-y-3">
            <p className="text-sm font-semibold text-emerald-700 font-mono tabular-nums">
              {passedCount} / {testResults.length} verification checks passed
            </p>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {testResults.map((res) => (
                <div
                  key={res.id}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  {res.passed ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900">
                      <span className="font-mono text-slate-500">{res.id}</span>{' '}
                      · {res.name}
                    </p>
                    <p className="mt-0.5 text-slate-600">{res.details}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
