/**
 * Database-backed answer builders.
 *
 * Each handler maps one intent to a deterministic answer. Structured data comes
 * from the Phase 3 route finder, so the chatbot and the Route Finder page can
 * never disagree about a corridor, fare status or schedule status.
 */
import type {
  ChatbotIntent,
  FAQRecord,
  LanguageCode,
  Municipality,
  TerminalRecord,
  VerificationStatus,
} from '../../types/database';
import {
  fares,
  faqs,
  getMunicipalityDetails,
  getSourceById,
  getVerifiedDatabaseCounts,
  municipalities,
  schedules,
  terminals,
  transportationTypes,
} from '../databaseService';
import {
  DEFAULT_FILTERS,
  getDocumentedCorridors,
  getTransportationTypeOptions,
  searchRoutes,
  type RouteOption,
  type RouteSearchResult,
} from '../routeFinderService';
import type { Analysis } from './analyze';
import { GUIDANCE_INTENTS, INTENT_BY_ID, type IntentId } from './intents';
import {
  LANGUAGE_NAMES,
  template,
} from './responses';
import type {
  AnswerKind,
  ChatbotEngineMeta,
  ChatbotFollowUp,
  ChatbotResponse,
  StructuredChatbotCard,
} from './types';

const municipalityById = new Map(
  municipalities.map((municipality) => [
    municipality.municipality_id,
    municipality,
  ])
);

const languageName = (language: LanguageCode) => LANGUAGE_NAMES[language];

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function search(
  originId: string,
  destinationId: string,
  transportationTypeId = 'all'
): RouteSearchResult | null {
  const outcome = searchRoutes({
    originId,
    destinationId,
    transportationTypeId,
    filters: { ...DEFAULT_FILTERS },
  });
  return outcome.status === 'ok' ? outcome.result : null;
}

function fareTextFor(
  option: RouteOption,
  language: LanguageCode
): { text: string; note: string | null } {
  if (option.fare.status === 'verified') {
    return {
      text: option.fare.displayAmount ?? template('not_recorded', language),
      note: null,
    };
  }
  if (option.fare.status === 'pending') {
    return {
      text: template('unverified_fare_note', language),
      note: option.fare.recordedText,
    };
  }
  if (option.fare.status === 'unavailable') {
    return {
      text: template('unavailable_fare', language),
      note: option.fare.recordedText,
    };
  }
  return { text: template('no_fare_record', language), note: null };
}

function scheduleTextFor(
  option: RouteOption,
  language: LanguageCode
): { text: string; note: string | null } {
  const schedule = option.schedule;
  if (schedule.status === 'verified') {
    const parts = [schedule.departureText, schedule.daysText].filter(Boolean);
    return {
      text: parts.length > 0 ? parts.join(' · ') : template('not_recorded', language),
      note: null,
    };
  }
  if (schedule.status === 'unavailable') {
    return { text: template('unavailable_schedule', language), note: null };
  }
  if (schedule.status === 'pending') {
    const recorded = [schedule.departureText, schedule.daysText]
      .filter(Boolean)
      .join(' · ');
    return {
      text: recorded
        ? `${recorded} — ${template('unverified_schedule_note', language)}`
        : template('unverified_schedule_note', language),
      note: null,
    };
  }
  return { text: template('no_schedule_record', language), note: null };
}

function cardFromOption(
  option: RouteOption,
  language: LanguageCode,
  transferVia?: string
): StructuredChatbotCard {
  const fare = fareTextFor(option, language);
  const schedule = scheduleTextFor(option, language);
  return {
    routeId: option.route.route_id,
    origin: option.origin.municipality_name,
    destination: option.destination.municipality_name,
    transportationType: option.transportType.type_name,
    operatorName: option.operator.operator_name,
    routeDescription: option.route.route_description,
    directionLabel: option.directionLabel,
    fareText: fare.text,
    fareStatus: option.fare.status,
    fareNote: fare.note,
    scheduleText: schedule.text,
    scheduleStatus: option.schedule.status,
    scheduleNote: schedule.note,
    travelTimeText:
      option.travelTimeMinutes !== null
        ? option.travelTimeLabel
        : template('not_recorded', language),
    distanceText:
      option.distanceKm !== null
        ? option.distanceLabel
        : template('not_recorded', language),
    boardingPoint: option.boardingLocation,
    dropoffPoint: option.dropoffLocation,
    intermediateStops: option.intermediateStops.map((stop) => stop.name),
    verificationStatus: option.route.verification_status,
    verification: option.verification,
    sourceName: option.source.source_name,
    lastVerifiedDate: option.source.verification_date,
    transferVia,
  };
}

function terminalsFromOptions(options: RouteOption[]): TerminalRecord[] {
  const seen = new Set<string>();
  const collected: TerminalRecord[] = [];
  for (const option of options) {
    for (const terminal of [option.terminals.origin, option.terminals.destination]) {
      if (!terminal || seen.has(terminal.terminal_id)) continue;
      seen.add(terminal.terminal_id);
      collected.push(terminal);
    }
  }
  return collected;
}

function combineStatus(options: RouteOption[]): VerificationStatus {
  if (options.length === 0) return 'Information unavailable';
  const statuses = options.map((option) => option.route.verification_status);
  if (statuses.every((status) => status === 'Verified')) return 'Verified';
  if (
    statuses.some(
      (status) => status === 'Verified' || status === 'Pending verification'
    )
  ) {
    return 'Pending verification';
  }
  return 'Information unavailable';
}

function unique(values: string[]): string[] {
  return values.filter((value, index) => value.length > 0 && values.indexOf(value) === index);
}

