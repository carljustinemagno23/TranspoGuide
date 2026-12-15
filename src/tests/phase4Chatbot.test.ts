import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectIntent,
  extractMunicipalities,
  extractTransportTypes,
  normalizeText,
  processChatbotQuery,
  SUGGESTED_QUESTIONS,
} from '../services/chatbotEngine';
import { INTENT_CATALOG } from '../services/chatbot/intents';
import { RESPONSE_TEXT } from '../services/chatbot/responses';
import { PLACES, TYPE_SYNONYMS } from '../services/chatbot/lexicon';
import type { LanguageCode } from '../types/database';

const LANGUAGES: LanguageCode[] = ['en', 'fil', 'kar'];

function ask(text: string, language: LanguageCode = 'en') {
  return processChatbotQuery(text, language);
}

function assertNoFabricatedFare(text: string) {
  assert.doesNotMatch(
    text,
    /(?:PHP|₱)\s?\d/i,
    `A peso amount was quoted without a verified tariff: ${text}`
  );
}

describe('Phase 4 — intent catalog and response dataset', () => {
  test('the catalog documents every intent exactly once', () => {
    const ids = INTENT_CATALOG.map((intent) => intent.id);
    assert.equal(ids.length, new Set(ids).size, 'duplicate intent id');
    assert.deepEqual(
      [...ids].sort(),
      [
        'alternative_route_inquiry',
        'destination_inquiry',
        'fallback',
        'fare_inquiry',
        'general_faq',
        'greetings',
        'help_request',
        'municipality_information',
        'pickup_location_inquiry',
        'route_inquiry',
        'schedule_inquiry',
        'terminal_location',
        'transportation_availability',
        'travel_instructions',
        'travel_time_inquiry',
      ],
      'intent catalog drifted from the agreed list'
    );

    for (const intent of INTENT_CATALOG) {
      for (const language of LANGUAGES) {
        assert.ok(intent.labels[language].trim(), `${intent.id} label ${language}`);
        assert.ok(
          intent.examples[language].trim(),
          `${intent.id} example ${language}`
        );
      }
    }
    assert.equal(
      INTENT_CATALOG.find((intent) => intent.id === 'fallback')?.triggers.length,
      0,
      'fallback must not have triggers'
    );
  });

  test('every response template is written in all three languages', () => {
    for (const [id, template] of Object.entries(RESPONSE_TEXT)) {
      for (const language of LANGUAGES) {
        assert.ok(template[language].trim(), `${id} is empty in ${language}`);
      }
    }
  });

  test('generic vehicle words are not treated as ferry evidence', () => {
    assert.ok(TYPE_SYNONYMS['TYPE-FERRY'].every((term) => term !== 'sakayan'));
    const generic = ask('May sasakyan ba papuntang Culasi?', 'fil');
    assert.equal(generic.detectedTransportTypes.length, 0);
    assert.notEqual(generic.intent, 'fallback');
  });

  test('destination places map to a gateway municipality and curated FAQ', () => {
    const malalison = PLACES.find((place) => place.id === 'mararison');
    assert.equal(malalison?.municipalityId, 'MUN-06');
    assert.equal(malalison?.faqId, 'FAQ-09-MALALISON');
  });
});

