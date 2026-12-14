import {
  faqs,
  findRoutesBetween,
  getEnrichedRoutes,
  getMunicipalityDetails,
  getSourceById,
  municipalities,
  terminals,
  transportationTypes,
} from './databaseService';
import type {
  ChatbotIntent,
  EnrichedRouteView,
  FAQRecord,
  LanguageCode,
  Municipality,
  RouteVerification,
  TerminalRecord,
  TransportationType,
  VerificationStatus,
} from '../types/database';

export interface StructuredChatbotCard {
  origin: string;
  destination: string;
  transportationType: string;
  routeDescription: string;
  fareText: string;
  scheduleText: string;
  boardingPoint: string;
  dropoffPoint: string;
  verificationStatus: VerificationStatus;
  verification: RouteVerification;
  sourceName: string;
  lastVerifiedDate: string;
}

export interface ChatbotResponse {
  id: string;
  language: LanguageCode;
  intent: ChatbotIntent | 'fallback';
  text: string;
  matchedFaqId?: string;
  detectedMunicipalities: string[];
  detectedTransportTypes: string[];
  structuredCards: StructuredChatbotCard[];
  terminals: TerminalRecord[];
  verificationStatus: VerificationStatus;
  sourceNote: string;
  timestamp: string;
}

const INTENT_PATTERNS: Record<ChatbotIntent, string[]> = {
  greetings: [
    'hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening',
    'kumusta', 'kamusta', 'magandang umaga', 'magandang hapon', 'magandang gabi',
    'mayad nga adlaw', 'mayad nga aga', 'mayad nga hapon', 'mayad nga gab-i', 'maayong adlaw',
  ],
  help_request: [
    'help', 'how can you help', 'what can you do', 'assist', 'guide',
    'tulong', 'paano gamitin', 'matutulungan', 'gabay',
    'bulig', 'buligi', 'paano gamiton', 'tuytoy',
  ],
  fare_inquiry: [
    'fare', 'how much', 'cost', 'price', 'ticket', 'fee', 'peso', 'rate',
    'pamasahe', 'magkano', 'presyo', 'pasahe', 'bayad',
    'plete', 'tagpira', 'pira', 'balor',
  ],
  schedule_inquiry: [
    'schedule', 'schedules', 'time', 'timetable', 'departure', 'first trip', 'last trip', 'when', 'hours',
    'iskedyul', 'oras', 'kailan', 'unang biyahe', 'huling biyahe',
    'iskedyul', 'san-o', 'oras kang', 'una nga byahe', 'urihi nga byahe',
  ],
  terminal_location: [
    'terminal', 'station', 'stop', 'loading area', 'boarding', 'port', 'where is', 'where can i find',
    'sakayan', 'hintuan', 'saan matatagpuan', 'saan ang terminal', 'babaan',
    'parada', 'diin makita', 'diin ang terminal', 'hulton', 'darungkaan',
  ],
  destination_inquiry: [
    'malalison', 'mararison', 'sira-an', 'malumpati', 'bugtong bato', 'kawa', 'seco', 'aningalan', 'nogas', 'island', 'falls', 'hot spring',
  ],
  route_inquiry: [
    'how do i get', 'how can i travel', 'how to get', 'from', 'to ', 'go to', 'route', 'directions', 'travel to',
    'paano pumunta', 'mula', 'papunta', 'papuntang', 'biyahe', 'ruta',
    'paano makaagto', 'halin', 'paagto', 'byahe', 'maagto',
  ],
  transportation_availability: [
    'available', 'what transportation', 'are there', 'is there', 'operate', 'jeepney', 'bus', 'van', 'tricycle', 'taxi', 'ferry', 'boat',
    'anong transportasyon', 'mayroon', 'may mga', 'sasakyan', 'bumibiyahe',
    'ano ang mga sarakyan', 'mabyahe', 'may mga', 'sarakyan',
  ],
  municipality_information: [
    'about', 'tell me about', 'municipality', 'town', 'info',
    'tungkol sa', 'munisipalidad', 'bayan',
    'parti sa', 'banwa', 'munisipalidad',
  ],
  travel_instructions: [
    'instructions', 'steps', 'how to reach', 'transfer', 'commute',
    'hakbang', 'paano makarating', 'lumipat',
    'paano makaabot', 'magsaylo',
  ],
  general_faq: [
    'faq', 'question', 'taxi', 'metered', 'verified', 'source',
    'tanong', 'beripikado',
    'pamangkot', 'beripikado',
  ],
};

