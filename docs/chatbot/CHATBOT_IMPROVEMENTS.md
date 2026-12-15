# TranspoGuide Antique — Chatbot Improvements (Phase 7)

This phase builds on Phase 4. It keeps the rule-based architecture and adds conversation memory, bounded history, timestamps and extra tests.

## 1. Follow-up context

`processChatbotQuery(message, language, context?)` now accepts an optional `ChatbotJourneyContext`:

```ts
interface ChatbotJourneyContext {
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
}
```

Rules (`src/services/chatbot/conversation.ts`):

| User message | Context result |
|---|---|
| Mentions two municipalities | Pair replaced with the new origin and destination |
| Travel follow-up with no municipality (for example "How much is the fare?") | Remembered pair is reused |
| One municipality with an origin marker | Origin is replaced, destination is kept |
| One other municipality | Destination is replaced, origin is kept |
| Greeting, help, FAQ, availability, fallback or other non-travel intent | Context is cleared so stale routes are never reused |
| Same origin and destination | Context is cleared and the answer explains the same-municipality limit |
| Unknown stored ids | Context is ignored safely |

The next context is returned on every `ChatbotResponse` as `response.context`.

## 2. Conversation management

- `MAX_CHAT_HISTORY = 40` messages in memory and in `localStorage`.
- Older messages are trimmed with `trimChatHistory` on load, save and append.
- Clear chat resets messages, removes the saved history and clears the journey context.
- Each new message stores an ISO `timestamp` and shows a local time under the bubble. Older saved messages without a timestamp still load and render.
- The saved context is restored from the last bot response that has one.
- No personal information is stored. Only message text, language, response cards, feedback and timestamp.

## 3. Answer accuracy

- All travel answers still go through `routeFinderService` and the validated datasets.
- Fare follow-ups use the remembered corridor and keep unverified wording.
- Schedule follow-ups use the remembered corridor and label unverified times.
- Kinaray-a follow-ups reuse context and keep in-language honesty wording.

## 4. Interface

The existing design identity is kept. No new libraries and no redesign were added. Timestamps appear in small muted text inside each bubble. Clear chat, suggestions and follow-ups remain as in Phase 4.

## 5. Tests

`src/tests/phase7Chatbot.test.ts` adds 11 tests:

- route question stores the pair
- fare follow-up reuses the pair and quotes no peso amount
- schedule follow-up reuses the pair and stays honest
- new destination updates only the destination
- two new municipalities replace the pair
- unrelated question clears context
- Kinaray-a follow-up keeps context
- invalid stored context is ignored
- history trimming keeps the newest messages
- short history is unchanged
- custom and zero limits behave safely

Full suite: `npm test` (155 tests on this branch), `npm run lint`, `npm run build`.

## 6. Known limitations

- Context stores one journey pair only.
- A single municipality with no direction marker is treated as a new destination.
- History is trimmed to 40 messages; older messages are discarded, not archived.