describe('Phase 4 — normalisation, entities and language detection', () => {
  test('text is lowercased, accent-free and punctuation-free', () => {
    assert.equal(
      normalizeText('  Paano   pumunta, sa CULASI?! '),
      'paano pumunta sa culasi'
    );
  });

  test('municipality aliases and common misspellings resolve', () => {
    const aliases = extractMunicipalities(
      normalizeText('from San Hose to Sibalo and Culas')
    ).map((municipality) => municipality.municipality_name);
    assert.deepEqual(aliases, [
      'San Jose de Buenavista',
      'Sibalom',
      'Culasi',
    ]);
  });

  test('transportation synonyms and typos resolve', () => {
    const types = extractTransportTypes(
      normalizeText('jeepny, traysikel, barko, v hire')
    ).map((type) => type.type_name);
    assert.ok(types.includes('Jeepneys'), 'jeepny should resolve to jeepneys');
    assert.ok(types.includes('Tricycles'), 'traysikel should resolve to tricycles');
    assert.ok(types.includes('Ferries & Water Transport'), 'barko should resolve');
    assert.ok(types.includes('Passenger Vans'), 'v hire should resolve');
  });

  test('origin and destination order follows the direction markers', () => {
    const forward = ask('How do I get to Culasi from San Jose?');
    assert.deepEqual(forward.detectedMunicipalities, [
      'San Jose de Buenavista',
      'Culasi',
    ]);
    assert.equal(forward.structuredCards[0]?.origin, 'San Jose de Buenavista');

    const reverse = ask('Paano pumunta sa Culasi mula San Jose?', 'fil');
    assert.deepEqual(reverse.detectedMunicipalities, [
      'San Jose de Buenavista',
      'Culasi',
    ]);
  });

  test('language detection is informational and the selected language wins', () => {
    const response = ask(
      'Tagpira ang plete halin sa San Jose paagto sa Sibalom?',
      'en'
    );
    assert.equal(response.intent, 'fare_inquiry');
    assert.equal(response.detectedLanguage, 'kar');
    assert.equal(response.language, 'en');
    assert.match(response.text, /fare record/i);
  });
});

describe('Phase 4 — route and destination answers', () => {
  test('an English route question returns recorded cards and follow-ups', () => {
    const response = ask('How can I travel from San Jose to Culasi?');
    assert.equal(response.intent, 'route_inquiry');
    assert.equal(response.answerKind, 'database');
    assert.ok(response.structuredCards.length >= 2);
    assert.equal(response.structuredCards[0].origin, 'San Jose de Buenavista');
    assert.equal(response.structuredCards[0].destination, 'Culasi');
    assert.ok(response.structuredCards[0].fareStatus.length > 0);
    assert.ok(response.structuredCards[0].scheduleStatus.length > 0);
    assert.ok(response.structuredCards[0].directionLabel.length > 0);
    assert.ok(response.followUps.length >= 2);
    assert.ok(response.confidence > 0 && response.confidence <= 1);
    assert.ok(response.meta.direct >= 2);
  });

  test('Filipino and Kinaray-a route questions are answered in-language', () => {
    const fil = ask('Paano pumunta sa Culasi mula San Jose?', 'fil');
    assert.equal(fil.language, 'fil');
    assert.equal(fil.intent, 'route_inquiry');
    assert.match(fil.text, /San Jose de Buenavista/);
    assert.match(fil.followUps[0].label, /pamasahe/i);

    const kar = ask('Paano ako makaagto sa Culasi halin sa San Jose?', 'kar');
    assert.equal(kar.language, 'kar');
    assert.equal(kar.intent, 'route_inquiry');
    assert.match(kar.text, /Culasi/);
    assert.match(kar.followUps[0].label, /plete/i);
  });

  test('a message with only a destination asks for the origin', () => {
    const response = ask('How do I travel to Culasi?');
    assert.equal(response.intent, 'route_inquiry');
    assert.match(response.text, /Which municipality are you starting from/i);
    assert.equal(response.structuredCards.length, 0);
  });

  test('a message with only an origin asks for the destination', () => {
    const response = ask('How do I travel from Culasi?');
    assert.equal(response.intent, 'route_inquiry');
    assert.match(response.text, /Which municipality are you going to/i);
    assert.equal(response.structuredCards.length, 0);
  });

  test('adjacent municipalities with no record are reported honestly', () => {
    const response = ask('How do I travel from Culasi to Anini-y?');
    assert.equal(response.intent, 'route_inquiry');
    assert.equal(response.verificationStatus, 'Information unavailable');
    assert.match(response.text, /No corridor record/i);
    assert.match(response.text, /does not prove travel is impossible/i);
    assert.equal(response.structuredCards.length, 0);
  });

  test('two-leg journeys are presented as documented transfers, not routes', () => {
    const response = ask('How do I travel from San Jose to San Remigio?');
    assert.equal(response.intent, 'route_inquiry');
    assert.ok(response.structuredCards.length >= 2);
    assert.match(response.text, /two-leg journey/i);
    assert.ok(
      response.structuredCards.some((card) => Boolean(card.transferVia)),
      'transfer legs should carry a transfer marker'
    );
    assert.equal(response.meta.direct, 0);
  });

  test('Malalison Island uses the curated last-mile answer', () => {
    const response = ask('Paano pumunta sa Malalison Island?', 'fil');
    assert.equal(response.intent, 'destination_inquiry');
    assert.equal(response.matchedFaqId, 'FAQ-09-MALALISON');
    assert.equal(response.answerKind, 'curated_faq');
    assert.match(response.text, /Culasi/);
    assert.match(response.text, /Malalison/);
  });

  test('a destination question with an origin includes gateway route cards', () => {
    const response = ask(
      'How can I travel to Malalison Island from San Jose?'
    );
    assert.equal(response.intent, 'destination_inquiry');
    assert.ok(response.structuredCards.length > 0);
    assert.equal(response.structuredCards[0].destination, 'Culasi');
  });
});

