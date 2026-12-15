/**
 * Predefined vocabulary: municipality names and aliases, transportation-type
 * synonyms, destination/attraction names, out-of-scope places and language
 * markers.
 *
 * Nothing here is generated at runtime. Every entry is an explicit rule that a
 * maintainer can read, review and extend.
 */
import type { LanguageCode, Municipality } from '../../types/database';
import { municipalities, transportationTypes } from '../databaseService';

export interface MunicipalityEntry {
  municipality: Municipality;
  phrases: string[];
}

/**
 * Additional colloquial spellings that are not in `municipalities.json`.
 * The dataset aliases are always included, so this list only adds variants.
 */
const EXTRA_MUNICIPALITY_PHRASES: Record<string, string[]> = {
  'MUN-01': ['anini y', 'aniniy', 'sira an'],
  'MUN-02': ['barbaza', 'barbasa'],
  'MUN-03': ['belison', 'belison antique'],
  'MUN-04': ['bugasong', 'bugason'],
  'MUN-05': ['caluya', 'caluya island'],
  'MUN-06': ['culasi', 'culasi antique'],
  'MUN-07': ['hamtic', 'hamtik'],
  'MUN-08': ['laua an', 'lauaan', 'lawa an', 'lawa-an'],
  'MUN-09': ['libertad'],
  'MUN-10': ['pandan'],
  'MUN-11': ['patnongon'],
  'MUN-12': [
    'san jose de buenavista',
    'san jose',
    'sanjose',
    'sjb',
    'capital',
    'san hose',
    'san jose de buena vista',
    'san jose buenavista',
  ],
  'MUN-13': ['san remigio', 'san remegio', 'san remigio upland'],
  'MUN-14': ['sebaste', 'sebaste antique'],
  'MUN-15': ['sibalom', 'sibalo', 'sibalon'],
  'MUN-16': ['tibiao', 'tibiao antique'],
  'MUN-17': ['tobias fornier', 'tobias'],
  'MUN-18': ['valderrama', 'valderama'],
};

export const MUNICIPALITY_ENTRIES: MunicipalityEntry[] = municipalities.map(
  (municipality) => {
    const extra = EXTRA_MUNICIPALITY_PHRASES[municipality.municipality_id] ?? [];
    const phrases = [
      municipality.municipality_name,
      ...municipality.aliases,
      ...extra,
    ]
      .map((phrase) => phrase.trim().toLowerCase())
      .filter((phrase, index, all) => phrase.length > 0 && all.indexOf(phrase) === index);
    return { municipality, phrases };
  }
);

/** Synonyms for each transportation type. Generic words such as "sakayan" are excluded on purpose. */
export const TYPE_SYNONYMS: Record<string, string[]> = {
  'TYPE-JEEPNEY': [
    'jeepney',
    'jeepneys',
    'jeep',
    'jeepny',
    'jeepnies',
    'dyip',
    'dyipni',
    'puj',
  ],
  'TYPE-BUS': [
    'bus',
    'buses',
    'buss',
    'ceres',
    'coach',
    'aircon bus',
    'ordinary bus',
    'public bus',
    'provincial bus',
  ],
  'TYPE-TRICYCLE': [
    'tricycle',
    'tricycles',
    'trike',
    'traycicle',
    'traysikol',
    'traysikel',
    'potpot',
    'pedicab',
    'tricycle ride',
  ],
  'TYPE-VAN': [
    'van',
    'vans',
    'passenger van',
    'commuter van',
    'uv express',
    'v hire',
    'vhire',
    'shuttle',
    'fx',
  ],
  'TYPE-TAXI': ['taxi', 'taxis', 'cab', 'metered taxi', 'meter taxi'],
  'TYPE-FERRY': [
    'ferry',
    'ferries',
    'boat',
    'boats',
    'banca',
    'motorbanca',
    'motor banca',
    'pumpboat',
    'pump boat',
    'roro',
    'barko',
    'sea craft',
    'water transport',
    'outrigger',
  ],
};

/**
 * Words that name a vehicle generically. `transportationTypes.json` carries
 * "sakayan" as an alias of ferries, but in Filipino and Kinaray-a it simply
 * means "ride/vehicle". Treating it as ferry evidence would make every generic
 * "may sasakyan ba..." question claim a boat exists, so it is excluded here.
 */
const GENERIC_TYPE_TERMS = new Set([
  'sakayan',
  'sasakyan',
  'sakyan',
  'sasakyang',
  'transport',
  'transportation',
  'transportasyon',
]);

/** Every term that names a transportation type, including dataset aliases. */
export const TYPE_TERMS: Array<{ typeId: string; term: string }> =
  transportationTypes.flatMap((type) => {
    const terms = [
      type.type_name.toLowerCase(),
      ...type.aliases,
      ...(TYPE_SYNONYMS[type.transportation_type_id] ?? []),
    ];
    return terms
      .map((term) => term.trim().toLowerCase())
      .filter((term) => term.length > 0 && !GENERIC_TYPE_TERMS.has(term))
      .map((term) => ({ typeId: type.transportation_type_id, term }));
  });

export type PlaceKind = 'island' | 'nature' | 'heritage' | 'port';

export interface PlaceEntry {
  id: string;
  name: string;
  phrases: string[];
  municipalityId: string;
  faqId: string | null;
  kind: PlaceKind;
}