// Step 3: Normalize input text cleanly
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[?!.,;:"'()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Step 6a: Extract municipalities in order of appearance in the prompt
export function extractMunicipalities(normalized: string): Municipality[] {
  const hits: Array<{ municipality: Municipality; index: number }> = [];

  for (const mun of municipalities) {
    let earliestIdx = -1;
    const candidates = [mun.municipality_name.toLowerCase(), ...mun.aliases];
    for (const alias of candidates) {
      const normAlias = normalizeText(alias);
      if (!normAlias) continue;
      // word-boundary-like check
      const paddedText = ` ${normalized} `;
      const idx = paddedText.indexOf(` ${normAlias} `);
      if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
        earliestIdx = idx;
      }
    }
    if (earliestIdx !== -1) {
      hits.push({ municipality: mun, index: earliestIdx });
    }
  }

  hits.sort((a, b) => a.index - b.index);
  return hits.map((h) => h.municipality);
}

// Step 6b: Extract transportation types
export function extractTransportTypes(normalized: string): TransportationType[] {
  const paddedText = ` ${normalized} `;
  const found: TransportationType[] = [];

  for (const t of transportationTypes) {
    const terms = [t.type_name.toLowerCase(), ...t.aliases];
    const matched = terms.some((term) => {
      const normTerm = normalizeText(term);
      return paddedText.includes(` ${normTerm} `);
    });
    if (matched) {
      found.push(t);
    }
  }
  return found;
}

// Step 5: Identify primary intent
export function detectIntent(normalized: string): ChatbotIntent {
  const paddedText = ` ${normalized} `;
  const scores: Partial<Record<ChatbotIntent, number>> = {};

  (Object.keys(INTENT_PATTERNS) as ChatbotIntent[]).forEach((intent) => {
    let score = 0;
    for (const phrase of INTENT_PATTERNS[intent]) {
      const normPhrase = normalizeText(phrase);
      if (paddedText.includes(` ${normPhrase} `) || normalized.includes(normPhrase)) {
        score += normPhrase.includes(' ') ? 2.5 : 1.5;
      }
    }
    if (score > 0) {
      scores[intent] = score;
    }
  });

  // Priority disambiguation: explicit fare/schedule/terminal/destination questions win over generic route words
  const orderedPriority: ChatbotIntent[] = [
    'greetings',
    'help_request',
    'fare_inquiry',
    'schedule_inquiry',
    'terminal_location',
    'destination_inquiry',
    'route_inquiry',
    'transportation_availability',
    'travel_instructions',
    'municipality_information',
    'general_faq',
  ];

  // Special check: greetings should only win if message is mostly a greeting (short and no municipality mentioned)
  const hasMunicipality = extractMunicipalities(normalized).length > 0;
  if (hasMunicipality && scores.greetings && Object.keys(scores).length > 1) {
    delete scores.greetings;
  }

  let bestIntent: ChatbotIntent = hasMunicipality ? 'municipality_information' : 'general_faq';
  let bestScore = 0;

  for (const intent of orderedPriority) {
    const s = scores[intent] ?? 0;
    if (s > bestScore) {
      bestScore = s;
      bestIntent = intent;
    }
  }

  return bestIntent;
}

function getFaqAnswer(faq: FAQRecord, lang: LanguageCode): string {
  if (lang === 'fil') return faq.answer_fil;
  if (lang === 'kar') return faq.answer_kar;
  return faq.answer_en;
}

