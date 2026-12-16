import { useEffect, useRef, useState } from 'react';
import {
  Send,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  X,
  Globe,
  MessageSquare,
  MapPin,
  Loader2,
  CornerDownRight,
} from 'lucide-react';
import {
  processChatbotQuery,
  SUGGESTED_QUESTIONS,
  type ChatbotResponse,
  type StructuredChatbotCard,
} from '../services/chatbotEngine';
import { template } from '../services/chatbot/responses';
import {
  trimChatHistory,
  type ChatbotJourneyContext,
} from '../services/chatbot/conversation';
import { VerificationLabel } from './VerificationLabel';
import { VerificationBadges } from './VerificationBadges';
import type { LanguageCode } from '../types/database';
import type { FareInfoStatus, ScheduleInfoStatus } from '../services/routeFinderService';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  language: LanguageCode;
  /** ISO timestamp shown under the bubble. Older saved messages may lack it. */
  timestamp?: string;
  response?: ChatbotResponse;
  feedback?: 'helpful' | 'not_helpful' | null;
}

interface ChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  initialPrompt?: string | null;
  onConsumedInitialPrompt?: () => void;
}

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  fil: 'Filipino',
  kar: 'Kinaray-a',
};

interface UiCopy {
  title: string;
  subtitle: string;
  placeholder: string;
  send: string;
  close: string;
  clear: string;
  clearHint: string;
  suggestedTitle: string;
  followUpsTitle: string;
  typing: string;
  welcome: string;
  helpfulAsk: string;
  thankFeedback: string;
  karNotice: string;
  labels: {
    transportType: string;
    fare: string;
    schedule: string;
    travelTime: string;
    distance: string;
    direction: string;
    routeDescription: string;
    operator: string;
    boarding: string;
    dropoff: string;
    stops: string;
    transferVia: string;
    source: string;
    lastVerified: string;
    ruleMatch: string;
    helpful: string;
    notHelpful: string;
    terminalContact: string;
  };
  statuses: Record<FareInfoStatus | ScheduleInfoStatus, string>;
  answerKinds: Record<ChatbotResponse['answerKind'], string>;
}

const STATUS_LABELS_EN = {
  verified: 'Verified',
  pending: 'Pending verification',
  unavailable: 'Unavailable',
  not_recorded: 'Not recorded',
};

