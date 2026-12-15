/**
 * Phase 7 — Conversation context and bounded history helpers.
 *
 * The context remembers only the last recorded journey pair (origin and
 * destination municipalities). It is deterministic: follow-up travel questions
 * reuse the pair; two new municipalities replace it; one new municipality
 * updates the matching endpoint; unrelated intents clear it so stale routes are
 * never reused by accident.
 */
import type { Municipality } from '../../types/database';
import { municipalityById, type Analysis } from './analyze';

export interface ChatbotJourneyContext {
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
}

/** Maximum number of chat messages kept in memory and in localStorage. */
export const MAX_CHAT_HISTORY = 40;

const FOLLOW_UP_INTENTS = new Set<string>([
  'route_inquiry',
  'fare_inquiry',
  'schedule_inquiry',
  'travel_time_inquiry',
  'pickup_location_inquiry',
  'terminal_location',
  'alternative_route_inquiry',
  'travel_instructions',
]);

function journey(origin: Municipality, destination: Municipality): ChatbotJourneyContext {
  return {
    originId: origin.municipality_id,
    originName: origin.municipality_name,
    destinationId: destination.municipality_id,
    destinationName: destination.municipality_name,
  };
}

export interface ContextResolution {
  analysis: Analysis;
  nextContext: ChatbotJourneyContext | null;
  usedContext: boolean;
}

export function applyJourneyContext(
  analysis: Analysis,
  context: ChatbotJourneyContext | null
): ContextResolution {
  if (!FOLLOW_UP_INTENTS.has(analysis.intent)) {
    return { analysis, nextContext: null, usedContext: false };
  }

  const mentioned = analysis.municipalities;
  if (mentioned.length >= 2) {
    const [origin, destination] = mentioned;
    const nextContext =
      origin.municipality_id === destination.municipality_id
        ? null
        : journey(origin, destination);
    return { analysis, nextContext, usedContext: false };
  }

  if (!context) return { analysis, nextContext: null, usedContext: false };
  const ctxOrigin = municipalityById.get(context.originId);
  const ctxDestination = municipalityById.get(context.destinationId);
  if (!ctxOrigin || !ctxDestination) return { analysis, nextContext: null, usedContext: false };

  if (mentioned.length === 0) {
    return {
      analysis: { ...analysis, municipalities: [ctxOrigin, ctxDestination] },
      nextContext: context,
      usedContext: true,
    };
  }

  const single = mentioned[0];
  if (analysis.singleRole === 'origin') {
    const nextContext =
      single.municipality_id === ctxDestination.municipality_id
        ? null
        : journey(single, ctxDestination);
    return {
      analysis: { ...analysis, municipalities: [single, ctxDestination] },
      nextContext,
      usedContext: true,
    };
  }

  if (
    single.municipality_id === ctxOrigin.municipality_id ||
    single.municipality_id === ctxDestination.municipality_id
  ) {
    return {
      analysis: { ...analysis, municipalities: [ctxOrigin, ctxDestination] },
      nextContext: context,
      usedContext: true,
    };
  }

  const nextContext = journey(ctxOrigin, single);
  return {
    analysis: { ...analysis, municipalities: [ctxOrigin, single] },
    nextContext,
    usedContext: true,
  };
}

export function trimChatHistory<T>(messages: T[], max = MAX_CHAT_HISTORY): T[] {
  if (max <= 0) return [];
  if (messages.length <= max) return messages;
  return messages.slice(messages.length - max);
}
