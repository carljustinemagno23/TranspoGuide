# TranspoGuide Antique — Chatbot Architecture (Rule-Based)

The chatbot is deterministic and offline. It uses curated dictionaries, intent triggers and the validated Schema v2 datasets. It does not call an LLM, an NLP model, embeddings or any external AI service.

## Modules

| File | Responsibility |
|---|---|
| `src/services/chatbotEngine.ts` | Public façade: `processChatbotQuery`, `detectIntent`, `extractMunicipalities`, `extractTransportTypes`, `SUGGESTED_QUESTIONS`, re-exported types |
| `src/services/chatbot/normalize.ts` | Lowercasing, accent removal, tokenisation, Levenshtein distance, bounded typo tolerance, phrase matching |
| `src/services/chatbot/lexicon.ts` | Municipality aliases and misspellings, transportation synonyms, places, out-of-scope places, language markers |
| `src/services/chatbot/intents.ts` | Intent catalogue: ids, priorities, labels, examples, triggers |
| `src/services/chatbot/responses.ts` | Localised response templates for English, Filipino and Kinaray-a |
| `src/services/chatbot/analyze.ts` | Entity extraction, language detection, intent scoring, `Analysis` object |
| `src/services/chatbot/answers.ts` | Database-backed answer builders for all 15 intents |
| `src/services/chatbot/conversation.ts` | Phase 7 journey context and bounded-history helpers |
| `src/services/chatbot/types.ts` | Shared response shapes |

## Pipeline

1. Normalise the message.
2. Detect language (English, Filipino, Kinaray-a, mixed input allowed) while respecting the selected language.
3. Extract municipalities, transportation types and named places.
4. Score intents by trigger phrases and priority rules.
5. Resolve journey context (Phase 7): reuse, update or clear the remembered origin and destination.
6. Build an answer from the route engine and datasets. Reuse `routeFinderService`; never invent routes, fares, schedules, durations, transfers or terminals.
7. Return a typed `ChatbotResponse` with cards, follow-up suggestions, source note and the next `context`.

## Intents

`route_inquiry`, `fare_inquiry`, `schedule_inquiry`, `transportation_availability`, `terminal_location`, `pickup_location_inquiry`, `municipality_information`, `travel_instructions`, `destination_inquiry`, `travel_time_inquiry`, `alternative_route_inquiry`, `general_faq`, `greetings`, `help_request`, `fallback`.

## Languages

- English (`en`), Filipino (`fil`), Kinaray-a (`kar`).
- Curated dictionaries, aliases, common phrases, basic typo tolerance and mixed-language matching.
- This is not unrestricted natural-language understanding.

## Honesty rules

- Every response is derived from stored records.
- Missing fares, schedules, durations, stops, terminals and coordinates are labelled as missing.
- Unverified fares are never converted into a peso amount.
- Demo records never appear in production answers.

## Limits

- Deterministic trigger matching, not free-form understanding.
- Route answers depend on the 21 production routes currently recorded.
- Unsupported or ambiguous queries ask for clarification or return a fallback.
