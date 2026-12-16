/**
 * Multilingual response dataset.
 *
 * Every sentence the chatbot can produce lives here, in English, Filipino and
 * Kinaray-a. Responses are written for each language rather than translated
 * word-for-word; the Kinaray-a column is a community draft and is labelled as
 * awaiting native review in the interface.
 */
import type { LanguageCode } from '../../types/database';

export type TemplateId =
  | 'welcome'
  | 'greeting_reply'
  | 'thanks_reply'
  | 'help_reply'
  | 'unknown_intro'
  | 'unknown_categories'
  | 'unknown_examples'
  | 'unknown_closing'
  | 'scope_guard'
  | 'empty_input'
  | 'route_intro'
  | 'route_intro_type'
  | 'route_transfer_intro'
  | 'no_route'
  | 'no_route_reverse'
  | 'type_not_recorded'
  | 'type_not_recorded_no_modes'
  | 'one_municipality_route'
  | 'need_origin'
  | 'need_destination'
  | 'same_municipality'
  | 'fare_verified'
  | 'fare_pending'
  | 'fare_unavailable'
  | 'fare_not_recorded'
  | 'fare_no_route'
  | 'fare_global'
  | 'fare_needs_endpoints'
  | 'schedule_verified'
  | 'schedule_pending'
  | 'schedule_unavailable'
  | 'schedule_no_route'
  | 'schedule_not_recorded'
  | 'schedule_transfer_note'
  | 'schedule_global'
  | 'schedule_needs_endpoints'
  | 'type_overview'
  | 'type_unavailable'
  | 'type_none'
  | 'type_in_municipality'
  | 'type_touching_municipality'
  | 'type_not_in_municipality'
  | 'terminal_found'
  | 'terminal_none'
  | 'terminal_overview'
  | 'terminal_overview_type'
  | 'terminal_none_type'
  | 'pickup_found'
  | 'pickup_missing'
  | 'pickup_needs_origin'
  | 'pickup_needs_origin_destination'
  | 'pickup_transfer'
  | 'pickup_from_municipality'
  | 'destination_curated'
  | 'destination_gateway'
  | 'destination_unknown'
  | 'travel_time_recorded'
  | 'travel_time_missing'
  | 'travel_time_global'
  | 'alternative_found'
  | 'alternative_none'
  | 'alternative_needs_endpoints'
  | 'municipality_overview'
  | 'unverified_fare_note'
  | 'unverified_schedule_note'
  | 'unavailable_fare'
  | 'unavailable_schedule'
  | 'no_fare_record'
  | 'no_schedule_record'
  | 'not_recorded'
  | 'transfer_total_unavailable'
  | 'transfer_marker'
  | 'route_has_transfers'
  | 'fare_transfer_note'
  | 'verification_overview'
  | 'prompt_fare'
  | 'prompt_schedule'
  | 'prompt_alternative'
  | 'prompt_route'
  | 'prompt_pickup'
  | 'prompt_terminal'
  | 'prompt_type'
  | 'prompt_example_route'
  | 'prompt_example_fare'
  | 'prompt_example_schedule'
  | 'prompt_example_destination'
  | 'source_footer'
  | 'language_mismatch';

type TemplateSet = Record<LanguageCode, string>;

