import {
  faqs,
  getEnrichedRoutes,
  municipalities,
  terminals,
  transportationTypes,
} from './databaseService';
import { normalizeText } from './chatbotEngine';
import type {
  EnrichedRouteView,
  FAQRecord,
  Municipality,
  TerminalRecord,
  TransportationType,
} from '../types/database';

export interface GlobalSearchResults {
  municipalities: Municipality[];
  transportationTypes: TransportationType[];
  routes: EnrichedRouteView[];
  terminals: TerminalRecord[];
  faqs: FAQRecord[];
  totalCount: number;
}

export function performGlobalSearch(query: string): GlobalSearchResults {
  const q = normalizeText(query);
  if (!q) {
    return {
      municipalities: [],
      transportationTypes: [],
      routes: [],
      terminals: [],
      faqs: [],
      totalCount: 0,
    };
  }

  const matchedMunicipalities = municipalities.filter((m) => {
    const haystack = normalizeText(
      `${m.municipality_name} ${m.aliases.join(' ')} ${m.description} ${m.district_zone} ${m.nearby_destinations.join(' ')}`
    );
    return haystack.includes(q);
  });

  const matchedTypes = transportationTypes.filter((t) => {
    const haystack = normalizeText(
      `${t.type_name} ${t.aliases.join(' ')} ${t.description} ${t.availability_note}`
    );
    return haystack.includes(q);
  });

  const matchedRoutes = getEnrichedRoutes({ includeSampleDemo: false }).filter(
    (r) => {
      const haystack = normalizeText(
        `${r.origin.municipality_name} ${r.destination.municipality_name} ${r.transportType.type_name} ${r.route.route_description} ${r.route.boarding_location} ${r.route.dropoff_location}`
      );
      return haystack.includes(q);
    }
  );

  const matchedTerminals = terminals.filter((t) => {
    if (t.is_sample_demo) return false;
    const haystack = normalizeText(
      `${t.terminal_name} ${t.address_or_location} ${t.contact_information}`
    );
    return haystack.includes(q);
  });

  const matchedFaqs = faqs.filter((f) => {
    const haystack = normalizeText(
      `${f.question_en} ${f.question_fil} ${f.question_kar} ${f.answer_en} ${f.answer_fil} ${f.answer_kar} ${f.keywords_en.join(' ')} ${f.keywords_fil.join(' ')} ${f.keywords_kar.join(' ')}`
    );
    return haystack.includes(q);
  });

  return {
    municipalities: matchedMunicipalities,
    transportationTypes: matchedTypes,
    routes: matchedRoutes,
    terminals: matchedTerminals,
    faqs: matchedFaqs,
    totalCount:
      matchedMunicipalities.length +
      matchedTypes.length +
      matchedRoutes.length +
      matchedTerminals.length +
      matchedFaqs.length,
  };
}