describe('Phase 4 — fare, schedule and travel-time honesty', () => {
  test('unverified fares are never converted into a peso figure', () => {
    const response = ask('How much is the fare from San Jose to Sibalom?');
    assert.equal(response.intent, 'fare_inquiry');
    assert.equal(response.verificationStatus, 'Pending verification');
    assert.match(response.text, /no amount has been verified/i);
    assertNoFabricatedFare(response.text);
    for (const card of response.structuredCards) {
      assert.notEqual(card.fareStatus, 'verified');
      assert.doesNotMatch(card.fareText, /(?:PHP|₱)\s?\d/i);
    }
  });

  test('Kinaray-a fare questions keep the unverified wording', () => {
    const response = ask(
      'Tagpira ang plete halin sa San Jose paagto sa Sibalom?',
      'kar'
    );
    assert.equal(response.intent, 'fare_inquiry');
    assert.match(response.text, /wara pa ma-verify/i);
  });

  test('a corridor without a fare record is not estimated', () => {
    const response = ask('How much is the fare from Culasi to Anini-y?');
    assert.equal(response.intent, 'fare_inquiry');
    assert.match(response.text, /No documented corridor/i);
    assertNoFabricatedFare(response.text);
  });

  test('a fare question without endpoints reports the dataset aggregate', () => {
    const response = ask('How much is the fare?');
    assert.equal(response.intent, 'fare_inquiry');
    assert.match(response.text, /fare record/i);
    assert.doesNotMatch(response.text, /(?:PHP|₱)\s?\d/i);
  });

  test('global schedule answers expose the pending verification status', () => {
    const response = ask('What are the available transportation schedules?');
    assert.equal(response.intent, 'schedule_inquiry');
    assert.equal(response.verificationStatus, 'Pending verification');
    assert.match(response.text, /schedule record/i);
  });

  test('a specific schedule question labels the departure details pending', () => {
    const response = ask('What time is the first trip from San Jose to Culasi?');
    assert.equal(response.intent, 'schedule_inquiry');
    assert.match(response.text, /schedule record exists/i);
    assert.match(response.text, /not verified/i);
    for (const card of response.structuredCards) {
      assert.notEqual(card.scheduleStatus, 'verified');
    }
  });

  test('a corridor without a schedule record is not invented', () => {
    const response = ask('What is the schedule from Culasi to Anini-y?');
    assert.match(response.text, /No documented corridor/i);
  });

  test('travel time is reported as missing rather than estimated', () => {
    const response = ask('How long does it take from San Jose to Culasi?');
    assert.equal(response.intent, 'travel_time_inquiry');
    assert.match(response.text, /No travel time or distance is recorded/i);
    assert.match(response.text, /cannot estimate/i);
    for (const card of response.structuredCards) {
      assert.equal(card.travelTimeText, 'Not recorded');
    }
  });
});