function buildStructuredCard(
  view: EnrichedRouteView,
  lang: LanguageCode,
  requestedOrigin?: Municipality,
  requestedDestination?: Municipality
): StructuredChatbotCard {
  const originName = requestedOrigin
    ? requestedOrigin.municipality_name
    : view.origin.municipality_name;
  const destName = requestedDestination
    ? requestedDestination.municipality_name
    : view.destination.municipality_name;

  const isReversed =
    requestedOrigin &&
    requestedOrigin.municipality_id === view.destination.municipality_id;

  const boarding = isReversed
    ? view.route.dropoff_location
    : view.route.boarding_location;
  const dropoff = isReversed
    ? view.route.boarding_location
    : view.route.dropoff_location;

  const unverifiedFareFallback =
    lang === 'fil'
      ? 'Hindi pa beripikado — kumpirmahin ang taripa sa terminal bago sumakay.'
      : lang === 'kar'
        ? 'Wara pa ma-verify — pamangkuton ang plete sa terminal antis magsakay.'
        : 'Not yet verified — confirm approved fare at terminal before boarding.';

  const unverifiedScheduleFallback =
    lang === 'fil'
      ? 'Hindi pa beripikado — alamin ang oras ng alis sa terminal.'
      : lang === 'kar'
        ? 'Wara pa ma-verify — pamangkuton ang oras kang paghalin sa terminal.'
        : 'Not yet verified — confirm dispatch schedule at terminal.';

  return {
    origin: originName,
    destination: destName,
    transportationType: view.transportType.type_name,
    routeDescription: view.route.route_description,
    fareText: view.fare
      ? view.fare.fare_amount
      : unverifiedFareFallback,
    scheduleText: view.schedule
      ? `${view.schedule.departure_time} (${
          view.schedule.operating_days_note ||
          view.schedule.operating_days.join(', ') ||
          'operating days pending verification'
        })`
      : unverifiedScheduleFallback,
    boardingPoint: boarding,
    dropoffPoint: dropoff,
    verificationStatus: view.route.verification_status,
    verification: view.route.verification,
    sourceName: view.source.source_name,
    lastVerifiedDate: view.source.verification_date,
  };
}

// Step 7: Match predefined FAQ rules using weighted scoring
function matchFaqRule(
  normalized: string,
  intent: ChatbotIntent,
  extractedMuns: Municipality[],
  extractedTypes: TransportationType[]
): { faq: FAQRecord; score: number } | null {
  let best: { faq: FAQRecord; score: number } | null = null;

  for (const faq of faqs) {
    let score = 0;
    if (faq.intent === intent) score += 3;

    const allKeywords = [
      ...faq.keywords_en,
      ...faq.keywords_fil,
      ...faq.keywords_kar,
    ];

    for (const kw of allKeywords) {
      const normKw = normalizeText(kw);
      if (normKw && normalized.includes(normKw)) {
        score += normKw.includes(' ') ? 3 : 2;
      }
    }

    if (
      faq.municipality_id &&
      extractedMuns.some((m) => m.municipality_id === faq.municipality_id)
    ) {
      score += 3;
    }

    // Specific boost for two-municipality route FAQs like San Jose -> Culasi or San Jose -> Sibalom
    if (faq.faq_id === 'FAQ-03-SJB-CUL') {
      const ids = extractedMuns.map((m) => m.municipality_id);
      if (ids.includes('MUN-12') && ids.includes('MUN-06') && intent === 'route_inquiry') {
        score += 6;
      }
    }
    if (faq.faq_id === 'FAQ-05-FARE-SJB-SIB') {
      const ids = extractedMuns.map((m) => m.municipality_id);
      if (ids.includes('MUN-12') && ids.includes('MUN-15') && intent === 'fare_inquiry') {
        score += 6;
      }
    }
    if (faq.faq_id === 'FAQ-08-VANS-CULASI') {
      const hasVan = extractedTypes.some(
        (t) => t.transportation_type_id === 'TYPE-VAN'
      );
      if (hasVan && extractedMuns.some((m) => m.municipality_id === 'MUN-06')) {
        score += 6;
      }
    }
    if (faq.faq_id === 'FAQ-11-TAXI') {
      if (
        extractedTypes.some((t) => t.transportation_type_id === 'TYPE-TAXI')
      ) {
        score += 8;
      }
    }

    if (score >= 4 && (!best || score > best.score)) {
      best = { faq, score };
    }
  }

  return best;
}

function formatRouteIntro(
  lang: LanguageCode,
  origin: Municipality,
  dest: Municipality
): string {
  if (lang === 'fil') {
    return `Upang matulungan kang bumiyahe mula ${origin.municipality_name} patungong ${dest.municipality_name}, narito ang beripikadong impormasyon ng transportasyon mula sa aming database.`;
  }
  if (lang === 'kar') {
    return `Agud makabulig sa imo pagbyahe halin sa ${origin.municipality_name} paagto sa ${dest.municipality_name}, amo dya ang beripikado nga impormasyon kang sarakyan halin sa database.`;
  }
  return `To help you travel from ${origin.municipality_name} to ${dest.municipality_name}, here is the available verified transportation information.`;
}