const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    title: 'Antique Multilingual FAQ Chatbot',
    subtitle: 'Deterministic rule-based assistant for Antique’s 18 municipalities',
    placeholder: 'Ask about routes, fares, schedules, terminals, or Malalison Island...',
    send: 'Send',
    close: 'Close chatbot',
    clear: 'Clear chat',
    clearHint: 'Start a new conversation',
    suggestedTitle: 'Suggested questions',
    followUpsTitle: 'Ask a follow-up',
    typing: 'Looking up recorded information...',
    welcome:
      'Welcome! Ask me about routes, fares, schedules, terminals, boarding points, travel time, or destinations across Antique Province’s 18 municipalities. I only repeat what the dataset records, and I say so clearly when information has not been collected or verified.',
    helpfulAsk: 'Was this helpful?',
    thankFeedback: 'Thank you for your feedback.',
    karNotice: '',
    labels: {
      transportType: 'Transportation type',
      fare: 'Fare',
      schedule: 'Schedule',
      travelTime: 'Travel time',
      distance: 'Distance',
      direction: 'Direction',
      routeDescription: 'Route description',
      operator: 'Operator',
      boarding: 'Boarding point',
      dropoff: 'Drop-off point',
      stops: 'Intermediate stops',
      transferVia: 'Transfer at',
      source: 'Source',
      lastVerified: 'Last verified',
      ruleMatch: 'Rule match',
      helpful: 'Mark response helpful',
      notHelpful: 'Mark response not helpful',
      terminalContact: 'Contact',
    },
    statuses: STATUS_LABELS_EN,
    answerKinds: {
      database: 'From the dataset',
      curated_faq: 'Curated FAQ',
      guidance: 'Guidance',
      fallback: 'No matching rule',
      scope: 'Coverage note',
    },
  },
  fil: {
    title: 'Antique Multilingual FAQ Chatbot',
    subtitle: 'Rule-based assistant para sa 18 munisipalidad ng Lalawigan ng Antique',
    placeholder: 'Magtanong tungkol sa ruta, pamasahe, iskedyul, terminal, o Malalison Island...',
    send: 'Ipadala',
    close: 'Isara ang chatbot',
    clear: 'Burahin ang usapan',
    clearHint: 'Magsimula ng bagong usapan',
    suggestedTitle: 'Mga mungkahing tanong',
    followUpsTitle: 'Mag-follow-up na tanong',
    typing: 'Sinusuri ang mga nakatalang impormasyon...',
    welcome:
      'Maligayang pagdating! Magtanong tungkol sa ruta, pamasahe, iskedyul, terminal, sakayan, tagal ng biyahe, o destinasyon sa 18 munisipalidad ng Antique. Ang sasabihin ko lamang ay ang nakatala sa dataset, at malinaw kong sasabihin kapag wala pang nakolekta o hindi pa beripikado.',
    helpfulAsk: 'Nakatulong ba ito?',
    thankFeedback: 'Salamat sa iyong feedback.',
    karNotice: '',
    labels: {
      transportType: 'Uri ng sasakyan',
      fare: 'Pamasahe',
      schedule: 'Iskedyul',
      travelTime: 'Tagal ng biyahe',
      distance: 'Distansya',
      direction: 'Direksyon',
      routeDescription: 'Paglalarawan ng ruta',
      operator: 'Operator',
      boarding: 'Sakayan',
      dropoff: 'Babaan',
      stops: 'Mga hintong dadaan',
      transferVia: 'Paglipat sa',
      source: 'Pinagmulan',
      lastVerified: 'Huling beripikasyon',
      ruleMatch: 'Tugma ng rule',
      helpful: 'Markahan bilang nakatulong',
      notHelpful: 'Markahan bilang hindi nakatulong',
      terminalContact: 'Kontak',
    },
    statuses: {
      verified: 'Beripikado',
      pending: 'Pending verification',
      unavailable: 'Hindi available',
      not_recorded: 'Wala pang nakatala',
    },
    answerKinds: {
      database: 'Mula sa dataset',
      curated_faq: 'Kurasyong FAQ',
      guidance: 'Gabay',
      fallback: 'Walang tumugmang rule',
      scope: 'Paalala sa saklaw',
    },
  },
  kar: {
    title: 'Antique Multilingual FAQ Chatbot',
    subtitle: 'Rule-based assistant para sa 18 ka munisipalidad kang Probinsya kang Antique',
    placeholder: 'Mamangkot parti sa ruta, plete, iskedyul, terminal, ukon Malalison Island...',
    send: 'Ipadala',
    close: 'Isara ang chatbot',
    clear: 'Limpyuhan ang istorya',
    clearHint: 'Magsugod kang bag-o nga istorya',
    suggestedTitle: 'Mga pwede ipamangkot',
    followUpsTitle: 'Iban pa nga pamangkot',
    typing: 'Ginapangita ang nakalista nga impormasyon...',
    welcome:
      'Mayad nga pag-abot! Pwede kaw mamangkot parti sa ruta, plete, iskedyul, terminal, sakayan, kadugay kang byahe, ukon pasyalan sa 18 ka banwa kang Antique. Ang isugid ko lang amo ang nakalista sa dataset, kag isugid ko gid kon wara pa dya nakolekta ukon wara pa ma-verify.',
    helpfulAsk: 'Nakabulig bala dya?',
    thankFeedback: 'Salamat sa imo feedback.',
    karNotice:
      'Note: Kinaray-a entries are community drafts scheduled for review by a competent local Kinaray-a speaker before formal publication.',
    labels: {
      transportType: 'Klase kang sarakyan',
      fare: 'Plete',
      schedule: 'Iskedyul',
      travelTime: 'Kadugay kang byahe',
      distance: 'Distansya',
      direction: 'Direksyon',
      routeDescription: 'Paglalarawan kang ruta',
      operator: 'Operator',
      boarding: 'Sakayan',
      dropoff: 'Babaan',
      stops: 'Mga hintuan nga agian',
      transferVia: 'Pagsaylo sa',
      source: 'Halinan',
      lastVerified: 'Urihi nga beripikasyon',
      ruleMatch: 'Tugma kang rule',
      helpful: 'Markahan nga nakabulig',
      notHelpful: 'Markahan nga wara nakabulig',
      terminalContact: 'Kontak',
    },
    statuses: {
      verified: 'Beripikado',
      pending: 'Pending verification',
      unavailable: 'Wara available',
      not_recorded: 'Wara pa nakalista',
    },
    answerKinds: {
      database: 'Halin sa dataset',
      curated_faq: 'Kurasyado nga FAQ',
      guidance: 'Tuytoy',
      fallback: 'Wara tumugma nga rule',
      scope: 'Pahibalo sa saklaw',
    },
  },
};