export const RESPONSE_TEXT: Record<TemplateId, TemplateSet> = {
  welcome: {
    en: 'Welcome to the Antique Transportation Guide assistant. Ask me about routes, fares, schedules, terminals, boarding points, travel time, or alternative routes for the 18 municipalities of Antique. I only repeat what the dataset records, and I say clearly when something has not been collected.',
    fil: 'Maligayang pagdating sa Antique Transportation Guide assistant. Magtanong tungkol sa ruta, pamasahe, iskedyul, terminal, sakayan, tagal ng biyahe, o alternatibong ruta sa 18 munisipalidad ng Antique. Ang sasabihin ko lamang ay ang nakatala sa dataset, at malinaw kong sasabihin kung wala pa itong naitala.',
    kar: 'Mayad nga pag-abot sa Antique Transportation Guide assistant. Mamangkot parti sa ruta, plete, iskedyul, terminal, sakayan, kadugay kang byahe, ukon iban nga ruta sa 18 ka banwa kang Antique. Ang isugid ko lang amo ang nakalista sa dataset, kag isugid ko gid kon wara pa dya nakolekta.',
  },
  greeting_reply: {
    en: 'Hello! I can look up recorded routes, fares, schedules, terminals and boarding points across Antique. What would you like to check?',
    fil: 'Kumusta! Maaari kong tingnan ang nakatalang ruta, pamasahe, iskedyul, terminal, at sakayan sa buong Antique. Ano ang gusto mong malaman?',
    kar: 'Mayad nga adlaw! Pwede ko lantawon ang nakalista nga ruta, plete, iskedyul, terminal, kag sakayan sa bilog nga Antique. Ano ang gusto mo mahibaluan?',
  },
  thanks_reply: {
    en: 'You are welcome. Travel safely, and confirm fares and departure times at the terminal before boarding.',
    fil: 'Walang anuman. Mag-ingat sa biyahe, at kumpirmahin ang pamasahe at oras ng alis sa terminal bago sumakay.',
    kar: 'Wara sang problema. Maghalong sa byahe, kag pamangkuton ang plete kag oras kang paghalin sa terminal antis magsakay.',
  },
  help_reply: {
    en: 'You can ask me about: routes between two municipalities; fares; schedules; vehicle types such as buses, jeepneys, tricycles, vans or boats; terminals; boarding points; travel time; alternative routes; and municipality or destination information. Example: "How do I travel from San Jose to Tibiao?"',
    fil: 'Maaari kang magtanong tungkol sa: ruta sa pagitan ng dalawang bayan; pamasahe; iskedyul; uri ng sasakyan tulad ng bus, jeepney, traysikel, van o bangka; terminal; sakayan; tagal ng biyahe; alternatibong ruta; at impormasyon ng bayan o destinasyon. Halimbawa: "Paano pumunta sa Tibiao mula San Jose?"',
    kar: 'Pwede kaw mamangkot parti sa: ruta sa tunga kang duha ka banwa; plete; iskedyul; klase kang sarakyan parehas kang bus, jeepney, traysikol, van ukon sakayan; terminal; sakayan; kadugay kang byahe; iban nga ruta; kag impormasyon kang banwa ukon pasyalan. Halimbawa: "Paano ako makaagto sa Tibiao halin sa San Jose?"',
  },
  unknown_intro: {
    en: 'I could not match that question to a rule I know, so I will not guess an answer.',
    fil: 'Hindi ko natukoy ang tanong na iyon sa mga alituntuning alam ko, kaya hindi ako magbibigay ng hula.',
    kar: 'Wara ko makilala ang amo dya nga pamangkot sa mga pamaagi nga nabal-an ko, gani indi ako maghatag kang hula.',
  },
  unknown_categories: {
    en: 'These are the questions I can answer:',
    fil: 'Ito ang mga tanong na kaya kong sagutin:',
    kar: 'Amo dya ang mga pamangkot nga maistorya ko:',
  },
  unknown_examples: {
    en: 'You can try asking:',
    fil: 'Maaari mong subukan itanong:',
    kar: 'Pwede mo tilawan ipamangkot:',
  },
  unknown_closing: {
    en: 'If the information is missing from the dataset, I will say so instead of inventing a route, fare or departure time.',
    fil: 'Kung wala ang impormasyon sa dataset, sasabihin ko ito sa halip na gumawa ng ruta, pamasahe, o oras ng alis.',
    kar: 'Kon wara ang impormasyon sa dataset, isugid ko dya sa baylo nga maghimo kang ruta, plete, ukon oras kang paghalin.',
  },
  scope_guard: {
    en: 'This guide covers the 18 municipalities of Antique Province only. Trips to Iloilo, Boracay, Caticlan, Kalibo, Roxas, Manila or other provinces are outside the dataset, so I cannot answer them.',
    fil: 'Ang gabay na ito ay para lamang sa 18 munisipalidad ng Lalawigan ng Antique. Ang mga biyahe papuntang Iloilo, Boracay, Caticlan, Kalibo, Roxas, Maynila o ibang lalawigan ay wala sa dataset, kaya hindi ko ito masasagot.',
    kar: 'Ang amo dya nga giya para lamang sa 18 ka banwa kang Probinsya kang Antique. Ang byahe paagto sa Iloilo, Boracay, Caticlan, Kalibo, Roxas, Manila ukon iban nga probinsya wara sa dataset, gani indi ko dya maistorya.',
  },
  empty_input: {
    en: 'I did not receive any text. Type a question such as "How do I travel from San Jose to Culasi?"',
    fil: 'Wala akong natanggap na teksto. Magtanong tulad ng "Paano pumunta sa Culasi mula San Jose?"',
    kar: 'Wara ako nakabaton kang teksto. Mamangkot parehas kang "Paano ako makaagto sa Culasi halin sa San Jose?"',
  },
  route_intro: {
    en: 'I found {count} recorded direct option(s) from {origin} to {destination}. Details below are copied from the dataset; anything missing is labelled.',
    fil: 'May {count} nakatalang direktang opsyon mula {origin} patungong {destination}. Ang mga detalye sa ibaba ay mula sa dataset; may label ang kulang na impormasyon.',
    kar: 'May {count} nakalista nga direkta nga opsyon halin sa {origin} paagto sa {destination}. Ang mga detalye sa idalom halin sa dataset; may label ang kulang nga impormasyon.',
  },
  route_intro_type: {
    en: 'I found {count} recorded {type} option(s) from {origin} to {destination}.',
    fil: 'May {count} nakatalang opsyon sa {type} mula {origin} patungong {destination}.',
    kar: 'May {count} nakalista nga opsyon sa {type} halin sa {origin} paagto sa {destination}.',
  },
  route_transfer_intro: {
    en: 'No direct corridor is recorded from {origin} to {destination}, but {count} two-leg journey(s) are documented. Each leg is a real route record; confirm the transfer locally.',
    fil: 'Walang direktang rutang nakatala mula {origin} patungong {destination}, ngunit may {count} dokumentadong biyaheng may dalawang bahagi. Bawat bahagi ay tunay na rekord ng ruta; kumpirmahin ang paglipat sa lugar.',
    kar: 'Wara direkta nga ruta nga nakalista halin sa {origin} paagto sa {destination}, pero may {count} dokumentado nga byahe nga duha ka bahin. Ang tagsa ka bahin tunay nga rekord; pamangkuton ang pagsaylo sa lugar.',
  },
  no_route: {
    en: 'No corridor record connects {origin} and {destination} in the dataset. That does not prove travel is impossible; it means nobody has collected that corridor yet. The closest documented hubs are San Jose de Buenavista and Culasi.',
    fil: 'Walang rekord ng ruta na nag-uugnay sa {origin} at {destination} sa dataset. Hindi ito nangangahulugang imposible ang biyahe; wala pa lamang nakolekta ng rutang iyon. Ang pinakamalapit na dokumentadong hub ay San Jose de Buenavista at Culasi.',
    kar: 'Wara rekord kang ruta nga nagaugyon sa {origin} kag {destination} sa dataset. Indi dya buot silingon nga indi pwede magbyahe; wara pa lang nakolekta ang amo dya nga ruta. Ang pinakamalapit nga dokumentado nga hub amo ang San Jose de Buenavista kag Culasi.',
  },
  no_route_reverse: {
    en: 'A route is recorded in the opposite direction, but it is not recorded as bidirectional, so I will not present it as a return trip.',
    fil: 'May rutang nakatala sa kabilang direksyon, ngunit hindi ito nakatala bilang bidirectional, kaya hindi ko ito ipapakita bilang pabalik na biyahe.',
    kar: 'May ruta nga nakalista sa pihak nga direksyon, pero wara dya nakalista bilang bidirectional, gani indi ko dya ipakita bilang pabalik nga byahe.',
  },
  type_not_recorded: {
    en: 'No {type} record connects {origin} and {destination}. The recorded mode(s) on this corridor are: {modes}. I will not substitute a different vehicle.',
    fil: 'Walang rekord ng {type} na nag-uugnay sa {origin} at {destination}. Ang nakatalang sasakyan sa rutang ito ay: {modes}. Hindi ako magpapalit ng ibang sasakyan.',
    kar: 'Wara rekord kang {type} nga nagaugyon sa {origin} kag {destination}. Ang nakalista nga sarakyan sa amo dya nga ruta amo ang: {modes}. Indi ako magbaylo kang iban nga sarakyan.',
  },
  type_not_recorded_no_modes: {
    en: 'No {type} record connects {origin} and {destination}, and no other mode is recorded for this pair either.',
    fil: 'Walang rekord ng {type} na nag-uugnay sa {origin} at {destination}, at wala ring ibang sasakyan ang nakatala para sa pares na ito.',
    kar: 'Wara rekord kang {type} nga nagaugyon sa {origin} kag {destination}, kag wara man iban nga sarakyan nga nakalista para sa amo dya nga pares.',
  },
  one_municipality_route: {
    en: 'You mentioned {municipality}. To check a route I need both endpoints: where are you travelling from, and where are you going?',
    fil: 'Binanggit mo ang {municipality}. Para masuri ang ruta, kailangan ko ang dalawang dulo: saan ka galing at saan ka pupunta?',
    kar: 'Ginsambit mo ang {municipality}. Agud matan-aw ang ruta, kinahanglan ko ang duha ka dulo: diin kaw halin kag diin kaw paagto?',
  },
  need_origin: {
    en: 'Which municipality are you starting from? I need the origin before I can check recorded corridors.',
    fil: 'Saang munisipalidad ka magsisimula? Kailangan ko ang pinanggalingan bago ko tingnan ang mga nakatalang ruta.',
    kar: 'Diin nga banwa kaw magahalalin? Kinahanglan ko ang halinan antis ko lantawon ang mga nakalista nga ruta.',
  },
  need_destination: {
    en: 'Which municipality are you going to? I need the destination before I can check recorded corridors.',
    fil: 'Saang munisipalidad ka pupunta? Kailangan ko ang patutunguhan bago ko tingnan ang mga nakatalang ruta.',
    kar: 'Diin nga banwa kaw paagto? Kinahanglan ko ang paagtonan antis ko lantawon ang mga nakalista nga ruta.',
  },
  same_municipality: {
    en: 'Those are the same municipality. Local trips inside one town are covered by the Transportation page; the Route Finder only matches travel between different municipalities.',
    fil: 'Pareho silang munisipalidad. Ang mga biyahe sa loob ng isang bayan ay nasa Transportation page; ang Route Finder ay para lamang sa biyahe sa magkaibang munisipalidad.',
    kar: 'Parehas sila nga banwa. Ang byahe sa sulod kang isa ka banwa makita sa Transportation page; ang Route Finder para lamang sa byahe sa iban nga banwa.',
  },
  fare_verified: {
    en: 'A verified fare exists for this corridor. It is shown on the route card below with its currency and passenger categories.',
    fil: 'May beripikadong pamasahe para sa rutang ito. Makikita ito sa route card sa ibaba kasama ang currency at mga kategorya ng pasahero.',
    kar: 'May beripikado nga plete para sa amo dya nga ruta. Makita dya sa route card sa idalom kaupod ang currency kag mga kategorya kang pasahero.',
  },
  fare_pending: {
    en: 'A fare record exists for {origin} to {destination}, but no amount has been verified, so I will not quote a peso figure. Confirm the approved tariff at the terminal before boarding.',
    fil: 'May rekord ng pamasahe para sa {origin} papuntang {destination}, ngunit wala pang beripikadong halaga, kaya hindi ako magsasabi ng presyo. Kumpirmahin ang aprubadong taripa sa terminal bago sumakay.',
    kar: 'May rekord kang plete para sa {origin} paagto sa {destination}, pero wara pa ma-verify nga kantidad, gani indi ako magsiling kang presyo. Pamangkuton ang aprubado nga taripa sa terminal antis magsakay.',
  },
  fare_unavailable: {
    en: 'The fare record for {origin} to {destination} explicitly reports that no tariff is available. Check with the operator or terminal.',
    fil: 'Ang rekord ng pamasahe para sa {origin} papuntang {destination} ay tahasang nagsasabing walang available na taripa. Magtanong sa operator o terminal.',
    kar: 'Ang rekord kang plete para sa {origin} paagto sa {destination} hayag nga nagasiling nga wara available nga taripa. Pamangkuton ang operator ukon terminal.',
  },
  fare_not_recorded: {
    en: 'No fare record exists for {origin} to {destination}. I will not estimate one.',
    fil: 'Walang rekord ng pamasahe para sa {origin} papuntang {destination}. Hindi ako magbibigay ng tantiya.',
    kar: 'Wara rekord kang plete para sa {origin} paagto sa {destination}. Indi ako maghatag kang tantiya.',
  },
  fare_no_route: {
    en: 'No documented corridor connects {origin} and {destination}, so there is no fare to report either.',
    fil: 'Walang dokumentadong rutang nag-uugnay sa {origin} at {destination}, kaya wala ring pamasaheng maibibigay.',
    kar: 'Wara dokumentado nga ruta nga nagaugyon sa {origin} kag {destination}, gani wara man plete nga maihatag.',
  },
  fare_global: {
    en: 'The dataset holds {total} fare record(s); {verified} has/have a verified amount. Every other record is marked pending or unavailable, so I cannot quote a price for a specific trip without checking the corridor.',
    fil: 'May {total} rekord ng pamasahe sa dataset; {verified} ang may beripikadong halaga. Ang iba ay pending o unavailable, kaya hindi ako makapagbigay ng presyo para sa isang partikular na biyahe nang hindi tinitingnan ang ruta.',
    kar: 'May {total} rekord kang plete sa dataset; {verified} ang may beripikado nga kantidad. Ang iban pending ukon unavailable, gani indi ako makahatag kang presyo para sa isa ka byahe kon indi lantawon ang ruta.',
  },
  fare_needs_endpoints: {
    en: 'To check a fare I need the origin and destination municipalities. Fares are recorded per corridor, not per town.',
    fil: 'Para masuri ang pamasahe, kailangan ko ang pinanggalingan at patutunguhang munisipalidad. Ang pamasahe ay nakatala ayon sa ruta, hindi ayon sa bayan.',
    kar: 'Agud matan-aw ang plete, kinahanglan ko ang halinan kag paagtonan nga banwa. Ang plete nakalista sa ruta, indi sa banwa.',
  },
  schedule_verified: {
    en: 'A verified schedule is recorded for this corridor. Departure details are shown on the card below.',
    fil: 'May beripikadong iskedyul para sa rutang ito. Makikita ang detalye ng pag-alis sa card sa ibaba.',
    kar: 'May beripikado nga iskedyul para sa amo dya nga ruta. Makita ang detalye kang paghalin sa card sa idalom.',
  },
  schedule_pending: {
    en: 'A schedule record exists for {origin} to {destination}, but the departure details are not verified. Confirm the dispatch time at the terminal; the recorded note is shown on the card.',
    fil: 'May rekord ng iskedyul para sa {origin} papuntang {destination}, ngunit hindi beripikado ang oras ng alis. Kumpirmahin ang dispatch time sa terminal; makikita ang nakatalang tala sa card.',
    kar: 'May rekord kang iskedyul para sa {origin} paagto sa {destination}, pero wara pa ma-verify ang oras kang paghalin. Pamangkuton ang dispatch time sa terminal; makita ang nakalista nga nota sa card.',
  },
  schedule_unavailable: {
    en: 'The schedule record for {origin} to {destination} explicitly reports that departure times are unavailable.',
    fil: 'Ang rekord ng iskedyul para sa {origin} papuntang {destination} ay tahasang nagsasabing walang available na oras ng alis.',
    kar: 'Ang rekord kang iskedyul para sa {origin} paagto sa {destination} hayag nga nagasiling nga wara available nga oras kang paghalin.',
  },
  schedule_no_route: {
    en: 'No documented corridor connects {origin} and {destination}, so no schedule can be reported.',
    fil: 'Walang dokumentadong rutang nag-uugnay sa {origin} at {destination}, kaya walang iskedyul na maibibigay.',
    kar: 'Wara dokumentado nga ruta nga nagaugyon sa {origin} kag {destination}, gani wara iskedyul nga maihatag.',
  },
  schedule_not_recorded: {
    en: 'No schedule record exists for {origin} to {destination}. The corridor is documented, but nobody has recorded departure times yet.',
    fil: 'Walang rekord ng iskedyul para sa {origin} papuntang {destination}. May rutang dokumentado, ngunit wala pang nakatalang oras ng alis.',
    kar: 'Wara rekord kang iskedyul para sa {origin} paagto sa {destination}. May dokumentado nga ruta, pero wara pa nakalista nga oras kang paghalin.',
  },
  schedule_transfer_note: {
    en: 'This trip has no direct route, so there is no single schedule. Each leg keeps its own schedule status, shown on the cards below.',
    fil: 'Walang direktang ruta ang biyaheng ito, kaya walang iisang iskedyul. Bawat bahagi ay may sariling status ng iskedyul, makikita sa mga card sa ibaba.',
    kar: 'Wara direkta nga ruta ang amo dya nga byahe, gani wara isa lang ka iskedyul. Ang tagsa ka bahin may kaugalingon nga status kang iskedyul, makita sa mga card sa idalom.',
  },
  schedule_global: {
    en: 'The dataset holds {total} schedule record(s); {verified} is/are verified. Most departure times are still pending verification, so I will only show a time when it is recorded as verified.',
    fil: 'May {total} rekord ng iskedyul sa dataset; {verified} ang beripikado. Karamihan sa oras ng alis ay pending pa, kaya ipapakita ko lamang ang oras kapag beripikado ito.',
    kar: 'May {total} rekord kang iskedyul sa dataset; {verified} ang beripikado. Kalabanan sa oras kang paghalin pending pa, gani ipakita ko lang ang oras kon beripikado dya.',
  },
  schedule_needs_endpoints: {
    en: 'To check a schedule I need the origin and destination municipalities. Schedules are recorded per route.',
    fil: 'Para masuri ang iskedyul, kailangan ko ang pinanggalingan at patutunguhang munisipalidad. Ang iskedyul ay nakatala ayon sa ruta.',
    kar: 'Agud matan-aw ang iskedyul, kinahanglan ko ang halinan kag paagtonan nga banwa. Ang iskedyul nakalista sa ruta.',
  },
  type_overview: {
    en: '{type}: {description} Availability note: {note} Recorded production routes using this mode: {count}.',
    fil: '{type}: {description} Tala sa availability: {note} Nakatalang ruta na gumagamit nito: {count}.',
    kar: '{type}: {description} Pahibalo sa availability: {note} Lista nga ruta nga naggamit dya: {count}.',
  },
  type_unavailable: {
    en: '{type}: {description} The dataset marks this mode as information unavailable, so I cannot confirm that it operates anywhere in Antique.',
    fil: '{type}: {description} Markado ito sa dataset bilang information unavailable, kaya hindi ko makukumpirma kung may gumagamit nito sa Antique.',
    kar: '{type}: {description} Markado dya sa dataset bilang information unavailable, gani indi ko makumpirma kon may naggamit dya sa Antique.',
  },
  type_none: {
    en: 'I could not identify a vehicle type in that question. The recorded types are: {types}.',
    fil: 'Hindi ko natukoy ang uri ng sasakyan sa tanong na iyon. Ang mga nakatalang uri ay: {types}.',
    kar: 'Wara ko makilala ang klase kang sarakyan sa amo dya nga pamangkot. Ang mga nakalista nga klase amo ang: {types}.',
  },
  type_in_municipality: {
    en: 'Recorded transport modes in {municipality}: {modes}. {extra}',
    fil: 'Mga nakatalang sasakyan sa {municipality}: {modes}. {extra}',
    kar: 'Mga nakalista nga sarakyan sa {municipality}: {modes}. {extra}',
  },
  type_touching_municipality: {
    en: '{type} records that touch {municipality}: {count}. Details are on the cards below.',
    fil: 'Rekord ng {type} na dumadaan sa {municipality}: {count}. Nasa mga card sa ibaba ang detalye.',
    kar: 'Rekord kang {type} nga nagaagi sa {municipality}: {count}. Nasa mga card sa idalom ang detalye.',
  },
  type_not_in_municipality: {
    en: 'No {type} record touches {municipality}. I will not present another vehicle type as if it were {type}.',
    fil: 'Walang rekord ng {type} na dumadaan sa {municipality}. Hindi ko ipapakita ang ibang sasakyan na parang {type}.',
    kar: 'Wara rekord kang {type} nga nagaagi sa {municipality}. Indi ko ipakita ang iban nga sarakyan nga daw {type}.',
  },
  terminal_found: {
    en: 'The dataset lists {count} terminal/loading record(s) in {municipality}. Terminal records are tied to a specific vehicle type.',
    fil: 'May {count} rekord ng terminal/sakayan sa {municipality}. Ang bawat rekord ay para sa isang partikular na uri ng sasakyan.',
    kar: 'May {count} rekord kang terminal/sakayan sa {municipality}. Ang tagsa ka rekord para sa isa ka klase kang sarakyan.',
  },
  terminal_none: {
    en: 'No terminal record exists for {municipality}. {boarding}',
    fil: 'Walang rekord ng terminal para sa {municipality}. {boarding}',
    kar: 'Wara rekord kang terminal para sa {municipality}. {boarding}',
  },
  terminal_overview: {
    en: 'The dataset currently holds {count} terminal/loading record(s). Exact bay numbers outside verified hubs are pending verification.',
    fil: 'May {count} rekord ng terminal/sakayan sa dataset sa ngayon. Ang eksaktong bay number sa labas ng beripikadong hub ay pending verification.',
    kar: 'May {count} rekord kang terminal/sakayan sa dataset subong. Ang eksakto nga bay number sa guwa kang beripikado nga hub pending verification.',
  },
  terminal_overview_type: {
    en: 'The dataset currently holds {count} terminal/loading record(s) for {type}. Exact bay numbers outside verified hubs are pending verification.',
    fil: 'May {count} rekord ng terminal/sakayan para sa {type} sa dataset sa ngayon. Ang eksaktong bay number sa labas ng beripikadong hub ay pending verification.',
    kar: 'May {count} rekord kang terminal/sakayan para sa {type} sa dataset subong. Ang eksakto nga bay number sa guwa kang beripikado nga hub pending verification.',
  },
  terminal_none_type: {
    en: 'No terminal/loading record for {type} exists in the dataset.',
    fil: 'Walang rekord ng terminal/sakayan para sa {type} sa dataset.',
    kar: 'Wara rekord kang terminal/sakayan para sa {type} sa dataset.',
  },
  pickup_found: {
    en: 'Recorded boarding point(s) for {origin} to {destination}: {points}. Confirm the exact bay with the operator or terminal staff.',
    fil: 'Nakatalang sakayan para sa {origin} papuntang {destination}: {points}. Kumpirmahin ang eksaktong bay sa operator o tauhan ng terminal.',
    kar: 'Lista nga sakayan para sa {origin} paagto sa {destination}: {points}. Pamangkuton ang eksakto nga bay sa operator ukon tauhan kang terminal.',
  },
  pickup_missing: {
    en: 'No boarding point is recorded for {origin} to {destination}. The corridor may still exist, but the pickup location has not been collected.',
    fil: 'Walang nakatalang sakayan para sa {origin} papuntang {destination}. Maaaring may ruta, ngunit wala pang nakolektang lokasyon ng sakayan.',
    kar: 'Wara nakalista nga sakayan para sa {origin} paagto sa {destination}. Basi may ruta, pero wara pa nakolekta nga lokasyon kang sakayan.',
  },
  pickup_needs_origin: {
    en: 'Boarding points are recorded per route, so I need the origin municipality as well as the destination.',
    fil: 'Ang sakayan ay nakatala ayon sa ruta, kaya kailangan ko rin ang pinanggalingang munisipalidad.',
    kar: 'Ang sakayan nakalista sa ruta, gani kinahanglan ko man ang halinan nga banwa.',
  },
  pickup_needs_origin_destination: {
    en: 'You asked where to board for {destination}. Boarding points are recorded per route, so I also need the municipality you are starting from.',
    fil: 'Itinatanong mo kung saan sasakay papuntang {destination}. Ang sakayan ay nakatala ayon sa ruta, kaya kailangan ko rin ang munisipalidad na pinanggalingan mo.',
    kar: 'Ginapamangkot mo kon diin magsakay paagto sa {destination}. Ang sakayan nakalista sa ruta, gani kinahanglan ko man ang banwa nga halinan mo.',
  },
  pickup_transfer: {
    en: 'This journey has a transfer at {transfer}. Board the first leg at {boarding}; the connecting bay must be confirmed locally.',
    fil: 'May paglipat ang biyaheng ito sa {transfer}. Sumakay sa unang bahagi sa {boarding}; kumpirmahin sa lugar ang sakayan para sa susunod.',
    kar: 'May pagsaylo ang amo dya nga byahe sa {transfer}. Magsakay sa una nga bahin sa {boarding}; pamangkuton sa lugar ang sakayan para sa sunod.',
  },
  pickup_from_municipality: {
    en: 'Recorded boarding points in {municipality}: {points}. Confirm the exact bay with the operator.',
    fil: 'Nakatalang sakayan sa {municipality}: {points}. Kumpirmahin ang eksaktong bay sa operator.',
    kar: 'Lista nga sakayan sa {municipality}: {points}. Pamangkuton ang eksakto nga bay sa operator.',
  },
  destination_curated: {
    en: '{answer}',
    fil: '{answer}',
    kar: '{answer}',
  },
  destination_gateway: {
    en: '{place} is reached through {municipality}. {routeLine}',
    fil: 'Ang {place} ay nararating sa pamamagitan ng {municipality}. {routeLine}',
    kar: 'Ang {place} maagto paagi sa {municipality}. {routeLine}',
  },
  destination_unknown: {
    en: 'I do not have a recorded destination entry for that place. I only list destinations that exist in the dataset.',
    fil: 'Wala akong nakatalang destinasyon para sa lugar na iyon. Ang nakalista lamang sa dataset ang maibibigay ko.',
    kar: 'Wara ko nakalista nga pasyalan para sa amo dya nga lugar. Ang nakalista lang sa dataset ang maihatag ko.',
  },
  travel_time_recorded: {
    en: 'The recorded travel time is {minutes} minutes for this leg. It comes from the dataset, not from an estimate.',
    fil: 'Ang nakatalang tagal ng biyahe ay {minutes} minuto para sa bahaging ito. Mula ito sa dataset, hindi tantiya.',
    kar: 'Ang nakalista nga kadugay kang byahe {minutes} ka minuto para sa amo dya nga bahin. Halin dya sa dataset, indi tantiya.',
  },
  travel_time_missing: {
    en: 'No travel time or distance is recorded for {origin} to {destination}, so I cannot estimate how long the trip takes.',
    fil: 'Walang nakatalang tagal o distansya para sa {origin} papuntang {destination}, kaya hindi ko matantya ang haba ng biyahe.',
    kar: 'Wara nakalista nga kadugay ukon distansya para sa {origin} paagto sa {destination}, gani indi ko matantiya ang kadugay kang byahe.',
  },
  travel_time_global: {
    en: 'Travel time is not recorded for any corridor in the dataset yet, so I cannot give a duration for a specific trip.',
    fil: 'Wala pang nakatalang tagal ng biyahe sa anumang ruta sa dataset, kaya hindi ako makapagbigay ng tagal para sa isang biyahe.',
    kar: 'Wara pa nakalista nga kadugay kang byahe sa bisan ano nga ruta sa dataset, gani indi ako makahatag kang kadugay para sa isa ka byahe.',
  },
  alternative_found: {
    en: 'I found {count} alternative documented option(s) for this trip. Alternatives are separate route records or two-leg journeys, not guesses.',
    fil: 'May {count} alternatibong dokumentadong opsyon para sa biyaheng ito. Ang alternatibo ay hiwalay na rekord ng ruta o dalawang-bahaging biyahe, hindi hula.',
    kar: 'May {count} alternatibo nga dokumentado nga opsyon para sa amo dya nga byahe. Ang alternatibo lain nga rekord kang ruta ukon duha ka bahin nga byahe, indi hula.',
  },
  alternative_none: {
    en: 'Only one documented option exists for {origin} to {destination}; no alternative route is recorded. I will not invent a second option.',
    fil: 'Isang dokumentadong opsyon lamang ang mayroon para sa {origin} papuntang {destination}; walang nakatalang alternatibong ruta. Hindi ako gagawa ng pangalawang opsyon.',
    kar: 'Isa lang ka dokumentado nga opsyon ang may sa {origin} paagto sa {destination}; wara nakalista nga iban nga ruta. Indi ako maghimo kang ikaduha nga opsyon.',
  },
  alternative_needs_endpoints: {
    en: 'To look for alternatives I need the origin and destination municipalities.',
    fil: 'Para maghanap ng alternatibo, kailangan ko ang pinanggalingan at patutunguhang munisipalidad.',
    kar: 'Agud magpangita kang alternatibo, kinahanglan ko ang halinan kag paagtonan nga banwa.',
  },
  municipality_overview: {
    en: '{municipality} ({zone}, Antique): {description} Recorded transport modes: {modes}. Recorded terminal/loading points: {terminals}. Recorded routes touching this municipality: {routes}.',
    fil: '{municipality} ({zone}, Antique): {description} Mga nakatalang sasakyan: {modes}. Nakatalang terminal/sakayan: {terminals}. Nakatalang rutang dumadaan sa bayang ito: {routes}.',
    kar: '{municipality} ({zone}, Antique): {description} Mga nakalista nga sarakyan: {modes}. Lista nga terminal/sakayan: {terminals}. Lista nga ruta nga nagaagi sa amo dya nga banwa: {routes}.',
  },
  unverified_fare_note: {
    en: 'Not verified — confirm the approved tariff before boarding.',
    fil: 'Hindi pa beripikado — kumpirmahin ang aprubadong taripa bago sumakay.',
    kar: 'Wara pa ma-verify — pamangkuton ang aprubado nga taripa antis magsakay.',
  },
  unverified_schedule_note: {
    en: 'Not verified — confirm the dispatch time at the terminal.',
    fil: 'Hindi pa beripikado — kumpirmahin ang oras ng alis sa terminal.',
    kar: 'Wara pa ma-verify — pamangkuton ang oras kang paghalin sa terminal.',
  },
  unavailable_fare: {
    en: 'Fare information is unavailable.',
    fil: 'Walang available na impormasyon sa pamasahe.',
    kar: 'Wara available nga impormasyon sa plete.',
  },
  unavailable_schedule: {
    en: 'Departure times are unavailable.',
    fil: 'Walang available na oras ng alis.',
    kar: 'Wara available nga oras kang paghalin.',
  },
  no_fare_record: {
    en: 'No fare record for this route.',
    fil: 'Walang rekord ng pamasahe para sa rutang ito.',
    kar: 'Wara rekord kang plete para sa amo dya nga ruta.',
  },
  no_schedule_record: {
    en: 'No schedule record for this route.',
    fil: 'Walang rekord ng iskedyul para sa rutang ito.',
    kar: 'Wara rekord kang iskedyul para sa amo dya nga ruta.',
  },
  not_recorded: {
    en: 'Not recorded',
    fil: 'Wala pang nakatala',
    kar: 'Wara pa nakalista',
  },
  transfer_total_unavailable: {
    en: 'Total fare and total travel time cannot be shown: both legs would need verified values.',
    fil: 'Hindi maipakita ang kabuuang pamasahe at tagal: kailangang beripikado ang dalawang bahagi.',
    kar: 'Indi maipakita ang kabuuan nga plete kag kadugay: kinahanglan beripikado ang duha ka bahin.',
  },
  transfer_marker: {
    en: 'Transfer at {place}',
    fil: 'Paglipat sa {place}',
    kar: 'Pagsaylo sa {place}',
  },
  route_has_transfers: {
    en: '{count} connecting journey(s) are also documented. Ask for alternative routes to see them.',
    fil: 'May {count} dokumentadong biyaheng may paglipat. Itanong ang alternatibong ruta para makita.',
    kar: 'May {count} dokumentado nga byahe nga may pagsaylo. Pamangkuta ang iban nga ruta agud makita.',
  },
  fare_transfer_note: {
    en: 'No direct route is recorded, so there is no single fare. Each leg has its own fare status; a total is shown only when both legs are verified.',
    fil: 'Walang direktang rutang nakatala, kaya walang iisang pamasahe. Bawat bahagi ay may sariling status; kabuuan lamang ang ipapakita kapag beripikado ang dalawa.',
    kar: 'Wara direkta nga ruta nga nakalista, gani wara isa lang ka plete. Ang tagsa ka bahin may kaugalingon nga status; kabuuan lang ang ipakita kon beripikado ang duha.',
  },
  verification_overview: {
    en: 'Every record carries three independent verification dimensions: corridor (does the connection exist), operational (mode, operator, stops, boarding, schedule) and tariff (approved fare). Currently {routes} production routes are recorded, {corridors} have a verified corridor, {operational} a verified operational profile and {tariffs} a verified tariff. A verified corridor never implies a verified fare.',
    fil: 'Bawat rekord ay may tatlong magkahiwalay na dimensyon ng beripikasyon: corridor (kung may koneksyon), operational (sasakyan, operator, hinto, sakayan, iskedyul) at tariff (aprubadong pamasahe). Sa ngayon, {routes} ruta ang nakatala, {corridors} ang beripikadong corridor, {operational} ang beripikadong operational, at {tariffs} ang beripikadong taripa. Ang beripikadong corridor ay hindi nangangahulugang beripikado ang pamasahe.',
    kar: 'Ang tagsa ka rekord may tatlo ka lain nga dimensyon kang beripikasyon: corridor (kon may koneksyon), operational (sarakyan, operator, hinto, sakayan, iskedyul) kag tariff (aprubado nga plete). Subong, {routes} ruta ang nakalista, {corridors} ang beripikado nga corridor, {operational} ang beripikado nga operational, kag {tariffs} ang beripikado nga taripa. Ang beripikado nga corridor indi buot silingon beripikado man ang plete.',
  },
  source_footer: {
    en: 'Source: {source}',
    fil: 'Pinagmulan: {source}',
    kar: 'Halinan: {source}',
  },
  prompt_fare: {
    en: 'How much is the fare from {origin} to {destination}?',
    fil: 'Magkano ang pamasahe mula {origin} patungong {destination}?',
    kar: 'Tagpira ang plete halin sa {origin} paagto sa {destination}?',
  },
  prompt_schedule: {
    en: 'What time does the trip from {origin} to {destination} leave?',
    fil: 'Anong oras ang biyahe mula {origin} patungong {destination}?',
    kar: 'Ano nga oras ang byahe halin sa {origin} paagto sa {destination}?',
  },
  prompt_alternative: {
    en: 'Is there an alternative route from {origin} to {destination}?',
    fil: 'May alternatibong ruta ba mula {origin} patungong {destination}?',
    kar: 'May iban pa nga ruta bala halin sa {origin} paagto sa {destination}?',
  },
  prompt_route: {
    en: 'How do I travel from {origin} to {destination}?',
    fil: 'Paano pumunta mula {origin} patungong {destination}?',
    kar: 'Paano ako makaagto halin sa {origin} paagto sa {destination}?',
  },
  prompt_pickup: {
    en: 'Where do I board for {destination}?',
    fil: 'Saan ako sasakay papuntang {destination}?',
    kar: 'Diin ako magsakay paagto sa {destination}?',
  },
  prompt_terminal: {
    en: 'Where is the terminal in {municipality}?',
    fil: 'Saan ang terminal sa {municipality}?',
    kar: 'Diin ang terminal sa {municipality}?',
  },
  prompt_type: {
    en: 'What transportation is available in {municipality}?',
    fil: 'Anong sasakyan ang mayroon sa {municipality}?',
    kar: 'Ano ang mga sarakyan nga mabyahe sa {municipality}?',
  },
  prompt_example_route: {
    en: 'How do I travel from San Jose to Culasi?',
    fil: 'Paano pumunta sa Culasi mula San Jose?',
    kar: 'Paano ako makaagto sa Culasi halin sa San Jose?',
  },
  prompt_example_fare: {
    en: 'How much is the fare from San Jose to Sibalom?',
    fil: 'Magkano ang pamasahe mula San Jose papuntang Sibalom?',
    kar: 'Tagpira ang plete halin sa San Jose paagto sa Sibalom?',
  },
  prompt_example_schedule: {
    en: 'What are the departure schedules?',
    fil: 'Ano ang mga oras ng alis?',
    kar: 'Ano ang mga oras kang paghalin?',
  },
  prompt_example_destination: {
    en: 'How can I travel to Malalison Island?',
    fil: 'Paano pumunta sa Malalison Island?',
    kar: 'Paano makaagto sa Malalison Island?',
  },
  language_mismatch: {
    en: 'Your question looks like {detected}; replying in {selected} because that is the selected language.',
    fil: 'Mukhang {detected} ang tanong mo; sumasagot ako sa {selected} dahil iyon ang napiling wika.',
    kar: 'Mukhang {detected} ang pamangkot mo; nagasabat ako sa {selected} kay amo dya ang pinili nga lenguahe.',
  },
};

export function template(
  id: TemplateId,
  language: LanguageCode,
  vars?: Record<string, string | number>
): string {
  let text = RESPONSE_TEXT[id][language];
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      text = text.split(`{${key}}`).join(String(value));
    }
  }
  return text;
}

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  fil: 'Filipino',
  kar: 'Kinaray-a',
};