function formatMissingRouteReply(
  lang: LanguageCode,
  origin: Municipality,
  dest: Municipality
): string {
  if (lang === 'fil') {
    return `Kasalukuyang walang beripikadong direktang rekord ng ruta mula ${origin.municipality_name} patungong ${dest.municipality_name} sa aming database. Maaaring kailanganin ang paglipat sa San Jose de Buenavista o pagkumpirma ng lokal na sakayan sa pampublikong pamilihan o tourism office.`;
  }
  if (lang === 'kar') {
    return `Wara pa ti beripikado nga direkta nga ruta halin sa ${origin.municipality_name} paagto sa ${dest.municipality_name} sa aming database. Pwede nga kinahanglan magsaylo sa San Jose de Buenavista ukon magpamangkot sa public market kag municipal tourism office.`;
  }
  return `No direct verified route record between ${origin.municipality_name} and ${dest.municipality_name} is currently available in the database. Travelers often connect via San Jose de Buenavista or confirm local transfers at the municipal public market or tourism desk.`;
}

function formatMunicipalityReply(
  lang: LanguageCode,
  mun: Municipality,
  availableTypes: string[],
  terminalCount: number
): string {
  const modesList = availableTypes.join(', ');
  if (lang === 'fil') {
    return `${mun.municipality_name} (${mun.district_zone}, Antique): ${mun.description} Mga nakatalang uri ng transportasyon: ${modesList}. May ${terminalCount} nakalistang terminal/hintuan sa database. Ang mga eksaktong pamasahe at oras ng alis ay nananatiling Pending Verification maliban kung beripikado sa terminal.`;
  }
  if (lang === 'kar') {
    return `${mun.municipality_name} (${mun.district_zone}, Antique): ${mun.description} Mga nalista nga sarakyan: ${modesList}. May ${terminalCount} ka nakalista nga terminal/parada sa database. Ang eksakto nga plete kag oras kang paghalin wara pa ma-verify kag dapat kumpirmahon sa terminal.`;
  }
  return `${mun.municipality_name} (${mun.district_zone}, Antique): ${mun.description} Documented transportation categories include: ${modesList}. There ${terminalCount === 1 ? 'is 1 listed terminal/loading point' : `are ${terminalCount} listed terminals/loading points`} in the database. Exact local fares and dispatch times remain pending verification unless confirmed on-site.`;
}

function formatFallbackReply(lang: LanguageCode): string {
  if (lang === 'fil') {
    return 'Paumanhin, ngunit ang hinihinging impormasyon ay hindi pa magagamit o wala pang beripikadong rekord sa aming Antique Province transportation database. Maaari kang magtanong tungkol sa isa sa 18 munisipalidad ng Antique, mga ruta mula San Jose, mga terminal, o Malalison Island.';
  }
  if (lang === 'kar') {
    return 'Pasensya gid, pero ang amo dya nga impormasyon wara pa sa aming database ukon wara pa ma-verify. Pwede kaw mamangkot parti sa 18 ka munisipalidad kang Antique, mga ruta halin sa San Jose, mga terminal, ukon Malalison Island.';
  }
  return 'This specific transportation information is currently unavailable or not yet verified in the Antique Province database. Try asking about travel between Antique’s 18 municipalities, bus terminals, Malalison Island, or select a suggested question below.';
}