const STORAGE_KEY = 'antique_transit_chat_history_v1';

function formatMessageTime(
  iso: string | undefined,
  language: LanguageCode
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(language === 'en' ? 'en-PH' : 'fil-PH', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function loadSavedChat(language: LanguageCode): {
  messages: ChatMessage[];
  context: ChatbotJourneyContext | null;
} {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as ChatMessage[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const messages = trimChatHistory(parsed);
        const lastWithResponse = [...messages]
          .reverse()
          .find((message) => message.sender === 'bot' && message.response);
        return {
          messages,
          context: lastWithResponse?.response?.context ?? null,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    messages: [
      {
        id: 'welcome-msg',
        sender: 'bot',
        text: UI_COPY[language].welcome,
        language,
        feedback: null,
        timestamp: new Date().toISOString(),
      },
    ],
    context: null,
  };
}

const CHIP_TONES: Record<FareInfoStatus | ScheduleInfoStatus, string> = {
  verified: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending: 'border-amber-200 bg-amber-50 text-amber-900',
  unavailable: 'border-slate-200 bg-slate-100 text-slate-600',
  not_recorded: 'border-slate-200 bg-slate-100 text-slate-600',
};

function RouteCard({
  card,
  copy,
}: {
  card: StructuredChatbotCard;
  copy: UiCopy;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <span className="font-display text-sm font-semibold text-sky-950">
          {card.origin === card.destination
            ? card.origin
            : `${card.origin} → ${card.destination}`}
        </span>
        <VerificationBadges verification={card.verification} />
      </div>

      {card.transferVia && (
        <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-900">
          <CornerDownRight className="h-3 w-3" aria-hidden="true" />
          {card.transferVia}
        </p>
      )}

      <dl className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.transportType}</dt>
          <dd className="font-medium text-slate-900">
            {card.transportationType}
            <span className="ml-1 font-normal text-slate-500">
              · {card.operatorName}
            </span>
          </dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.direction}</dt>
          <dd className="text-slate-800">{card.directionLabel}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.fare}</dt>
          <dd className="space-y-1">
            <span className="block text-slate-900">{card.fareText}</span>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${CHIP_TONES[card.fareStatus]}`}
            >
              {copy.statuses[card.fareStatus]}
            </span>
            {card.fareNote && (
              <span className="block text-[11px] text-slate-500">
                {card.fareNote}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.schedule}</dt>
          <dd className="space-y-1">
            <span className="block text-slate-800">{card.scheduleText}</span>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${CHIP_TONES[card.scheduleStatus]}`}
            >
              {copy.statuses[card.scheduleStatus]}
            </span>
          </dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.travelTime}</dt>
          <dd className="text-slate-800">{card.travelTimeText}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.distance}</dt>
          <dd className="text-slate-800">{card.distanceText}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-slate-500">
            {copy.labels.routeDescription}
          </dt>
          <dd className="text-slate-800">{card.routeDescription}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.boarding}</dt>
          <dd className="text-slate-800">{card.boardingPoint}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500">{copy.labels.dropoff}</dt>
          <dd className="text-slate-800">{card.dropoffPoint}</dd>
        </div>
        {card.intermediateStops.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="font-medium text-slate-500">{copy.labels.stops}</dt>
            <dd className="text-slate-800">
              {card.intermediateStops.join(' · ')}
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
        <span>
          {copy.labels.source}: {card.sourceName}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">
          {copy.labels.lastVerified}: {card.lastVerifiedDate}
        </span>
      </div>
    </div>
  );
}

