import { processChatbotQuery } from '../services/chatbotEngine';
import {
  dataSources,
  findRoutesBetween,
  getEnrichedRoutes,
  getMunicipalityDetails,
  getVerifiedDatabaseCounts,
  municipalities,
  transportationTypes,
} from '../services/databaseService';
import { performGlobalSearch } from '../services/searchService';

export interface TestCaseResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAllVerificationTests(): TestCaseResult[] {
  const cases: Array<{ id: string; name: string; fn: () => string }> = [
    {
      id: 'T01',
      name: 'Geographic Scope: Exactly 18 Antique Municipalities',
      fn: () => {
        const expected = [
          'Anini-y',
          'Barbaza',
          'Belison',
          'Bugasong',
          'Caluya',
          'Culasi',
          'Hamtic',
          'Laua-an',
          'Libertad',
          'Pandan',
          'Patnongon',
          'San Jose de Buenavista',
          'San Remigio',
          'Sebaste',
          'Sibalom',
          'Tibiao',
          'Tobias Fornier',
          'Valderrama',
        ];
        assert(
          municipalities.length === 18,
          `Expected 18 municipalities, found ${municipalities.length}`
        );
        for (const name of expected) {
          assert(
            municipalities.some(
              (m) => m.municipality_name === name && m.province === 'Antique'
            ),
            `Missing Antique municipality: ${name}`
          );
        }
        return 'All 18 Antique Province municipalities verified.';
      },
    },
    {
      id: 'T02',
      name: 'Relational Integrity & Demo Record Separation',
      fn: () => {
        const defaultRoutes = getEnrichedRoutes({ includeSampleDemo: false });
        const withDemo = getEnrichedRoutes({ includeSampleDemo: true });
        assert(
          defaultRoutes.every((r) => !r.route.is_sample_demo),
          'Sample demo route leaked into default verified query'
        );
        assert(
          withDemo.length > defaultRoutes.length,
          'Sample demo record should exist when explicitly requested'
        );
        assert(dataSources.length >= 4, 'Data sources missing');
        return `Default query returned ${defaultRoutes.length} routes; demo separation confirmed.`;
      },
    },
    {
      id: 'T03',
      name: 'Database Route Query: San Jose to Culasi',
      fn: () => {
        const matches = findRoutesBetween('MUN-12', 'MUN-06');
        assert(matches.length >= 1, 'Expected at least 1 corridor between San Jose and Culasi');
        return `Found ${matches.length} documented corridor options between San Jose de Buenavista and Culasi.`;
      },
    },
    {
      id: 'T04',
      name: 'Municipality Detail Aggregation: All 18 Resolve Cleanly',
      fn: () => {
        for (const m of municipalities) {
          const det = getMunicipalityDetails(m.municipality_id);
          assert(det !== null, `Details null for ${m.municipality_name}`);
          assert(det!.availableTypes.length >= 1, `No modes for ${m.municipality_name}`);
        }
        const counts = getVerifiedDatabaseCounts();
        assert(counts.municipalitiesCount === 18, 'Count mismatch');
        return 'All 18 municipality detail profiles resolved with valid relations.';
      },
    },
    {
      id: 'T05',
      name: 'Chatbot English: San Jose to Culasi Route Inquiry',
      fn: () => {
        const res = processChatbotQuery(
          'How can I travel from San Jose to Culasi?',
          'en'
        );
        assert(res.intent === 'route_inquiry', `Expected route_inquiry, got ${res.intent}`);
        assert(res.structuredCards.length >= 1, 'Expected structured route card');
        assert(
          res.structuredCards[0].origin === 'San Jose de Buenavista',
          'Origin normalization failed'
        );
        return `Matched ${res.structuredCards.length} route card(s) with verified source metadata.`;
      },
    },
    {
      id: 'T06',
      name: 'Chatbot Filipino: Malalison Island Travel Inquiry',
      fn: () => {
        const res = processChatbotQuery(
          'Paano pumunta sa Malalison Island?',
          'fil'
        );
        assert(
          res.text.toLowerCase().includes('culasi') &&
            res.text.toLowerCase().includes('malalison'),
          'Filipino Malalison answer missing Culasi/Malalison context'
        );
        return `Matched intent=${res.intent} in Filipino.`;
      },
    },
    {
      id: 'T07',
      name: 'Chatbot Kinaray-a: Fare Inquiry Honesty Check',
      fn: () => {
        const res = processChatbotQuery(
          'Tagpira ang plete halin sa San Jose paagto sa Sibalom?',
          'kar'
        );
        assert(res.intent === 'fare_inquiry', `Expected fare_inquiry, got ${res.intent}`);
        assert(
          res.text.toLowerCase().includes('pending verification') ||
            res.text.toLowerCase().includes('wara pa ma-verify'),
          'Chatbot did not explicitly mark unverified fare'
        );
        return 'Kinaray-a fare query properly refused to invent peso tariff.';
      },
    },
    {
      id: 'T08',
      name: 'Chatbot Schedule Inquiry Honesty Check',
      fn: () => {
        const res = processChatbotQuery(
          'What are the available transportation schedules?',
          'en'
        );
        assert(res.intent === 'schedule_inquiry', `Expected schedule_inquiry, got ${res.intent}`);
        assert(
          res.verificationStatus === 'Pending verification',
          'Expected Pending verification status for unverified timetables'
        );
        return 'Schedule inquiry transparently flagged timetables as Pending verification.';
      },
    },
    {
      id: 'T09',
      name: 'Chatbot Unavailable Transport: Taxis in Antique',
      fn: () => {
        const res = processChatbotQuery(
          'Are metered taxis available in Antique?',
          'en'
        );
        assert(
          res.verificationStatus === 'Information unavailable',
          `Expected Information unavailable, got ${res.verificationStatus}`
        );
        const taxiType = transportationTypes.find(
          (t) => t.transportation_type_id === 'TYPE-TAXI'
        );
        assert(
          taxiType?.verification_status === 'Information unavailable',
          'Taxi category should be Information unavailable'
        );
        return 'Taxi availability honestly marked Information unavailable.';
      },
    },
    {
      id: 'T10',
      name: 'Chatbot Unknown-Question Fallback',
      fn: () => {
        const res = processChatbotQuery(
          'Where can I rent a helicopter or hot air balloon tomorrow?',
          'en'
        );
        assert(res.intent === 'fallback', `Expected fallback, got ${res.intent}`);
        assert(
          res.verificationStatus === 'Information unavailable',
          'Fallback should report Information unavailable'
        );
        return 'Unknown inquiry triggered deterministic fallback with zero fabrication.';
      },
    },
    {
      id: 'T11',
      name: 'Geographic Scope Guard: Out-of-Province Query',
      fn: () => {
        const res = processChatbotQuery(
          'How do I travel from Iloilo City to Boracay?',
          'en'
        );
        assert(
          res.text.includes('18 municipalities of Antique Province'),
          'Scope guard did not clarify Antique-only coverage'
        );
        return 'Scope guard properly enforced Antique-only boundary.';
      },
    },
    {
      id: 'T12',
      name: 'Multilingual Search: English, Filipino & Kinaray-a Keywords',
      fn: () => {
        const enHit = performGlobalSearch('Malalison');
        const filHit = performGlobalSearch('pamasahe');
        const karHit = performGlobalSearch('plete');
        assert(enHit.totalCount > 0, 'English search returned 0');
        assert(filHit.faqs.length > 0, 'Filipino keyword search returned 0 FAQs');
        assert(karHit.faqs.length > 0, 'Kinaray-a keyword search returned 0 FAQs');
        return `Search hits: EN=${enHit.totalCount}, FIL-FAQs=${filHit.faqs.length}, KAR-FAQs=${karHit.faqs.length}.`;
      },
    },
  ];

  return cases.map((c) => {
    try {
      const details = c.fn();
      return { id: c.id, name: c.name, passed: true, details };
    } catch (err) {
      return {
        id: c.id,
        name: c.name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
      };
    }
  });
}