// Full 10-step deterministic rule-based processing pipeline
export function processChatbotQuery(
  rawMessage: string,
  language: LanguageCode
): ChatbotResponse {
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const timestamp = new Date().toISOString();

  // Step 3: Normalize
  const normalized = normalizeText(rawMessage);
  if (!normalized) {
    return {
      id,
      language,
      intent: 'fallback',
      text: formatFallbackReply(language),
      detectedMunicipalities: [],
      detectedTransportTypes: [],
      structuredCards: [],
      terminals: [],
      verificationStatus: 'Information unavailable',
      sourceNote: 'Antique Transportation Guide Rule-Based Engine',
      timestamp,
    };
  }

  // Step 4 & 5: Keywords & Intent
  const intent = detectIntent(normalized);

  // Step 6: Entity extraction
  const extractedMuns = extractMunicipalities(normalized);
  const extractedTypes = extractTransportTypes(normalized);

  // Check if user asks about outside Panay / non-Antique places (scope guard)
  const outOfScopeKeywords = ['iloilo', 'boracay', 'caticlan', 'kalibo', 'roxas', 'manila', 'cebu'];
  const mentionsOutside = outOfScopeKeywords.some((k) => normalized.includes(k));
  if (mentionsOutside && extractedMuns.length === 0) {
    const scopeMsg =
      language === 'fil'
        ? 'Ang sistemang ito ay nakatuon lamang sa 18 munisipalidad sa loob ng Lalawigan ng Antique at hindi sumasaklaw sa buong Panay Island o mga rutang panlabas.'
        : language === 'kar'
          ? 'Ang amo dya nga sistema nakasentro lamang sa 18 ka munisipalidad kang Probinsya kang Antique kag wara nagasakop kang bilog nga Isla kang Panay.'
          : 'This guide exclusively covers transportation within the 18 municipalities of Antique Province and does not include routes across the rest of Panay Island or external provinces.';
    return {
      id,
      language,
      intent: 'general_faq',
      text: scopeMsg,
      detectedMunicipalities: [],
      detectedTransportTypes: extractedTypes.map((t) => t.type_name),
      structuredCards: [],
      terminals: [],
      verificationStatus: 'Verified',
      sourceNote: 'Geographic Scope Policy: Antique Province (18 Municipalities)',
      timestamp,
    };
  }

  // Step 7: Match FAQ rule
  const faqMatch = matchFaqRule(
    normalized,
    intent,
    extractedMuns,
    extractedTypes
  );

  // Handle two-municipality route/fare queries directly against relational DB
  if (extractedMuns.length >= 2) {
    const origin = extractedMuns[0];
    const dest = extractedMuns[1];
    let matchedRoutes = findRoutesBetween(
      origin.municipality_id,
      dest.municipality_id,
      { includeSampleDemo: false }
    );

    if (extractedTypes.length > 0) {
      const typeIds = new Set(
        extractedTypes.map((t) => t.transportation_type_id)
      );
      const filtered = matchedRoutes.filter((r) =>
        typeIds.has(r.transportType.transportation_type_id)
      );
      if (filtered.length > 0) matchedRoutes = filtered;
    }

    if (matchedRoutes.length > 0) {
      const cards = matchedRoutes.map((r) =>
        buildStructuredCard(r, language, origin, dest)
      );
      const intro =
        faqMatch &&
        (faqMatch.faq.intent === 'fare_inquiry' ||
          faqMatch.faq.intent === 'route_inquiry')
          ? getFaqAnswer(faqMatch.faq, language)
          : formatRouteIntro(langOrFallback(language), origin, dest);

      return {
        id,
        language,
        intent,
        text: intro,
        matchedFaqId: faqMatch?.faq.faq_id,
        detectedMunicipalities: extractedMuns.map((m) => m.municipality_name),
        detectedTransportTypes: extractedTypes.map((t) => t.type_name),
        structuredCards: cards,
        terminals: [],
        verificationStatus: cards[0].verificationStatus,
        sourceNote: cards[0].sourceName,
        timestamp,
      };
    }

    return {
      id,
      language,
      intent: 'route_inquiry',
      text: formatMissingRouteReply(language, origin, dest),
      detectedMunicipalities: extractedMuns.map((m) => m.municipality_name),
      detectedTransportTypes: extractedTypes.map((t) => t.type_name),
      structuredCards: [],
      terminals: [],
      verificationStatus: 'Information unavailable',
      sourceNote: 'Antique Transportation Guide Database',
      timestamp,
    };
  }

  // Handle matched FAQ rules (including Malalison Island, Tibiao, Pandan, Terminal, Schedules, Taxis, Greetings, Help)
  if (faqMatch) {
    const { faq } = faqMatch;
    const cards: StructuredChatbotCard[] = [];

    if (faq.related_route_id) {
      const related = getEnrichedRoutes({ includeSampleDemo: false }).find(
        (r) => r.route.route_id === faq.related_route_id
      );
      if (related) {
        cards.push(buildStructuredCard(related, language));
      }
    }

    const matchedTerminals = faq.related_terminal_id
      ? terminals.filter((t) => t.terminal_id === faq.related_terminal_id)
      : faq.intent === 'terminal_location'
        ? terminals.filter((t) => !t.is_sample_demo && t.verification_status === 'Verified')
        : [];

    const src = getSourceById(faq.source_id);

    return {
      id,
      language,
      intent: faq.intent,
      text: getFaqAnswer(faq, language),
      matchedFaqId: faq.faq_id,
      detectedMunicipalities: extractedMuns.map((m) => m.municipality_name),
      detectedTransportTypes: extractedTypes.map((t) => t.type_name),
      structuredCards: cards,
      terminals: matchedTerminals,
      verificationStatus: faq.verification_status,
      sourceNote: src
        ? `${src.source_name} (Verified: ${src.verification_date})`
        : 'Antique Transportation Database',
      timestamp,
    };
  }

  // Handle single-municipality query directly from database
  if (extractedMuns.length === 1) {
    const mun = extractedMuns[0];
    const details = getMunicipalityDetails(mun.municipality_id);
    if (details) {
      const cards = details.routes
        .slice(0, 3)
        .map((r) => buildStructuredCard(r, language));
      const modeNames = details.availableTypes.map((t) => t.type_name);
      return {
        id,
        language,
        intent:
          intent === 'terminal_location'
            ? 'terminal_location'
            : 'municipality_information',
        text: formatMunicipalityReply(
          language,
          mun,
          modeNames,
          details.terminals.length
        ),
        detectedMunicipalities: [mun.municipality_name],
        detectedTransportTypes: extractedTypes.map((t) => t.type_name),
        structuredCards: cards,
        terminals: details.terminals,
        verificationStatus: mun.verification_status,
        sourceNote: details.source
          ? `${details.source.source_name} (${details.source.verification_date})`
          : 'Province of Antique Reference',
        timestamp,
      };
    }
  }

  // Handle single transportation type inquiry (e.g., "Are taxis available?")
  if (extractedTypes.length >= 1) {
    const t = extractedTypes[0];
    const text =
      language === 'fil'
        ? `${t.type_name}: ${t.description} Tala: ${t.availability_note}`
        : language === 'kar'
          ? `${t.type_name}: ${t.description} Pahibalo: ${t.availability_note}`
          : `${t.type_name}: ${t.description} Note: ${t.availability_note}`;
    return {
      id,
      language,
      intent: 'transportation_availability',
      text,
      detectedMunicipalities: [],
      detectedTransportTypes: [t.type_name],
      structuredCards: [],
      terminals: [],
      verificationStatus: t.verification_status,
      sourceNote: 'Transportation Categories Database',
      timestamp,
    };
  }

  // Step 10: Honest Fallback
  return {
    id,
    language,
    intent: 'fallback',
    text: formatFallbackReply(language),
    detectedMunicipalities: [],
    detectedTransportTypes: [],
    structuredCards: [],
    terminals: [],
    verificationStatus: 'Information unavailable',
    sourceNote: 'Rule-based fallback (no matching verified record)',
    timestamp,
  };
}

