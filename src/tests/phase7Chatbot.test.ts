import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { processChatbotQuery } from '../services/chatbotEngine';
import {
  MAX_CHAT_HISTORY,
  trimChatHistory,
  type ChatbotJourneyContext,
} from '../services/chatbot/conversation';
import type { LanguageCode } from '../types/database';

function ask(
  text: string,
  language: LanguageCode = 'en',
  context: ChatbotJourneyContext | null = null
) {
  return processChatbotQuery(text, language, context);
}

describe('Phase 7 — chatbot follow-up context', () => {
  test('a route question stores the journey pair', () => {
    const res = ask('How can I travel from San Jose to Sibalom?');
    assert.equal(res.intent, 'route_inquiry');
    assert.equal(res.context?.originId, 'MUN-12');
    assert.equal(res.context?.destinationId, 'MUN-15');
    assert.ok(res.structuredCards.length > 0);
  });

  test('a fare follow-up reuses the remembered journey', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const fare = ask('How much is the fare?', 'en', first.context ?? null);
    assert.equal(fare.intent, 'fare_inquiry');
    assert.equal(fare.context?.originId, 'MUN-12');
    assert.equal(fare.context?.destinationId, 'MUN-15');
    assert.ok(fare.structuredCards.length > 0);
    assert.match(fare.text, /San Jose de Buenavista/);
    assert.match(fare.text, /Sibalom/);
    assert.doesNotMatch(fare.text, /(?:PHP|₱)\s?\d/i);
  });

  test('a schedule follow-up reuses the same journey and stays honest', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const schedule = ask('What is the schedule?', 'en', first.context ?? null);
    assert.equal(schedule.intent, 'schedule_inquiry');
    assert.equal(schedule.context?.destinationId, 'MUN-15');
    assert.ok(schedule.structuredCards.length > 0);
    assert.match(schedule.text, /not verified|unavailable|no .*record/i);
  });

  test('a new destination updates only the destination', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const changed = ask('How much is the fare to Culasi?', 'en', first.context ?? null);
    assert.equal(changed.context?.originId, 'MUN-12');
    assert.equal(changed.context?.destinationId, 'MUN-06');
  });

  test('two new municipalities replace the stored pair', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const second = ask(
      'How can I travel from Sibalom to San Jose de Buenavista?',
      'en',
      first.context ?? null
    );
    assert.equal(second.context?.originId, 'MUN-15');
    assert.equal(second.context?.destinationId, 'MUN-12');
  });

  test('an unrelated question clears the context', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const greeting = ask('Hello!', 'en', first.context ?? null);
    assert.equal(greeting.intent, 'greetings');
    assert.equal(greeting.context, null);
  });

  test('Kinaray-a follow-up keeps the remembered journey', () => {
    const first = ask('How can I travel from San Jose to Sibalom?');
    const fare = ask('Tagpira ang plete?', 'kar', first.context ?? null);
    assert.equal(fare.intent, 'fare_inquiry');
    assert.equal(fare.language, 'kar');
    assert.equal(fare.context?.destinationId, 'MUN-15');
    assert.doesNotMatch(fare.text, /(?:PHP|₱)\s?\d/i);
  });

  test('an invalid stored context is ignored safely', () => {
    const res = ask('How much is the fare?', 'en', {
      originId: 'MUN-999',
      originName: 'Unknown',
      destinationId: 'MUN-998',
      destinationName: 'Unknown',
    });
    assert.equal(res.context, null);
    assert.equal(res.intent, 'fare_inquiry');
  });
});

describe('Phase 7 — bounded chat history', () => {
  test('history is trimmed to the newest messages', () => {
    const all = Array.from({ length: MAX_CHAT_HISTORY + 15 }, (_, index) => index);
    const trimmed = trimChatHistory(all);
    assert.equal(trimmed.length, MAX_CHAT_HISTORY);
    assert.equal(trimmed[0], 15);
    assert.equal(trimmed[trimmed.length - 1], all[all.length - 1]);
  });

  test('short history is returned unchanged', () => {
    const short = ['a', 'b', 'c'];
    assert.deepEqual(trimChatHistory(short), short);
  });

  test('custom limits and zero limits behave safely', () => {
    assert.deepEqual(trimChatHistory([1, 2, 3, 4], 2), [3, 4]);
    assert.deepEqual(trimChatHistory([1, 2, 3], 0), []);
  });
});