/**
 * Named destinations that are not municipalities. Each one is tied to the
 * municipality that actually has to be reached first, and to the curated FAQ
 * record that describes the last mile.
 */
export const PLACES: PlaceEntry[] = [
  {
    id: 'mararison',
    name: 'Mararison (Malalison) Island',
    phrases: [
      'mararison',
      'malalison',
      'mararison island',
      'malalison island',
      'isla mararison',
      'isla malalison',
      'malalison isla',
    ],
    municipalityId: 'MUN-06',
    faqId: 'FAQ-09-MALALISON',
    kind: 'island',
  },
  {
    id: 'sira-an',
    name: 'Sira-an Hot Spring',
    phrases: ['sira an', 'siraan', 'sira an hot spring'],
    municipalityId: 'MUN-01',
    faqId: 'FAQ-14-ANINIY',
    kind: 'nature',
  },
  {
    id: 'nogas',
    name: 'Nogas Island',
    phrases: ['nogas', 'nogas island'],
    municipalityId: 'MUN-01',
    faqId: 'FAQ-14-ANINIY',
    kind: 'island',
  },
  {
    id: 'malumpati',
    name: 'Malumpati Cold Spring',
    phrases: ['malumpati', 'malumpati cold spring', 'bugang', 'bugang river'],
    municipalityId: 'MUN-10',
    faqId: 'FAQ-07-PANDAN',
    kind: 'nature',
  },
  {
    id: 'bugtong-bato',
    name: 'Bugtong Bato Falls',
    phrases: ['bugtong bato', 'bugtong bato falls'],
    municipalityId: 'MUN-16',
    faqId: 'FAQ-04-TIBIAO',
    kind: 'nature',
  },
  {
    id: 'kawa',
    name: 'Tibiao Kawa Hot Bath',
    phrases: ['kawa', 'kawa hot bath', 'kawa hot spring', 'tibiao kawa'],
    municipalityId: 'MUN-16',
    faqId: 'FAQ-04-TIBIAO',
    kind: 'nature',
  },
  {
    id: 'seco',
    name: 'Seco Island',
    phrases: ['seco', 'seco island'],
    municipalityId: 'MUN-16',
    faqId: 'FAQ-04-TIBIAO',
    kind: 'island',
  },
  {
    id: 'aningalan',
    name: 'Aningalan',
    phrases: ['aningalan', 'aningalan highlands'],
    municipalityId: 'MUN-13',
    faqId: 'FAQ-13-SAN-REMIGIO',
    kind: 'nature',
  },
  {
    id: 'lipata',
    name: 'Lipata Port',
    phrases: ['lipata', 'lipata port'],
    municipalityId: 'MUN-06',
    faqId: 'FAQ-12-CALUYA',
    kind: 'port',
  },
];

/** Places outside the 18-municipality scope of this guide. */
export const OUT_OF_SCOPE_PLACES: string[] = [
  'iloilo',
  'iloilo city',
  'boracay',
  'boracay island',
  'caticlan',
  'kalibo',
  'roxas',
  'roxas city',
  'manila',
  'cebu',
  'cebu city',
  'bacolod',
  'guimaras',
  'capiz',
  'aklan',
  'antique city',
  'panay island',
];

/** Words that carry no topical meaning; used for greeting detection. */
export const FILLER_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'am',
  'be',
  'do',
  'does',
  'did',
  'can',
  'could',
  'would',
  'should',
  'i',
  'we',
  'you',
  'my',
  'me',
  'it',
  'to',
  'from',
  'in',
  'on',
  'at',
  'of',
  'for',
  'and',
  'or',
  'please',
  'pls',
  'po',
  'ba',
  'ng',
  'mga',
  'ang',
  'sa',
  'ako',
  'ko',
  'mo',
  'ka',
  'kag',
  'nga',
  'gid',
  'man',
  'bala',
  'dya',
  'amo',
  'sang',
  'kang',
  'agud',
  'ukon',
  'para',
  'lang',
  'ngayon',
  'now',
  'today',
  'tomorrow',
]);

/** Distinctive function words per language, used only for language detection. */
export const LANGUAGE_MARKERS: Record<LanguageCode, string[]> = {
  en: [
    'the',
    'is',
    'are',
    'what',
    'how',
    'where',
    'when',
    'much',
    'does',
    'can',
    'travel',
    'fare',
    'schedule',
    'terminal',
    'bus',
    'jeepney',
    'please',
    'there',
    'any',
    'from',
    'to',
  ],
  fil: [
    'ang',
    'ng',
    'mga',
    'magkano',
    'paano',
    'saan',
    'kailan',
    'mula',
    'papunta',
    'papuntang',
    'pamasahe',
    'sasakyan',
    'mayroon',
    'pwede',
    'hindi',
    'gaano',
    'katagal',
    'meron',
    'tungkol',
    'kumuha',
    'sakay',
  ],
  kar: [
    'halin',
    'paagto',
    'diin',
    'pira',
    'tagpira',
    'plete',
    'wara',
    'mayad',
    'sarakyan',
    'pamangkot',
    'kaagto',
    'makaagto',
    'gab i',
    'oras',
    'kang',
    'amo',
    'dya',
    'bala',
    'gid',
    'magsakay',
    'magsaylo',
  ],
};

/** Marker weights: Kinaray-a markers are the most distinctive. */
export const LANGUAGE_MARKER_WEIGHTS: Record<LanguageCode, number> = {
  en: 1,
  fil: 1.4,
  kar: 2,
};