function transferCards(
  journeys: RouteSearchResult['transfers'],
  language: LanguageCode,
  limit = 2
): StructuredChatbotCard[] {
  const cards: StructuredChatbotCard[] = [];
  const seen = new Set<string>();

  for (const journey of journeys.slice(0, limit)) {
    const marker = template('transfer_marker', language, {
      place: journey.transferMunicipality.municipality_name,
    });
    for (const leg of [journey.leg1, journey.leg2]) {
      if (seen.has(leg.key)) continue;
      seen.add(leg.key);
      cards.push(cardFromOption(leg, language, marker));
    }
  }

  return cards;
}

function transferLegs(
  journeys: RouteSearchResult['transfers']
): RouteOption[] {
  const seen = new Set<string>();
  const legs: RouteOption[] = [];
  for (const journey of journeys) {
    for (const leg of [journey.leg1, journey.leg2]) {
      if (seen.has(leg.key)) continue;
      seen.add(leg.key);
      legs.push(leg);
    }
  }
  return legs;
}

function sourceNoteFor(
  options: RouteOption[],
  fallback = 'Antique Transportation Guide database'
): string {
  const first = options[0];
  if (!first) return fallback;
  return `${first.source.source_name} (verified ${first.source.verification_date})`;
}

/* ------------------------------------------------------------------ */
/* Follow-up suggestions                                               */
/* ------------------------------------------------------------------ */

function followUp(label: string, prompt: string): ChatbotFollowUp {
  return { label, prompt };
}

function pairFollowUps(
  language: LanguageCode,
  origin: string,
  destination: string
): ChatbotFollowUp[] {
  return [
    followUp(
      template('prompt_fare', language, { origin, destination }),
      template('prompt_fare', language, { origin, destination })
    ),
    followUp(
      template('prompt_schedule', language, { origin, destination }),
      template('prompt_schedule', language, { origin, destination })
    ),
    followUp(
      template('prompt_alternative', language, { origin, destination }),
      template('prompt_alternative', language, { origin, destination })
    ),
  ];
}

function municipalityFollowUps(
  language: LanguageCode,
  municipality: string
): ChatbotFollowUp[] {
  return [
    followUp(
      template('prompt_terminal', language, { municipality }),
      template('prompt_terminal', language, { municipality })
    ),
    followUp(
      template('prompt_type', language, { municipality }),
      template('prompt_type', language, { municipality })
    ),
  ];
}