export function ChatbotModal({
  isOpen,
  onClose,
  language,
  onChangeLanguage,
  initialPrompt,
  onConsumedInitialPrompt,
}: ChatbotModalProps) {
  const [initialChat] = useState(() => loadSavedChat(language));
  const [messages, setMessages] = useState<ChatMessage[]>(initialChat.messages);
  const [journeyContext, setJourneyContext] =
    useState<ChatbotJourneyContext | null>(initialChat.context);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimChatHistory(messages)));
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen, messages, isTyping]);

  // Update the welcome message if the conversation only contains it and the
  // user switches language.
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome-msg') {
        return [
          {
            ...prev[0],
            language,
            text: UI_COPY[language].welcome,
          },
        ];
      }
      return prev;
    });
  }, [language]);

  const sendMessage = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sender: 'user',
      text: trimmed,
      language,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => trimChatHistory([...prev, userMsg]));
    setInput('');
    setIsTyping(true);

    // Brief deterministic lookup indicator (~320ms)
    setTimeout(() => {
      const res = processChatbotQuery(trimmed, language, journeyContext);
      const botMsg: ChatMessage = {
        id: res.id,
        sender: 'bot',
        text: res.text,
        language,
        timestamp: new Date().toISOString(),
        response: res,
        feedback: null,
      };
      setJourneyContext(res.context ?? null);
      setMessages((prev) => trimChatHistory([...prev, botMsg]));
      setIsTyping(false);
    }, 320);
  };

  useEffect(() => {
    if (isOpen && initialPrompt) {
      sendMessage(initialPrompt);
      onConsumedInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPrompt]);

  const handleClear = () => {
    const fresh: ChatMessage = {
      id: 'welcome-msg',
      sender: 'bot',
      text: UI_COPY[language].welcome,
      language,
      feedback: null,
      timestamp: new Date().toISOString(),
    };
    setMessages([fresh]);
    setJourneyContext(null);
    localStorage.removeItem(STORAGE_KEY);
    inputRef.current?.focus();
  };

  const handleFeedback = (msgId: string, val: 'helpful' | 'not_helpful') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback: val } : m))
    );
  };

  if (!isOpen) return null;

  const copy = UI_COPY[language];
  let lastBotIndex = -1;
  messages.forEach((message, index) => {
    if (message.sender === 'bot' && message.response) lastBotIndex = index;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chatbot-modal-title"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-xl sm:h-[88vh] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-slate-200">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-sky-950 px-4 py-3.5 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="chatbot-modal-title"
                className="truncate font-display text-base font-bold text-white"
              >
                {copy.title}
              </h2>
              <p className="truncate text-xs text-sky-200">{copy.subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Language Switcher */}
            <div
              className="flex items-center rounded-lg bg-sky-900 p-1"
              role="group"
              aria-label="Select chatbot language"
            >
              <Globe
                className="mx-1.5 hidden h-3.5 w-3.5 text-teal-300 sm:block"
                aria-hidden="true"
              />
              {(['en', 'fil', 'kar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  aria-pressed={language === code}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    language === code
                      ? 'bg-white text-sky-950 shadow-sm'
                      : 'text-sky-100 hover:text-white'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleClear}
              title={`${copy.clear} — ${copy.clearHint}`}
              aria-label={copy.clear}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-800 px-2.5 text-xs font-medium text-sky-100 hover:bg-sky-900"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.clear}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={copy.close}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-sky-800 text-sky-100 hover:bg-sky-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Optional Kinaray-a review notice */}
        {copy.karNotice && (
          <div
            className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6"
            role="note"
          >
            {copy.karNotice}
          </div>
        )}

        {/* Main Body: Chat stream + Suggested Questions */}
        <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Chat Messages */}
          <div className="flex flex-1 flex-col overflow-hidden">
            <div
              className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4 sm:p-6"
              role="log"
              aria-live="polite"
              aria-label="Chat history"
            >
              {messages.map((msg, index) => {
                const isLatestBot =
                  msg.sender === 'bot' &&
                  index === lastBotIndex &&
                  Boolean(msg.response?.followUps.length);
                const showLanguageNote =
                  msg.response &&
                  msg.response.detectedLanguage !== msg.response.language &&
                  msg.response.detectedLanguage !== language;
                const messageTime = formatMessageTime(msg.timestamp, msg.language);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[82%] ${
                        msg.sender === 'user'
                          ? 'bg-sky-800 text-white'
                          : 'border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {messageTime && (
                        <p
                          className={`mt-1 text-[10px] tabular-nums ${
                            msg.sender === 'user' ? 'text-sky-200' : 'text-slate-400'
                          }`}
                        >
                          {messageTime}
                        </p>
                      )}

                      {/* Language detection note */}
                      {msg.response && showLanguageNote && (
                        <p className="mt-2 rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] text-sky-900">
                          {template('language_mismatch', language, {
                            detected:
                              LANGUAGE_LABELS[msg.response.detectedLanguage],
                            selected: LANGUAGE_LABELS[language],
                          })}
                        </p>
                      )}

                      {/* Structured verified cards */}
                      {msg.response &&
                        msg.response.structuredCards.length > 0 && (
                          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                            {msg.response.structuredCards.map((card, idx) => (
                              <RouteCard
                                key={`${msg.id}-card-${idx}`}
                                card={card}
                                copy={copy}
                              />
                            ))}
                          </div>
                        )}

                      {/* Terminals when applicable */}
                      {msg.response && msg.response.terminals.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                          {msg.response.terminals.map((term) => (
                            <div
                              key={term.terminal_id}
                              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-sky-950">
                                  <MapPin
                                    className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                                    aria-hidden="true"
                                  />
                                  {term.terminal_name}
                                </span>
                                <VerificationLabel
                                  status={term.verification_status}
                                />
                              </div>
                              <p className="mt-1 text-slate-700">
                                {term.address_or_location}
                              </p>
                              <p className="mt-1 text-slate-500">
                                {copy.labels.terminalContact}:{' '}
                                {term.contact_information}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Follow-up suggestions for the latest answer */}
                      {isLatestBot && msg.response && (
                        <div className="mt-3 border-t border-slate-100 pt-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            {copy.followUpsTitle}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {msg.response.followUps.map((followUp, idx) => (
                              <button
                                key={`${msg.id}-follow-${idx}`}
                                type="button"
                                onClick={() => sendMessage(followUp.prompt)}
                                disabled={isTyping}
                                className="cursor-pointer rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-left text-xs font-medium text-sky-950 transition-colors hover:border-teal-500 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {followUp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Source & Metadata Footer for Bot Responses */}
                      {msg.response && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-2">
                            <VerificationLabel
                              status={msg.response.verificationStatus}
                            />
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-600">
                              {copy.answerKinds[msg.response.answerKind]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{msg.response.sourceNote}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {copy.labels.ruleMatch}{' '}
                              {Math.round(msg.response.confidence * 100)}%
                            </span>
                          </div>

                          {/* Feedback buttons */}
                          <div className="flex items-center gap-2">
                            {msg.feedback ? (
                              <span className="font-medium text-emerald-700">
                                {copy.thankFeedback}
                              </span>
                            ) : (
                              <>
                                <span>{copy.helpfulAsk}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFeedback(msg.id, 'helpful')
                                  }
                                  aria-label={copy.labels.helpful}
                                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                  <ThumbsUp
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFeedback(msg.id, 'not_helpful')
                                  }
                                  aria-label={copy.labels.notHelpful}
                                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                >
                                  <ThumbsDown
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isTyping && (
                <div
                  className="flex items-start"
                  role="status"
                  aria-live="polite"
                >
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-500">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-teal-600"
                      aria-hidden="true"
                    />
                    {copy.typing}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:px-6 sm:py-4"
            >
              <label htmlFor="chatbot-input" className="sr-only">
                {copy.placeholder}
              </label>
              <input
                ref={inputRef}
                id="chatbot-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.placeholder}
                autoComplete="off"
                className="h-11 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                aria-label={copy.send}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{copy.send}</span>
              </button>
            </form>
          </div>

          {/* Suggested Questions Sidebar */}
          <aside className="max-h-48 shrink-0 overflow-y-auto border-t border-slate-200 bg-white p-4 lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
            <h3 className="font-display text-xs font-semibold tracking-wide text-slate-500">
              {copy.suggestedTitle}
            </h3>
            <div className="mt-3 flex flex-row gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible">
              {SUGGESTED_QUESTIONS.map((sq) => {
                const label = sq[language];
                return (
                  <button
                    key={sq.id}
                    type="button"
                    onClick={() => sendMessage(label)}
                    disabled={isTyping}
                    className="shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:bg-teal-50 hover:text-sky-950 disabled:cursor-not-allowed disabled:opacity-50 lg:shrink"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
