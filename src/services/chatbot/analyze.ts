/**
 * Message analysis: normalisation, language detection, entity recognition and
 * priority-based intent selection.
 *
 * The pipeline is intentionally transparent: every decision can be traced to a
 * predefined trigger phrase, an entity in the dataset, or a priority rule.
 */
import type {
  LanguageCode,
  Municipality,
  TransportationType,
} from '../../types/database';
import { municipalities, transportationTypes } from '../databaseService';
import {
  findPhrase,
  normalizeText,
  tokenize,
  containsWord,
} from './normalize';
import {
  LANGUAGE_MARKERS,
  LANGUAGE_MARKER_WEIGHTS,
  MUNICIPALITY_ENTRIES,
  OUT_OF_SCOPE_PLACES,
  PLACES,
  TYPE_TERMS,
  type PlaceEntry,
} from './lexicon';
import { INTENT_CATALOG, INTENT_BY_ID, type IntentId } from './intents';

const municipalityById = new Map(
  municipalities.map((municipality) => [
    municipality.municipality_id,
    municipality,
  ])
);
const typeById = new Map(
  transportationTypes.map((type) => [type.transportation_type_id, type])
);

/** Municipalities mentioned with the token index of their first mention. */
export function municipalityHits(
  normalized: string
): Array<{ municipality: Municipality; index: number }> {
  const tokens = tokenize(normalized);
  const hits: Array<{ municipality: Municipality; index: number }> = [];

  for (const entry of MUNICIPALITY_ENTRIES) {
    let earliest = -1;
    for (const phrase of entry.phrases) {
      const index = findPhrase(tokens, phrase);
      if (index !== -1 && (earliest === -1 || index < earliest)) {
        earliest = index;
      }
    }
    if (earliest !== -1) {
      hits.push({ municipality: entry.municipality, index: earliest });
    }
  }

  hits.sort((a, b) => a.index - b.index);
  return hits;
}

/** Normalised municipalities mentioned, ordered by first appearance. */
export function extractMunicipalities(normalized: string): Municipality[] {
  return municipalityHits(normalized).map((hit) => hit.municipality);
}

const ORIGIN_MARKERS = new Set([
  'from',
  'galing',
  'halin',
  'mula',
  'origin',
  'starting',
  'gikan',
]);

const DESTINATION_MARKERS = new Set([
  'to',
  'papunta',
  'papuntang',
  'paagto',
  'pakadto',
  'pakadtuan',
  'destination',
  'towards',
  'adto',
]);

function directionTag(
  tokens: string[],
  index: number
): 'origin' | 'destination' | null {
  const before = tokens.slice(Math.max(0, index - 2), index);
  if (before.some((token) => ORIGIN_MARKERS.has(token))) return 'origin';
  if (before.some((token) => DESTINATION_MARKERS.has(token))) {
    return 'destination';
  }
  return null;
}

/**
 * Orders two municipalities as [origin, destination] using the directional
 * markers around them ("from A to B", "to B from A", "galing A papuntang B").
 * Falls back to first-appearance order when no marker is present.
 */
export function orderMunicipalityPair(
  tokens: string[],
  hits: Array<{ municipality: Municipality; index: number }>
): Municipality[] {
  const ordered = hits.map((hit) => hit.municipality);
  if (hits.length !== 2) return ordered;

  const [first, second] = hits;
  const firstTag = directionTag(tokens, first.index);
  const secondTag = directionTag(tokens, second.index);

  if (firstTag === 'origin' && secondTag === 'destination') return ordered;
  if (firstTag === 'destination' && secondTag === 'origin') {
    return [second.municipality, first.municipality];
  }
  if (firstTag === 'origin' || secondTag === 'destination') return ordered;
  if (firstTag === 'destination' || secondTag === 'origin') {
    return [second.municipality, first.municipality];
  }
  return ordered;
}

/** Normalised transportation types mentioned, ordered by first appearance. */
export function extractTransportTypes(
  normalized: string
): TransportationType[] {
  const tokens = tokenize(normalized);
  const hits: Array<{ type: TransportationType; index: number }> = [];

  for (const { typeId, term } of TYPE_TERMS) {
    const index = findPhrase(tokens, term);
    if (index === -1) continue;
    const type = typeById.get(typeId);
    if (!type) continue;
    const existing = hits.find((hit) => hit.type.transportation_type_id === typeId);
    if (existing) {
      existing.index = Math.min(existing.index, index);
    } else {
      hits.push({ type, index });
    }
  }

  hits.sort((a, b) => a.index - b.index);
  return hits.map((hit) => hit.type);
}

