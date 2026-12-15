/**
 * Public response shapes for the rule-based chatbot.
 * Kept in a separate module so the engine, the answer builders and the UI can
 * share them without circular imports.
 */
import type {
  ChatbotIntent,
  LanguageCode,
  RouteVerification,
  TerminalRecord,
  VerificationStatus,
} from '../../types/database';
import type {
  FareInfoStatus,
  ScheduleInfoStatus,
} from '../routeFinderService';
import type { ChatbotJourneyContext } from './conversation';

export type AnswerKind =
  | 'database'
  | 'curated_faq'
  | 'guidance'
  | 'fallback'
  | 'scope';

export interface StructuredChatbotCard {
  routeId: string;
  origin: string;
  destination: string;
  transportationType: string;
  operatorName: string;
  routeDescription: string;
  directionLabel: string;
  fareText: string;
  fareStatus: FareInfoStatus;
  fareNote: string | null;
  scheduleText: string;
  scheduleStatus: ScheduleInfoStatus;
  scheduleNote: string | null;
  travelTimeText: string;
  distanceText: string;
  boardingPoint: string;
  dropoffPoint: string;
  intermediateStops: string[];
  verificationStatus: VerificationStatus;
  verification: RouteVerification;
  sourceName: string;
  lastVerifiedDate: string;
  /** Set on transfer legs: the municipality where the passenger changes vehicle. */
  transferVia?: string;
}

export interface ChatbotFollowUp {
  label: string;
  prompt: string;
}

export interface ChatbotEngineMeta {
  direct: number;
  transfers: number;
  hiddenByFilters: number;
}

export interface ChatbotResponse {
  /** Journey context after this answer; null when there is no active journey. */
  context?: ChatbotJourneyContext | null;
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
  /** 0–1 score of the winning intent against the runner-up. */
  confidence: number;
  detectedLanguage: LanguageCode;
  answerKind: AnswerKind;
  followUps: ChatbotFollowUp[];
  meta: ChatbotEngineMeta;
}