function exampleFollowUps(language: LanguageCode): ChatbotFollowUp[] {
  return [
    followUp(
      template('prompt_example_route', language),
      template('prompt_example_route', language)
    ),
    followUp(
      template('prompt_example_fare', language),
      template('prompt_example_fare', language)
    ),
    followUp(
      template('prompt_example_destination', language),
      template('prompt_example_destination', language)
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Response assembly                                                   */
/* ------------------------------------------------------------------ */

interface ResponseDraft {
  text: string;
  intent?: ChatbotIntent | 'fallback';
  cards?: StructuredChatbotCard[];
  terminals?: TerminalRecord[];
  verificationStatus?: VerificationStatus;
  sourceNote?: string;
  answerKind?: AnswerKind;
  matchedFaqId?: string;
  followUps?: ChatbotFollowUp[];
  meta?: Partial<ChatbotEngineMeta>;
}

function build(analysis: Analysis, draft: ResponseDraft): ChatbotResponse {
  const language = analysis.selectedLanguage;
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    language,
    intent:
      draft.intent ??
      (analysis.intent === 'fallback' ? 'fallback' : analysis.intent),
    text: draft.text,
    matchedFaqId: draft.matchedFaqId,
    detectedMunicipalities: analysis.municipalities.map(
      (municipality) => municipality.municipality_name
    ),
    detectedTransportTypes: analysis.types.map((type) => type.type_name),
    structuredCards: draft.cards ?? [],
    terminals: draft.terminals ?? [],
    verificationStatus: draft.verificationStatus ?? 'Information unavailable',
    sourceNote:
      draft.sourceNote ?? 'Antique Transportation Guide rule-based engine',
    timestamp: new Date().toISOString(),
    confidence: analysis.confidence,
    detectedLanguage: analysis.detectedLanguage,
    answerKind: draft.answerKind ?? 'database',
    followUps: draft.followUps ?? [],
    meta: {
      direct: 0,
      transfers: 0,
      hiddenByFilters: 0,
      ...draft.meta,
    },
  };
}

function faqAnswer(faq: FAQRecord, language: LanguageCode): string {
  if (language === 'fil') return faq.answer_fil;
  if (language === 'kar') return faq.answer_kar;
  return faq.answer_en;
}

function curatedResponse(
  analysis: Analysis,
  faq: FAQRecord,
  extraText = ''
): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const cards: StructuredChatbotCard[] = [];

  if (faq.related_route_id) {
    const option = getDocumentedCorridors().find(
      (candidate) => candidate.route.route_id === faq.related_route_id
    );
    if (option) cards.push(cardFromOption(option, language));
  }

  const matchedTerminals = faq.related_terminal_id
    ? terminals.filter(
        (terminal) =>
          terminal.terminal_id === faq.related_terminal_id &&
          !terminal.is_sample_demo
      )
    : [];

  const source = getSourceById(faq.source_id);

  return build(analysis, {
    text: [faqAnswer(faq, language), extraText].filter(Boolean).join('\n\n'),
    intent: faq.intent,
    cards,
    terminals: matchedTerminals,
    verificationStatus: faq.verification_status,
    sourceNote: source
      ? `${source.source_name} (verified ${source.verification_date})`
      : 'Antique Transportation Guide curated FAQ',
    answerKind: 'curated_faq',
    matchedFaqId: faq.faq_id,
    followUps: exampleFollowUps(language),
  });
}

/* ------------------------------------------------------------------ */
/* Intent handlers                                                     */
/* ------------------------------------------------------------------ */

function handleGreeting(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  return build(analysis, {
    text: analysis.isThanks
      ? template('thanks_reply', language)
      : template('greeting_reply', language),
    intent: 'greetings',
    verificationStatus: 'Verified',
    sourceNote: 'Curated greeting rule',
    answerKind: 'guidance',
    followUps: exampleFollowUps(language),
  });
}

function handleHelp(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  return build(analysis, {
    text: template('help_reply', language),
    intent: 'help_request',
    verificationStatus: 'Verified',
    sourceNote: 'Curated help rule',
    answerKind: 'guidance',
    followUps: exampleFollowUps(language),
  });
}

function handleScope(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  return build(analysis, {
    text: template('scope_guard', language),
    intent: 'general_faq',
    verificationStatus: 'Verified',
    sourceNote: 'Geographic scope policy: 18 Antique municipalities',
    answerKind: 'scope',
    followUps: exampleFollowUps(language),
  });
}

function handlePairNeeds(
  analysis: Analysis,
  origin: Municipality | undefined,
  destination: Municipality | undefined
): ChatbotResponse | null {
  const language = analysis.selectedLanguage;

  if (origin && destination && origin.municipality_id === destination.municipality_id) {
    return build(analysis, {
      text: template('same_municipality', language),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder direction rules',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  if (origin && destination) return null;

  const single = origin ?? destination;
  if (!single) return null;

  const details = getMunicipalityDetails(single.municipality_id);
  const modes =
    details && details.availableTypes.length > 0
      ? details.availableTypes.map((type) => type.type_name).join(', ')
      : template('not_recorded', language);

  const context = template('type_in_municipality', language, {
    municipality: single.municipality_name,
    modes,
    extra: '',
  });

  const promptText =
    analysis.singleRole === 'destination'
      ? template('need_origin', language)
      : analysis.singleRole === 'origin'
        ? template('need_destination', language)
        : template('one_municipality_route', language, {
            municipality: single.municipality_name,
          });

  return build(analysis, {
    text: `${promptText}\n\n${context}`,
    verificationStatus: single.verification_status,
    sourceNote: details?.source?.source_name ?? 'Municipalities dataset',
    answerKind: 'guidance',
    terminals: details?.terminals.slice(0, 3) ?? [],
    followUps: municipalityFollowUps(language, single.municipality_name),
  });
}

function handleRoute(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const [origin, destination] = analysis.municipalities;

  const needs = handlePairNeeds(analysis, origin, destination);
  if (needs) return needs;
  if (!origin || !destination) {
    return build(analysis, {
      text: template('need_origin', language),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  const requestedType = analysis.types[0];
  const result = search(
    origin.municipality_id,
    destination.municipality_id,
    requestedType?.transportation_type_id ?? 'all'
  );

  if (!result) {
    return build(analysis, {
      text: template('same_municipality', language),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  const { direct, transfers } = result;
  const pair = {
    origin: origin.municipality_name,
    destination: destination.municipality_name,
  };

  if (requestedType && direct.length === 0 && transfers.length === 0) {
    const unfiltered = search(origin.municipality_id, destination.municipality_id);
    const modes = unique(
      (unfiltered?.direct ?? []).map((option) => option.transportType.type_name)
    );
    const text =
      modes.length > 0
        ? template('type_not_recorded', language, {
            type: requestedType.type_name,
            ...pair,
            modes: modes.join(', '),
          })
        : template('type_not_recorded_no_modes', language, {
            type: requestedType.type_name,
            ...pair,
          });

    return build(analysis, {
      text,
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder type filter',
      followUps: [
        followUp(
          template('prompt_route', language, pair),
          template('prompt_route', language, pair)
        ),
        ...exampleFollowUps(language).slice(0, 2),
      ],
      meta: {
        direct: unfiltered?.direct.length ?? 0,
        transfers: unfiltered?.transfers.length ?? 0,
      },
    });
  }

  if (direct.length > 0) {
    const cards = direct.slice(0, 4).map((option) => cardFromOption(option, language));
    const intro = requestedType
      ? template('route_intro_type', language, {
          count: direct.length,
          type: requestedType.type_name,
          ...pair,
        })
      : template('route_intro', language, { count: direct.length, ...pair });

    const transferNote =
      transfers.length > 0
        ? `\n\n${template('route_has_transfers', language, { count: transfers.length })}`
        : '';

    return build(analysis, {
      text: `${intro}${transferNote}`,
      cards,
      terminals: terminalsFromOptions(direct),
      verificationStatus: combineStatus(direct),
      sourceNote: sourceNoteFor(direct),
      followUps: pairFollowUps(language, pair.origin, pair.destination),
      meta: {
        direct: direct.length,
        transfers: transfers.length,
        hiddenByFilters: result.meta.hiddenByFilters,
      },
    });
  }

  if (transfers.length > 0) {
    const legs = transferLegs(transfers.slice(0, 2));
    return build(analysis, {
      text: template('route_transfer_intro', language, {
        count: transfers.length,
        ...pair,
      }),
      cards: transferCards(transfers, language),
      terminals: terminalsFromOptions(legs),
      verificationStatus: combineStatus(legs),
      sourceNote: sourceNoteFor(legs),
      followUps: pairFollowUps(language, pair.origin, pair.destination),
      meta: { transfers: transfers.length },
    });
  }

  const reverseNote = result.meta.reverseRecordsExist
    ? `\n\n${template('no_route_reverse', language)}`
    : '';

  return build(analysis, {
    text: `${template('no_route', language, pair)}${reverseNote}`,
    verificationStatus: 'Information unavailable',
    sourceNote: 'Route Finder corridor search',
    followUps: exampleFollowUps(language),
  });
}

function handleFare(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const [origin, destination] = analysis.municipalities;

  if (!origin || !destination) {
    if (origin || destination) {
      const single = (origin ?? destination) as Municipality;
      const corridors = getDocumentedCorridors().filter(
        (option) =>
          option.fromMunicipalityId === single.municipality_id ||
          option.toMunicipalityId === single.municipality_id
      );
      return build(analysis, {
        text: `${template('fare_needs_endpoints', language)}\n\n${template(
          'type_in_municipality',
          language,
          {
            municipality: single.municipality_name,
            modes:
              unique(corridors.map((option) => option.transportType.type_name)).join(', ') ||
              template('not_recorded', language),
            extra: '',
          }
        )}`,
        verificationStatus: 'Pending verification',
        sourceNote: 'Fares dataset',
        answerKind: 'guidance',
        followUps: municipalityFollowUps(language, single.municipality_name),
      });
    }

    const productionFares = fares.filter((fare) => !fare.is_sample_demo);
    const verifiedFares = productionFares.filter(
      (fare) => fare.verification.status === 'Verified' && fare.amount !== null
    );
    return build(analysis, {
      text: template('fare_global', language, {
        total: productionFares.length,
        verified: verifiedFares.length,
      }),
      verificationStatus:
        productionFares.length > 0 && verifiedFares.length === productionFares.length
          ? 'Verified'
          : 'Pending verification',
      sourceNote: 'Fares dataset aggregate',
      answerKind: 'database',
      followUps: exampleFollowUps(language),
    });
  }

  const result = search(
    origin.municipality_id,
    destination.municipality_id,
    analysis.types[0]?.transportation_type_id ?? 'all'
  );
  const pair = {
    origin: origin.municipality_name,
    destination: destination.municipality_name,
  };

  if (!result || (result.direct.length === 0 && result.transfers.length === 0)) {
    return build(analysis, {
      text: template('fare_no_route', language, pair),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder corridor search',
      followUps: exampleFollowUps(language),
    });
  }

  const legs =
    result.direct.length > 0 ? result.direct : transferLegs(result.transfers);
  const cards = result.direct.length > 0
    ? result.direct.slice(0, 4).map((option) => cardFromOption(option, language))
    : transferCards(result.transfers, language);

  const fareStatuses = legs.map((leg) => leg.fare.status);
  const hasVerified = fareStatuses.includes('verified');
  const hasPending = fareStatuses.includes('pending');
  const hasUnavailable = fareStatuses.includes('unavailable');

  let text = hasVerified
    ? template('fare_verified', language)
    : hasPending
      ? template('fare_pending', language, pair)
      : hasUnavailable
        ? template('fare_unavailable', language, pair)
        : template('fare_not_recorded', language, pair);

  if (result.direct.length === 0) {
    text = `${text}\n\n${template('fare_transfer_note', language)}`;
  }

  return build(analysis, {
    text,
    cards,
    terminals: terminalsFromOptions(legs),
    verificationStatus: hasVerified
      ? 'Verified'
      : hasPending
        ? 'Pending verification'
        : 'Information unavailable',
    sourceNote: sourceNoteFor(legs, 'Fares dataset'),
    followUps: pairFollowUps(language, pair.origin, pair.destination),
    meta: {
      direct: result.direct.length,
      transfers: result.transfers.length,
    },
  });
}

function handleSchedule(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const [origin, destination] = analysis.municipalities;

  if (!origin || !destination) {
    const productionSchedules = schedules.filter(
      (schedule) => !schedule.is_sample_demo
    );
    const verified = productionSchedules.filter(
      (schedule) => schedule.verification.status === 'Verified'
    );

    return build(analysis, {
      text: template('schedule_global', language, {
        total: productionSchedules.length,
        verified: verified.length,
      }),
      intent: 'schedule_inquiry',
      verificationStatus:
        productionSchedules.length > 0 && verified.length === productionSchedules.length
          ? 'Verified'
          : 'Pending verification',
      sourceNote: 'Schedules dataset aggregate',
      followUps: exampleFollowUps(language),
    });
  }

  const result = search(
    origin.municipality_id,
    destination.municipality_id,
    analysis.types[0]?.transportation_type_id ?? 'all'
  );
  const pair = {
    origin: origin.municipality_name,
    destination: destination.municipality_name,
  };

  if (!result || (result.direct.length === 0 && result.transfers.length === 0)) {
    return build(analysis, {
      text: template('schedule_no_route', language, pair),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder corridor search',
      followUps: exampleFollowUps(language),
    });
  }

  if (result.direct.length === 0) {
    const legs = transferLegs(result.transfers.slice(0, 2));
    return build(analysis, {
      text: template('schedule_transfer_note', language),
      cards: transferCards(result.transfers, language),
      terminals: terminalsFromOptions(legs),
      verificationStatus: combineStatus(legs),
      sourceNote: sourceNoteFor(legs, 'Schedules dataset'),
      followUps: pairFollowUps(language, pair.origin, pair.destination),
      meta: { transfers: result.transfers.length },
    });
  }

  const statuses = result.direct.map((option) => option.schedule.status);
  const text = statuses.includes('verified')
    ? template('schedule_verified', language)
    : statuses.includes('pending')
      ? template('schedule_pending', language, pair)
      : statuses.includes('unavailable')
        ? template('schedule_unavailable', language, pair)
        : template('schedule_not_recorded', language, pair);

  return build(analysis, {
    text,
    cards: result.direct.slice(0, 4).map((option) => cardFromOption(option, language)),
    terminals: terminalsFromOptions(result.direct),
    verificationStatus: statuses.includes('verified')
      ? combineStatus(result.direct)
      : statuses.includes('pending')
        ? 'Pending verification'
        : 'Information unavailable',
    sourceNote: sourceNoteFor(result.direct, 'Schedules dataset'),
    followUps: pairFollowUps(language, pair.origin, pair.destination),
    meta: { direct: result.direct.length, transfers: result.transfers.length },
  });
}

function handleTravelTime(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const [origin, destination] = analysis.municipalities;

  if (!origin || !destination) {
    return build(analysis, {
      text: template('travel_time_global', language),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route duration fields (not collected yet)',
      followUps: exampleFollowUps(language),
    });
  }

  const result = search(origin.municipality_id, destination.municipality_id);
  const pair = {
    origin: origin.municipality_name,
    destination: destination.municipality_name,
  };

  if (!result || (result.direct.length === 0 && result.transfers.length === 0)) {
    return build(analysis, {
      text: template('no_route', language, pair),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder corridor search',
      followUps: exampleFollowUps(language),
    });
  }

  const legs =
    result.direct.length > 0 ? result.direct : transferLegs(result.transfers);
  const withDuration = legs.filter((leg) => leg.travelTimeMinutes !== null);
  const text =
    withDuration.length > 0
      ? template('travel_time_recorded', language, {
          minutes: withDuration[0].travelTimeMinutes ?? 0,
        })
      : template('travel_time_missing', language, pair);

  return build(analysis, {
    text,
    cards: result.direct.length > 0
      ? result.direct.slice(0, 4).map((option) => cardFromOption(option, language))
      : transferCards(result.transfers, language),
    verificationStatus: combineStatus(legs),
    sourceNote: sourceNoteFor(legs, 'Route duration fields'),
    followUps: pairFollowUps(language, pair.origin, pair.destination),
    meta: {
      direct: result.direct.length,
      transfers: result.transfers.length,
    },
  });
}

function handlePickup(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  let origin: Municipality | undefined;
  let destination: Municipality | undefined;
  if (analysis.municipalities.length >= 2) {
    [origin, destination] = analysis.municipalities;
  } else if (analysis.municipalities.length === 1) {
    if (analysis.singleRole === 'destination') {
      destination = analysis.municipalities[0];
    } else {
      origin = analysis.municipalities[0];
    }
  }

  if (origin && destination) {
    const result = search(origin.municipality_id, destination.municipality_id);
    const pair = {
      origin: origin.municipality_name,
      destination: destination.municipality_name,
    };

    if (!result) {
      return build(analysis, {
        text: template('same_municipality', language),
        verificationStatus: 'Information unavailable',
        answerKind: 'guidance',
        followUps: exampleFollowUps(language),
      });
    }

    if (result.direct.length > 0) {
      const points = unique(
        result.direct.map((option) => option.boardingLocation)
      );
      return build(analysis, {
        text: template('pickup_found', language, {
          ...pair,
          points: points.join(' · '),
        }),
        cards: result.direct.slice(0, 4).map((option) => cardFromOption(option, language)),
        terminals: terminalsFromOptions(result.direct),
        verificationStatus: combineStatus(result.direct),
        sourceNote: sourceNoteFor(result.direct),
        followUps: pairFollowUps(language, pair.origin, pair.destination),
        meta: { direct: result.direct.length, transfers: result.transfers.length },
      });
    }

    if (result.transfers.length > 0) {
      const first = result.transfers[0];
      return build(analysis, {
        text: template('pickup_transfer', language, {
          transfer: first.transferMunicipality.municipality_name,
          boarding: first.leg1.boardingLocation,
        }),
        cards: transferCards(result.transfers, language),
        terminals: terminalsFromOptions(transferLegs(result.transfers.slice(0, 1))),
        verificationStatus: combineStatus(transferLegs(result.transfers.slice(0, 1))),
        sourceNote: sourceNoteFor(transferLegs(result.transfers.slice(0, 1))),
        followUps: pairFollowUps(language, pair.origin, pair.destination),
        meta: { transfers: result.transfers.length },
      });
    }

    return build(analysis, {
      text: template('pickup_missing', language, pair),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  if (destination && !origin) {
    return build(analysis, {
      text: template('pickup_needs_origin_destination', language, {
        destination: destination.municipality_name,
      }),
      verificationStatus: destination.verification_status,
      sourceNote: 'Route boarding points',
      answerKind: 'guidance',
      followUps: municipalityFollowUps(language, destination.municipality_name),
    });
  }

  if (origin) {
    const points = unique(
      getDocumentedCorridors()
        .filter((option) => option.fromMunicipalityId === origin.municipality_id)
        .map((option) => option.boardingLocation)
    );
    return build(analysis, {
      text:
        points.length > 0
          ? template('pickup_from_municipality', language, {
              municipality: origin.municipality_name,
              points: points.join(' · '),
            })
          : template('pickup_missing', language, {
              origin: origin.municipality_name,
              destination: template('need_destination', language),
            }),
      verificationStatus: origin.verification_status,
      sourceNote: 'Route boarding points',
      answerKind: 'database',
      followUps: municipalityFollowUps(language, origin.municipality_name),
    });
  }

  return build(analysis, {
    text: template('pickup_needs_origin', language),
    verificationStatus: 'Information unavailable',
    answerKind: 'guidance',
    followUps: exampleFollowUps(language),
  });
}

function handleTerminal(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const municipality = analysis.municipalities[0];
  const requestedType = analysis.types[0];

  if (municipality) {
    const matched = terminals.filter(
      (terminal) =>
        !terminal.is_sample_demo &&
        terminal.municipality_id === municipality.municipality_id &&
        (!requestedType ||
          terminal.transportation_type_id ===
            requestedType.transportation_type_id)
    );

    if (matched.length > 0) {
      const allVerified = matched.every(
        (terminal) => terminal.verification_status === 'Verified'
      );
      return build(analysis, {
        text: template('terminal_found', language, {
          count: matched.length,
          municipality: municipality.municipality_name,
        }),
        intent: 'terminal_location',
        terminals: matched,
        verificationStatus: allVerified ? 'Verified' : 'Pending verification',
        sourceNote: 'Terminals dataset',
        followUps: municipalityFollowUps(language, municipality.municipality_name),
      });
    }

    const boarding = unique(
      getDocumentedCorridors()
        .filter(
          (option) =>
            option.fromMunicipalityId === municipality.municipality_id ||
            option.toMunicipalityId === municipality.municipality_id
        )
        .map((option) => option.boardingLocation)
    );

    const boardingLine =
      boarding.length > 0
        ? template('pickup_from_municipality', language, {
            municipality: municipality.municipality_name,
            points: boarding.slice(0, 3).join(' · '),
          })
        : template('not_recorded', language);

    return build(analysis, {
      text: template('terminal_none', language, {
        municipality: municipality.municipality_name,
        boarding: boardingLine,
      }),
      verificationStatus: 'Information unavailable',
      sourceNote: 'Terminals dataset',
      followUps: municipalityFollowUps(language, municipality.municipality_name),
    });
  }

  const matched = terminals.filter(
    (terminal) =>
      !terminal.is_sample_demo &&
      (!requestedType ||
        terminal.transportation_type_id === requestedType.transportation_type_id)
  );
  const allVerified =
    matched.length > 0 &&
    matched.every((terminal) => terminal.verification_status === 'Verified');

  if (requestedType && matched.length === 0) {
    return build(analysis, {
      text: template('terminal_none_type', language, {
        type: requestedType.type_name,
      }),
      intent: 'terminal_location',
      verificationStatus: 'Information unavailable',
      sourceNote: 'Terminals dataset',
      followUps: exampleFollowUps(language),
    });
  }

  return build(analysis, {
    text: requestedType
      ? template('terminal_overview_type', language, {
          count: matched.length,
          type: requestedType.type_name,
        })
      : template('terminal_overview', language, { count: matched.length }),
    intent: 'terminal_location',
    terminals: matched,
    verificationStatus: allVerified ? 'Verified' : 'Pending verification',
    sourceNote: 'Terminals dataset',
    followUps: exampleFollowUps(language),
  });
}

function handleAlternative(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const [origin, destination] = analysis.municipalities;

  if (!origin || !destination) {
    return build(analysis, {
      text: template('alternative_needs_endpoints', language),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  const result = search(origin.municipality_id, destination.municipality_id);
  const pair = {
    origin: origin.municipality_name,
    destination: destination.municipality_name,
  };

  if (!result || (result.direct.length === 0 && result.transfers.length === 0)) {
    return build(analysis, {
      text: template('no_route', language, pair),
      verificationStatus: 'Information unavailable',
      followUps: exampleFollowUps(language),
    });
  }

  const total = result.direct.length + result.transfers.length;
  const legs =
    result.direct.length > 0 ? result.direct : transferLegs(result.transfers);
  const cards = [
    ...result.direct.slice(0, 4).map((option) => cardFromOption(option, language)),
    ...transferCards(result.transfers, language),
  ];

  return build(analysis, {
    text:
      total > 1
        ? template('alternative_found', language, { count: total })
        : template('alternative_none', language, pair),
    cards,
    terminals: terminalsFromOptions(legs),
    verificationStatus: combineStatus(legs),
    sourceNote: sourceNoteFor(legs),
    followUps: pairFollowUps(language, pair.origin, pair.destination),
    meta: { direct: result.direct.length, transfers: result.transfers.length },
  });
}

function handleType(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const requestedType = analysis.types[0];
  const [origin, destination] = analysis.municipalities;

  if (!requestedType) {
    if (origin) {
      const details = getMunicipalityDetails(origin.municipality_id);
      const modes =
        details && details.availableTypes.length > 0
          ? details.availableTypes.map((type) => type.type_name).join(', ')
          : template('not_recorded', language);
      const cards = getDocumentedCorridors()
        .filter(
          (option) =>
            option.fromMunicipalityId === origin.municipality_id ||
            option.toMunicipalityId === origin.municipality_id
        )
        .slice(0, 3)
        .map((option) => cardFromOption(option, language));

      return build(analysis, {
        text: template('type_in_municipality', language, {
          municipality: origin.municipality_name,
          modes,
          extra: '',
        }),
        cards,
        terminals: details?.terminals.slice(0, 3) ?? [],
        verificationStatus: origin.verification_status,
        sourceNote: 'Municipalities and routes datasets',
        followUps: municipalityFollowUps(language, origin.municipality_name),
      });
    }

    return build(analysis, {
      text: template('type_none', language, {
        types: transportationTypes.map((type) => type.type_name).join(', '),
      }),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  if (requestedType.verification_status === 'Information unavailable') {
    return build(analysis, {
      text: template('type_unavailable', language, {
        type: requestedType.type_name,
        description: requestedType.description,
      }),
      intent: 'transportation_availability',
      verificationStatus: 'Information unavailable',
      sourceNote: 'Transportation categories dataset',
      followUps: exampleFollowUps(language),
    });
  }

  if (origin && destination && origin.municipality_id !== destination.municipality_id) {
    const filtered = search(
      origin.municipality_id,
      destination.municipality_id,
      requestedType.transportation_type_id
    );
    const pair = {
      origin: origin.municipality_name,
      destination: destination.municipality_name,
    };

    if (filtered && filtered.direct.length > 0) {
      return build(analysis, {
        text: template('route_intro_type', language, {
          count: filtered.direct.length,
          type: requestedType.type_name,
          ...pair,
        }),
        intent: 'transportation_availability',
        cards: filtered.direct
          .slice(0, 4)
          .map((option) => cardFromOption(option, language)),
        terminals: terminalsFromOptions(filtered.direct),
        verificationStatus: combineStatus(filtered.direct),
        sourceNote: sourceNoteFor(filtered.direct),
        followUps: pairFollowUps(language, pair.origin, pair.destination),
        meta: { direct: filtered.direct.length },
      });
    }

    if (filtered && filtered.transfers.length > 0) {
      const legs = transferLegs(filtered.transfers.slice(0, 2));
      return build(analysis, {
        text: template('route_transfer_intro', language, {
          count: filtered.transfers.length,
          ...pair,
        }),
        intent: 'transportation_availability',
        cards: transferCards(filtered.transfers, language),
        terminals: terminalsFromOptions(legs),
        verificationStatus: combineStatus(legs),
        sourceNote: sourceNoteFor(legs),
        followUps: pairFollowUps(language, pair.origin, pair.destination),
        meta: { transfers: filtered.transfers.length },
      });
    }

    const unfiltered = search(origin.municipality_id, destination.municipality_id);
    const modes = unique(
      (unfiltered?.direct ?? []).map((option) => option.transportType.type_name)
    );

    return build(analysis, {
      text:
        modes.length > 0
          ? template('type_not_recorded', language, {
              type: requestedType.type_name,
              ...pair,
              modes: modes.join(', '),
            })
          : template('type_not_recorded_no_modes', language, {
              type: requestedType.type_name,
              ...pair,
            }),
      intent: 'transportation_availability',
      verificationStatus: 'Information unavailable',
      sourceNote: 'Route Finder type filter',
      followUps: pairFollowUps(language, pair.origin, pair.destination),
      meta: {
        direct: unfiltered?.direct.length ?? 0,
        transfers: unfiltered?.transfers.length ?? 0,
      },
    });
  }

  if (origin) {
    const touching = getDocumentedCorridors().filter(
      (option) =>
        option.transportType.transportation_type_id ===
          requestedType.transportation_type_id &&
        (option.fromMunicipalityId === origin.municipality_id ||
          option.toMunicipalityId === origin.municipality_id)
    );

    return build(analysis, {
      text:
        touching.length > 0
          ? template('type_touching_municipality', language, {
              type: requestedType.type_name,
              municipality: origin.municipality_name,
              count: touching.length,
            })
          : template('type_not_in_municipality', language, {
              type: requestedType.type_name,
              municipality: origin.municipality_name,
            }),
      intent: 'transportation_availability',
      cards: touching.slice(0, 3).map((option) => cardFromOption(option, language)),
      verificationStatus:
        touching.length > 0 ? combineStatus(touching) : 'Information unavailable',
      sourceNote: 'Route Finder mode records',
      followUps: municipalityFollowUps(language, origin.municipality_name),
      meta: { direct: touching.length },
    });
  }

  const routeCount = getTransportationTypeOptions().find(
    (option) => option.id === requestedType.transportation_type_id
  )?.routeCount;

  return build(analysis, {
    text: template('type_overview', language, {
      type: requestedType.type_name,
      description: requestedType.description,
      note: requestedType.availability_note,
      count: routeCount ?? 0,
    }),
    intent: 'transportation_availability',
    verificationStatus: requestedType.verification_status,
    sourceNote: 'Transportation categories dataset',
    followUps: exampleFollowUps(language),
  });
}

function handleDestination(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const place = analysis.places[0];

  if (!place) {
    return handleUnknown(analysis);
  }

  const gateway = municipalityById.get(place.municipalityId);
  const faq = place.faqId
    ? faqs.find((record) => record.faq_id === place.faqId) ?? null
    : null;

  if (!gateway) {
    return build(analysis, {
      text: template('destination_unknown', language),
      verificationStatus: 'Information unavailable',
      answerKind: 'guidance',
      followUps: exampleFollowUps(language),
    });
  }

  const origin = analysis.municipalities.find(
    (municipality) => municipality.municipality_id !== gateway.municipality_id
  );

  const parts: string[] = [];
  if (faq) parts.push(faqAnswer(faq, language));
  parts.push(
    template('destination_gateway', language, {
      place: place.name,
      municipality: gateway.municipality_name,
      routeLine: origin
        ? ''
        : template('need_origin', language),
    })
  );

  let cards: StructuredChatbotCard[] = [];
  let validationOptions: RouteOption[] = [];
  let meta: Partial<ChatbotEngineMeta> = {};

  if (origin) {
    const result = search(
      origin.municipality_id,
      gateway.municipality_id,
      analysis.types[0]?.transportation_type_id ?? 'all'
    );
    if (result && result.direct.length > 0) {
      parts.push(
        template('route_intro', language, {
          count: result.direct.length,
          origin: origin.municipality_name,
          destination: gateway.municipality_name,
        })
      );
      cards = result.direct
        .slice(0, 4)
        .map((option) => cardFromOption(option, language));
      validationOptions = result.direct;
      meta = { direct: result.direct.length, transfers: result.transfers.length };
    } else if (result && result.transfers.length > 0) {
      parts.push(
        template('route_transfer_intro', language, {
          count: result.transfers.length,
          origin: origin.municipality_name,
          destination: gateway.municipality_name,
        })
      );
      cards = transferCards(result.transfers, language);
      validationOptions = transferLegs(result.transfers.slice(0, 2));
      meta = { transfers: result.transfers.length };
    } else {
      parts.push(
        template('no_route', language, {
          origin: origin.municipality_name,
          destination: gateway.municipality_name,
        })
      );
    }
  }

  const gatewayTerminals = terminals.filter(
    (terminal) =>
      !terminal.is_sample_demo &&
      terminal.municipality_id === gateway.municipality_id
  );

  const source = faq ? getSourceById(faq.source_id) : undefined;

  return build(analysis, {
    text: parts.filter(Boolean).join('\n\n'),
    intent: 'destination_inquiry',
    cards,
    terminals: gatewayTerminals.slice(0, 4),
    verificationStatus: faq?.verification_status ?? 'Information unavailable',
    sourceNote: source
      ? `${source.source_name} (verified ${source.verification_date})`
      : 'Destinations dataset',
    answerKind: faq ? 'curated_faq' : 'database',
    matchedFaqId: faq?.faq_id,
    followUps: origin
      ? pairFollowUps(language, origin.municipality_name, gateway.municipality_name)
      : municipalityFollowUps(language, gateway.municipality_name),
    meta,
  });
}

function handleMunicipality(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const municipality = analysis.municipalities[0];

  if (!municipality) {
    return handleUnknown(analysis);
  }

  const details = getMunicipalityDetails(municipality.municipality_id);
  if (!details) {
    return handleUnknown(analysis);
  }

  const modes =
    details.availableTypes.length > 0
      ? details.availableTypes.map((type) => type.type_name).join(', ')
      : template('not_recorded', language);

  const options = getDocumentedCorridors().filter(
    (option) =>
      option.fromMunicipalityId === municipality.municipality_id ||
      option.toMunicipalityId === municipality.municipality_id
  );

  return build(analysis, {
    text: template('municipality_overview', language, {
      municipality: municipality.municipality_name,
      zone: municipality.district_zone,
      description: municipality.description,
      modes,
      terminals: details.terminals.length,
      routes: details.routes.length,
    }),
    intent: 'municipality_information',
    cards: options.slice(0, 2).map((option) => cardFromOption(option, language)),
    terminals: details.terminals.slice(0, 3),
    verificationStatus: municipality.verification_status,
    sourceNote: details.source
      ? `${details.source.source_name} (${details.source.verification_date})`
      : 'Municipalities dataset',
    followUps: municipalityFollowUps(language, municipality.municipality_name),
    meta: { direct: options.length },
  });
}

function matchCuratedFaq(analysis: Analysis): FAQRecord | null {
  let best: { faq: FAQRecord; score: number } | null = null;

  for (const faq of faqs) {
    let score = 0;
    if (analysis.intent === faq.intent) score += 2;

    const keywords = [
      ...faq.keywords_en,
      ...faq.keywords_fil,
      ...faq.keywords_kar,
    ];
    for (const keyword of keywords) {
      if (!keyword) continue;
      const normalizedKeyword = keyword.trim().toLowerCase();
      if (normalizedKeyword && analysis.normalized.includes(normalizedKeyword)) {
        score += normalizedKeyword.includes(' ') ? 3 : 2;
      }
    }

    if (
      faq.municipality_id &&
      analysis.municipalities.some(
        (municipality) =>
          municipality.municipality_id === faq.municipality_id
      )
    ) {
      score += 3;
    }

    if (score >= 4 && (!best || score > best.score)) {
      best = { faq, score };
    }
  }

  return best?.faq ?? null;
}

function handleGeneralFaq(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  const faq = matchCuratedFaq(analysis);
  if (faq) return curatedResponse(analysis, faq);

  if (
    analysis.tokens.some((token) =>
      ['verified', 'verification', 'source', 'sources', 'data', 'database', 'beripikado'].includes(
        token
      )
    )
  ) {
    const counts = getVerifiedDatabaseCounts();
    return build(analysis, {
      text: template('verification_overview', language, {
        routes: counts.routesCount,
        corridors: counts.verifiedCorridorsCount,
        operational: counts.verifiedOperationalCount,
        tariffs: counts.verifiedTariffsCount,
      }),
      intent: 'general_faq',
      verificationStatus: 'Verified',
      sourceNote: 'Verification dimensions (schema v2)',
      followUps: exampleFollowUps(language),
    });
  }

  return handleUnknown(analysis);
}

function handleUnknown(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;

  const categories = GUIDANCE_INTENTS.map(
    (intent: IntentId) => INTENT_BY_ID.get(intent)?.labels[language]
  )
    .filter((label): label is string => Boolean(label))
    .map((label) => `• ${label}`)
    .join('\n');

  const examples = [
    template('prompt_example_route', language),
    template('prompt_example_fare', language),
    template('prompt_example_destination', language),
  ]
    .map((example) => `• ${example}`)
    .join('\n');

  return build(analysis, {
    text: [
      template('unknown_intro', language),
      `${template('unknown_categories', language)}\n${categories}`,
      `${template('unknown_examples', language)}\n${examples}`,
      template('unknown_closing', language),
    ].join('\n\n'),
    intent: 'fallback',
    verificationStatus: 'Information unavailable',
    sourceNote: 'Rule-based fallback (no matching record)',
    answerKind: 'fallback',
    followUps: exampleFollowUps(language),
  });
}

function handleEmpty(analysis: Analysis): ChatbotResponse {
  const language = analysis.selectedLanguage;
  return build(analysis, {
    text: template('empty_input', language),
    verificationStatus: 'Information unavailable',
    answerKind: 'guidance',
    followUps: exampleFollowUps(language),
  });
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function answerMessage(analysis: Analysis): ChatbotResponse {
  if (!analysis.normalized) return handleEmpty(analysis);
  if (analysis.outOfScope.length > 0) return handleScope(analysis);

  switch (analysis.intent) {
    case 'greetings':
      return handleGreeting(analysis);
    case 'help_request':
      return handleHelp(analysis);
    case 'fare_inquiry':
      return handleFare(analysis);
    case 'schedule_inquiry':
      return handleSchedule(analysis);
    case 'travel_time_inquiry':
      return handleTravelTime(analysis);
    case 'pickup_location_inquiry':
      return handlePickup(analysis);
    case 'terminal_location':
      return handleTerminal(analysis);
    case 'alternative_route_inquiry':
      return handleAlternative(analysis);
    case 'transportation_availability':
      return handleType(analysis);
    case 'destination_inquiry':
      return handleDestination(analysis);
    case 'route_inquiry':
      return handleRoute(analysis);
    case 'travel_instructions':
      return handleRoute(analysis);
    case 'municipality_information':
      return handleMunicipality(analysis);
    case 'general_faq':
      return handleGeneralFaq(analysis);
    default:
      return handleUnknown(analysis);
  }
}

export { languageName };