export function extractPlaces(normalized: string): PlaceEntry[] {
  const tokens = tokenize(normalized);
  const hits: Array<{ place: PlaceEntry; index: number }> = [];

  for (const place of PLACES) {
    let earliest = -1;
    for (const phrase of place.phrases) {
      const index = findPhrase(tokens, phrase);
      if (index !== -1 && (earliest === -1 || index < earliest)) {
        earliest = index;
      }
    }
    if (earliest !== -1) {
      hits.push({ place, index: earliest });
    }
  }

  hits.sort((a, b) => a.index - b.index);
  return hits.map((hit) => hit.place);
}

export function extractOutOfScopePlaces(normalized: string): string[] {
  const tokens = tokenize(normalized);
  return OUT_OF_SCOPE_PLACES.filter(
    (place) => findPhrase(tokens, place) !== -1
  );
}

/**
 * Deterministic language detection based on distinctive function words.
 * The result is informational: the user's selected language always wins for
 * the reply itself.
 */
export function detectLanguage(
  rawText: string,
  fallback: LanguageCode = 'en'
): LanguageCode {
  const tokens = tokenize(normalizeText(rawText));
  const tokenSet = new Set(tokens);

  const scores: Record<LanguageCode, number> = { en: 0, fil: 0, kar: 0 };
  for (const language of Object.keys(LANGUAGE_MARKERS) as LanguageCode[]) {
    for (const marker of LANGUAGE_MARKERS[language]) {
      const markerTokens = tokenize(normalizeText(marker));
      if (markerTokens.length === 1) {
        if (tokenSet.has(markerTokens[0])) {
          scores[language] += LANGUAGE_MARKER_WEIGHTS[language];
        }
      } else if (findPhrase(tokens, marker) !== -1) {
        scores[language] +=
          LANGUAGE_MARKER_WEIGHTS[language] * markerTokens.length;
      }
    }
  }

  let best = fallback;
  let bestScore = 0;
  for (const language of Object.keys(scores) as LanguageCode[]) {
    if (scores[language] > bestScore) {
      best = language;
      bestScore = scores[language];
    }
  }
  return best;
}

export interface Analysis {
  raw: string;
  normalized: string;
  tokens: string[];
  municipalities: Municipality[];
  /** Direction marker for a single mentioned municipality, when present. */
  singleRole: 'origin' | 'destination' | null;
  types: TransportationType[];
  places: PlaceEntry[];
  outOfScope: string[];
  selectedLanguage: LanguageCode;
  detectedLanguage: LanguageCode;
  intent: IntentId;
  intentScore: number;
  confidence: number;
  scores: Record<string, number>;
  matchedTriggers: string[];
  isThanks: boolean;
}

const THANKS_TERMS = [
  'salamat',
  'salamat gid',
  'daghang salamat',
  'maraming salamat',
  'thank you',
  'thanks',
];

function isThanksMessage(tokens: string[]): boolean {
  return THANKS_TERMS.some((term) => findPhrase(tokens, term) !== -1);
}