describe('Phase 4 — transport types, terminals and boarding points', () => {
  test('an unavailable type is answered as unavailable', () => {
    const response = ask('Are metered taxis available in Antique?');
    assert.equal(response.intent, 'transportation_availability');
    assert.equal(response.verificationStatus, 'Information unavailable');
    assert.match(response.text, /information unavailable/i);
    assert.equal(response.answerKind, 'database');
  });

  test('requesting a ferry on a land corridor does not substitute a bus', () => {
    const response = ask('Is there a ferry from San Jose to Culasi?');
    assert.equal(response.intent, 'transportation_availability');
    assert.match(response.text, /No Ferries/i);
    assert.match(response.text, /Public Buses|Passenger Vans/);
    assert.equal(response.structuredCards.length, 0);
  });

  test('a type with no municipality question returns the recorded overview', () => {
    const response = ask('What is a jeepney?');
    assert.equal(response.intent, 'transportation_availability');
    assert.match(response.text, /Jeepneys/);
    assert.match(response.text, /Recorded production routes/i);
  });

  test('terminals are filtered by the requested vehicle type', () => {
    const response = ask('Where can I find the bus terminal?');
    assert.equal(response.intent, 'terminal_location');
    assert.match(response.text, /Public Buses/);
    assert.ok(response.terminals.length > 0);
    assert.ok(
      response.terminals.every(
        (terminal) => terminal.transportation_type_id === 'TYPE-BUS'
      )
    );
  });

  test('a municipality without a terminal record says so', () => {
    const response = ask('Where is the terminal in Libertad?');
    assert.equal(response.intent, 'terminal_location');
    assert.match(response.text, /No terminal record/i);
    assert.match(response.text, /Libertad/);
  });

  test('a destination-only boarding question asks for the origin', () => {
    const response = ask('Where do I board the bus to Culasi?');
    assert.equal(response.intent, 'pickup_location_inquiry');
    assert.match(response.text, /starting from/i);
    assert.equal(response.structuredCards.length, 0);
  });

  test('a boarding question with both endpoints lists recorded points', () => {
    const response = ask('Where do I board from San Jose to Culasi?');
    assert.equal(response.intent, 'pickup_location_inquiry');
    assert.match(response.text, /Recorded boarding point/i);
    assert.ok(response.structuredCards.length > 0);
  });

  test('a boarding question with only the origin lists its points', () => {
    const response = ask('Where do I board in San Jose?');
    assert.equal(response.intent, 'pickup_location_inquiry');
    assert.match(response.text, /boarding points in San Jose de Buenavista/i);
  });
});