function langOrFallback(lang: LanguageCode): LanguageCode {
  return lang;
}

export const SUGGESTED_QUESTIONS: Array<{
  id: string;
  en: string;
  fil: string;
  kar: string;
}> = [
  {
    id: 'sq-1',
    en: 'How can I travel from San Jose to Culasi?',
    fil: 'Paano pumunta sa Culasi mula San Jose?',
    kar: 'Paano ako makaagto sa Culasi halin sa San Jose?',
  },
  {
    id: 'sq-2',
    en: 'What transportation is available in Tibiao?',
    fil: 'Anong transportasyon ang mayroon sa Tibiao?',
    kar: 'Ano ang mga sarakyan nga mabyahe sa Tibiao?',
  },
  {
    id: 'sq-3',
    en: 'How much is the fare from San Jose to Sibalom?',
    fil: 'Magkano ang pamasahe mula San Jose papuntang Sibalom?',
    kar: 'Tagpira ang plete halin sa San Jose paagto sa Sibalom?',
  },
  {
    id: 'sq-4',
    en: 'Where can I find the bus terminal?',
    fil: 'Saan matatagpuan ang terminal ng bus?',
    kar: 'Diin makita ang terminal kang bus?',
  },
  {
    id: 'sq-5',
    en: 'What transportation is available in Pandan?',
    fil: 'Anong transportasyon ang mayroon sa Pandan?',
    kar: 'Ano ang mga sarakyan sa Pandan?',
  },
  {
    id: 'sq-6',
    en: 'Are there passenger vans going to Culasi?',
    fil: 'May mga passenger van ba na papuntang Culasi?',
    kar: 'May mga passenger van bala nga nagaagto sa Culasi?',
  },
  {
    id: 'sq-7',
    en: 'How can I travel to Malalison Island?',
    fil: 'Paano pumunta sa Malalison Island?',
    kar: 'Paano makaagto sa Malalison Island?',
  },
  {
    id: 'sq-8',
    en: 'What are the available transportation schedules?',
    fil: 'Ano ang mga iskedyul ng transportasyon?',
    kar: 'Ano ang mga iskedyul kang mga sarakyan?',
  },
];