/** Score every intent against the token stream and apply priority rules. */
export function scoreIntents(
  tokens: string[],
  municipalitiesFound: Municipality[],
  typesFound: TransportationType[],
  placesFound: PlaceEntry[]
): {
  intent: IntentId;
  scores: Record<string, number>;
  matchedTriggers: string[];
  intentScore: number;
  confidence: number;
} {
  const scores: Record<string, number> = {};
  const matchedTriggers: string[] = [];

  for (const definition of INTENT_CATALOG) {
    if (definition.id === 'fallback') continue;
    let score = 0;
    for (const trigger of definition.triggers) {
      const index = findPhrase(tokens, trigger);
      if (index === -1) continue;
      const triggerTokens = tokenize(normalizeText(trigger));
      score += triggerTokens.length >= 2 ? 3 : 1.5;
      matchedTriggers.push(`${definition.id}:${trigger}`);
    }
    if (score > 0) scores[definition.id] = score;
  }

  const twoMunicipalities = municipalitiesFound.length >= 2;
  const add = (id: IntentId, amount: number) => {
    if (!scores[id]) return;
    scores[id] += amount;
  };

  if (twoMunicipalities) {
    // Specific travel questions win over the generic route family.
    add('route_inquiry', 0.6);
    add('fare_inquiry', 0.6);
    add('schedule_inquiry', 0.6);
    add('travel_time_inquiry', 0.6);
    add('pickup_location_inquiry', 0.6);
    add('alternative_route_inquiry', 0.6);
    add('travel_instructions', 0.6);
  }

  if (typesFound.length > 0) {
    scores.transportation_availability =
      (scores.transportation_availability ?? 0) + 1.5;

    // Question frames such as "Is there a ferry...", "May van ba...",
    // "Are taxis available..." are availability questions even when the exact
    // phrase is not in the trigger list.
    const frame =
      findPhrase(tokens, 'is there') !== -1 ||
      findPhrase(tokens, 'are there') !== -1 ||
      containsWord(tokens, 'may') ||
      containsWord(tokens, 'meron') ||
      containsWord(tokens, 'mayroon') ||
      containsWord(tokens, 'available') ||
      containsWord(tokens, 'pwede') ||
      containsWord(tokens, 'pwedeng');
    if (frame) scores.transportation_availability += 2;
  }

  if (placesFound.length > 0) {
    // A named destination (island, falls, spring) is more specific than the
    // generic "how do I travel" route wording, so it wins even when the user
    // also mentions the gateway municipality.
    scores.destination_inquiry = (scores.destination_inquiry ?? 0) + 6;
    scores.route_inquiry = (scores.route_inquiry ?? 0) + 0.5;
  }

  if (municipalitiesFound.length === 1) {
    scores.municipality_information =
      (scores.municipality_information ?? 0) + 0.5;
  }

  // A bare "San Jose to Culasi" or "Culasi" still carries enough structure to
  // answer, even without a question word.
  if (matchedTriggers.length === 0) {
    if (
      twoMunicipalities &&
      (scores.route_inquiry ?? 0) === 0 &&
      (scores.fare_inquiry ?? 0) === 0 &&
      (scores.schedule_inquiry ?? 0) === 0 &&
      (scores.travel_time_inquiry ?? 0) === 0 &&
      (scores.pickup_location_inquiry ?? 0) === 0 &&
      (scores.alternative_route_inquiry ?? 0) === 0
    ) {
      if (scores.transportation_availability === undefined) {
        scores.route_inquiry = 2.5;
      }
    } else if (
      municipalitiesFound.length === 1 &&
      typesFound.length === 0 &&
      placesFound.length === 0
    ) {
      scores.municipality_information = 2.5;
    }
  }

  const hasEntity =
    municipalitiesFound.length > 0 ||
    typesFound.length > 0 ||
    placesFound.length > 0;

  // A greeting never hijacks a question that mentions a real entity.
  if (hasEntity && scores.greetings !== undefined) {
    const otherScored = Object.entries(scores).some(
      ([id, value]) => id !== 'greetings' && value > 0
    );
    if (otherScored) delete scores.greetings;
  }

  let intent: IntentId = 'fallback';
  let intentScore = 0;

  for (const definition of INTENT_CATALOG) {
    if (definition.id === 'fallback') continue;
    const score = scores[definition.id] ?? 0;
    if (score === 0) continue;
    if (
      score > intentScore ||
      (score === intentScore &&
        definition.priority >
          (INTENT_BY_ID.get(intent)?.priority ?? 0))
    ) {
      intent = definition.id;
      intentScore = score;
    }
  }

  if (intentScore < 1.5) {
    intent = 'fallback';
    intentScore = 0;
  }

  const runnerUp = Object.entries(scores)
    .filter(([id]) => id !== intent)
    .reduce((max, [, value]) => Math.max(max, value), 0);

  const confidence =
    intentScore === 0
      ? 0
      : Math.round((intentScore / (intentScore + runnerUp)) * 100) / 100;

  return { intent, scores, matchedTriggers, intentScore, confidence };
}

export function analyzeMessage(
  rawMessage: string,
  selectedLanguage: LanguageCode
): Analysis {
  const normalized = normalizeText(rawMessage);
  const tokens = tokenize(normalized);
  const municipalityList = municipalityHits(normalized);
  const municipalitiesFound = orderMunicipalityPair(tokens, municipalityList);
  const typesFound = extractTransportTypes(normalized);
  const placesFound = extractPlaces(normalized);
  const outOfScope = extractOutOfScopePlaces(normalized);
  const detectedLanguage = detectLanguage(rawMessage, selectedLanguage);
  const thanks = isThanksMessage(tokens);

  const scored = scoreIntents(
    tokens,
    municipalitiesFound,
    typesFound,
    placesFound
  );

  let intent = scored.intent;
  if (
    thanks &&
    intent === 'fallback' &&
    municipalitiesFound.length === 0 &&
    typesFound.length === 0 &&
    placesFound.length === 0
  ) {
    intent = 'greetings';
  }

  return {
    raw: rawMessage,
    normalized,
    tokens,
    municipalities: municipalitiesFound,
    singleRole:
      municipalityList.length === 1
        ? directionTag(tokens, municipalityList[0].index)
        : null,
    types: typesFound,
    places: placesFound,
    outOfScope,
    selectedLanguage,
    detectedLanguage,
    intent,
    intentScore: scored.intentScore,
    confidence: scored.confidence,
    scores: scored.scores,
    matchedTriggers: scored.matchedTriggers,
    isThanks: thanks,
  };
}

export { municipalityById, typeById };