describe('Phase 4 — alternatives, greeting, help and fallback', () => {
  test('alternatives list only documented journeys', () => {
    const response = ask('Is there an alternative route from San Jose to Caluya?');
    assert.equal(response.intent, 'alternative_route_inquiry');
    assert.match(response.text, /alternative documented option/i);
    assert.ok(response.structuredCards.length >= 2);
  });

  test('a single journey produces an honest "no alternative" reply', () => {
    const response = ask('Any other route from San Jose to Tibiao?');
    assert.equal(response.intent, 'alternative_route_inquiry');
    assert.match(response.text, /no alternative route is recorded/i);
  });

  test('greetings and thanks are answered without database claims', () => {
    const greeting = ask('Hello!');
    assert.equal(greeting.intent, 'greetings');
    assert.equal(greeting.answerKind, 'guidance');
    assert.match(greeting.text, /Hello/i);

    const thanks = ask('Salamat!', 'fil');
    assert.equal(thanks.intent, 'greetings');
    assert.match(thanks.text, /Walang anuman/i);
  });

  test('help lists the supported categories', () => {
    const response = ask('What can you do?');
    assert.equal(response.intent, 'help_request');
    assert.match(response.text, /routes between two municipalities/i);
    assert.ok(response.followUps.length >= 2);
  });

  test('unknown questions never invent an answer', () => {
    const response = ask('Where can I rent a helicopter or hot air balloon?');
    assert.equal(response.intent, 'fallback');
    assert.equal(response.answerKind, 'fallback');
    assert.equal(response.verificationStatus, 'Information unavailable');
    assert.match(response.text, /will not guess an answer/i);
    assert.match(response.text, /These are the questions I can answer/i);
    assert.match(response.text, /How do I travel from San Jose to Culasi/i);
    assert.equal(response.structuredCards.length, 0);
  });

  test('unknown Kinaray-a questions are answered in Kinaray-a', () => {
    const response = ask('Diin pwede mag-arkila kang helicopter?', 'kar');
    assert.equal(response.intent, 'fallback');
    assert.match(response.text, /Wara ko makilala/i);
    assert.match(response.text, /hula/i);
  });

  test('out-of-province questions are rejected by the scope guard', () => {
    const response = ask('How do I travel from Iloilo City to Boracay?');
    assert.equal(response.answerKind, 'scope');
    assert.match(response.text, /18 municipalities of Antique Province/);
    assert.equal(response.structuredCards.length, 0);
  });

  test('empty input is handled without throwing', () => {
    const response = ask('   ');
    assert.equal(response.intent, 'fallback');
    assert.match(response.text, /did not receive any text/i);
    assert.equal(response.structuredCards.length, 0);
  });
});

describe('Phase 4 — priority rules, mixed language and suggestions', () => {
  test('explicit fare, schedule, pickup, travel-time and alternative intents win', () => {
    assert.equal(
      detectIntent(normalizeText('How much is the fare from San Jose to Culasi?')),
      'fare_inquiry'
    );
    assert.equal(
      detectIntent(normalizeText('What time does the bus leave San Jose?')),
      'schedule_inquiry'
    );
    assert.equal(
      detectIntent(normalizeText('Where do I board the bus to Culasi?')),
      'pickup_location_inquiry'
    );
    assert.equal(
      detectIntent(normalizeText('How long is the trip from San Jose to Culasi?')),
      'travel_time_inquiry'
    );
    assert.equal(
      detectIntent(normalizeText('Is there another route to Caluya?')),
      'alternative_route_inquiry'
    );
  });

  test('a greeting inside a real question does not hijack the intent', () => {
    const response = ask(
      'Hello, how much is the fare from San Jose to Culasi?'
    );
    assert.equal(response.intent, 'fare_inquiry');
  });

  test('mixed-language questions keep the request but answer in the selection', () => {
    const response = ask(
      'Magkano ang pamasahe from San Jose to Culasi?',
      'fil'
    );
    assert.equal(response.intent, 'fare_inquiry');
    assert.equal(response.language, 'fil');
    assert.match(response.text, /pamasahe|presyo/i);
  });

  test('every suggested question in every language is recognised', () => {
    for (const suggestion of SUGGESTED_QUESTIONS) {
      for (const language of LANGUAGES) {
        const response = ask(suggestion[language], language);
        assert.notEqual(
          response.intent,
          'fallback',
          `suggestion ${suggestion.id} (${language}) fell back: ${suggestion[language]}`
        );
        assert.ok(response.text.trim().length > 0);
        assert.equal(response.language, language);
      }
    }
  });

  test('follow-ups are localized prompts that can be sent back', () => {
    for (const language of LANGUAGES) {
      const response = ask('How do I travel from San Jose to Culasi?', language);
      assert.ok(response.followUps.length > 0);
      for (const followUp of response.followUps) {
        assert.ok(followUp.label.trim().length > 0);
        assert.ok(followUp.prompt.trim().length > 0);
      }
      const farePrompt = response.followUps[0];
      const fareResponse = ask(farePrompt.prompt, language);
      assert.equal(fareResponse.language, language);
      assert.equal(fareResponse.intent, 'fare_inquiry');
    }
  });
});
