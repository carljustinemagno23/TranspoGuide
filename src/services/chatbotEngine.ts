/**
 * Public façade of the rule-based chatbot.
 *
 * The implementation is split into small, reviewable modules:
 *   normalize.ts  text canonicalisation and approximate phrase matching
 *   lexicon.ts    municipalities, vehicle synonyms, places, language markers
 *   intents.ts    intent catalog (labels, examples, triggers, priorities)
 *   responses.ts  multilingual response dataset
 *   analyze.ts    entity extraction, language detection, intent scoring
 *   answers.ts    database-backed answer builders
 *
 * Nothing here calls a model or an external service: every reply is produced
 * from the vocabulary above and the schema v2 datasets.
 */
import type {
  ChatbotIntent,
  LanguageCode,
  Municipality,
  TransportationType,
} from '../types/database';
import {
  analyzeMessage,
  extractMunicipalities as extractMunicipalitiesFromText,
  extractTransportTypes as extractTransportTypesFromText,
} from './chatbot/analyze';
import { answerMessage } from './chatbot/answers';
import { normalizeText } from './chatbot/normalize';
import {
  applyJourneyContext,
  type ChatbotJourneyContext,
} from './chatbot/conversation';
import type {
  ChatbotEngineMeta,
  ChatbotFollowUp,
  ChatbotResponse,
  StructuredChatbotCard,
} from './chatbot/types';

export type { ChatbotJourneyContext } from './chatbot/conversation';

export type {
  ChatbotEngineMeta,
  ChatbotFollowUp,
  ChatbotResponse,
  StructuredChatbotCard,
};

/** Canonical lowercase, accent-free, punctuation-free text. */
export { normalizeText };

/** Municipalities mentioned, ordered by first appearance. */
export function extractMunicipalities(normalized: string): Municipality[] {
  return extractMunicipalitiesFromText(normalizeText(normalized));
}

/** Transportation types mentioned, ordered by first appearance. */
export function extractTransportTypes(
  normalized: string
): TransportationType[] {
  return extractTransportTypesFromText(normalizeText(normalized));
}

/**
 * Primary intent for a normalised message. Kept for callers that only need the
 * label; `processChatbotQuery` runs the full analysis.
 */
export function detectIntent(
  normalized: string,
  language: LanguageCode = 'en'
): ChatbotIntent | 'fallback' {
  return analyzeMessage(normalized, language).intent;
}

/**
 * Full deterministic pipeline: normalise → detect language → extract entities →
 * score intents → build a database-backed answer.
 */
export function processChatbotQuery(
  rawMessage: string,
  language: LanguageCode,
  context: ChatbotJourneyContext | null = null
): ChatbotResponse {
  const rawAnalysis = analyzeMessage(rawMessage, language);
  const resolved = applyJourneyContext(rawAnalysis, context);
  return { ...answerMessage(resolved.analysis), context: resolved.nextContext };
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
  {
    id: 'sq-9',
    en: 'Where do I board the bus to Culasi?',
    fil: 'Saan ako sasakay ng bus papuntang Culasi?',
    kar: 'Diin ako magsakay kang bus paagto sa Culasi?',
  },
  {
    id: 'sq-10',
    en: 'How long does it take from San Jose to Culasi?',
    fil: 'Gaano katagal ang biyahe mula San Jose papuntang Culasi?',
    kar: 'Pira ka oras ang byahe halin sa San Jose paagto sa Culasi?',
  },
];
