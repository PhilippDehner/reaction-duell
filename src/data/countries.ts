/**
 * Country data (built in; approximate values around 2023/2024).
 * Population in millions, area in km². Level 1 = well-known countries,
 * 3 = more exotic ones. `capital` is null where the capital is disputed or
 * ambiguous (country not used in capital games).
 * Flags: SVGs from the flag-icons package (MIT), copied to public/flags.
 */
export interface Country {
  code: string;
  name: string;
  capital: string | null;
  pop: number;
  area: number;
  level: 1 | 2 | 3;
}

type Row = [string, string, string | null, number, number];

const L1: Row[] = [
  ['de', 'Deutschland', 'Berlin', 84.5, 357588],
  ['fr', 'Frankreich', 'Paris', 68.2, 551695],
  ['it', 'Italien', 'Rom', 58.9, 302068],
  ['es', 'Spanien', 'Madrid', 48.4, 505990],
  ['gb', 'Vereinigtes Königreich', 'London', 68.3, 243610],
  ['at', 'Österreich', 'Wien', 9.1, 83879],
  ['ch', 'Schweiz', 'Bern', 8.9, 41285],
  ['nl', 'Niederlande', 'Amsterdam', 17.9, 41850],
  ['be', 'Belgien', 'Brüssel', 11.8, 30689],
  ['pl', 'Polen', 'Warschau', 36.7, 312696],
  ['dk', 'Dänemark', 'Kopenhagen', 5.9, 42933],
  ['se', 'Schweden', 'Stockholm', 10.5, 450295],
  ['no', 'Norwegen', 'Oslo', 5.5, 323802],
  ['fi', 'Finnland', 'Helsinki', 5.6, 338455],
  ['pt', 'Portugal', 'Lissabon', 10.6, 92212],
  ['gr', 'Griechenland', 'Athen', 10.4, 131957],
  ['ie', 'Irland', 'Dublin', 5.3, 70273],
  ['cz', 'Tschechien', 'Prag', 10.9, 78871],
  ['hu', 'Ungarn', 'Budapest', 9.6, 93030],
  ['tr', 'Türkei', 'Ankara', 85.3, 783562],
  ['ru', 'Russland', 'Moskau', 144, 17098246],
  ['ua', 'Ukraine', 'Kiew', 37, 603550],
  ['us', 'Vereinigte Staaten', 'Washington', 335, 9833517],
  ['ca', 'Kanada', 'Ottawa', 40.1, 9984670],
  ['mx', 'Mexiko', 'Mexiko-Stadt', 129, 1964375],
  ['br', 'Brasilien', 'Brasília', 216, 8515767],
  ['ar', 'Argentinien', 'Buenos Aires', 46.6, 2780400],
  ['cn', 'China', 'Peking', 1410, 9596961],
  ['jp', 'Japan', 'Tokio', 124, 377975],
  ['in', 'Indien', 'Neu-Delhi', 1430, 3287263],
  ['au', 'Australien', 'Canberra', 26.6, 7692024],
  ['eg', 'Ägypten', 'Kairo', 112, 1002450],
  ['za', 'Südafrika', 'Pretoria', 62, 1221037],
  ['kr', 'Südkorea', 'Seoul', 51.7, 100210],
  ['hr', 'Kroatien', 'Zagreb', 3.9, 56594],
  ['is', 'Island', 'Reykjavík', 0.39, 103000],
  ['lu', 'Luxemburg', 'Luxemburg', 0.66, 2586],
  ['nz', 'Neuseeland', 'Wellington', 5.2, 268021],
  ['th', 'Thailand', 'Bangkok', 71.8, 513120],
  ['ma', 'Marokko', 'Rabat', 37.5, 446550],
];

const L2: Row[] = [
  ['sk', 'Slowakei', 'Bratislava', 5.4, 49035],
  ['si', 'Slowenien', 'Ljubljana', 2.1, 20273],
  ['ro', 'Rumänien', 'Bukarest', 19, 238397],
  ['bg', 'Bulgarien', 'Sofia', 6.4, 110879],
  ['rs', 'Serbien', 'Belgrad', 6.6, 77474],
  ['ee', 'Estland', 'Tallinn', 1.37, 45339],
  ['lv', 'Lettland', 'Riga', 1.88, 64589],
  ['lt', 'Litauen', 'Vilnius', 2.86, 65300],
  ['by', 'Belarus', 'Minsk', 9.2, 207600],
  ['ba', 'Bosnien und Herzegowina', 'Sarajevo', 3.2, 51197],
  ['al', 'Albanien', 'Tirana', 2.75, 28748],
  ['mk', 'Nordmazedonien', 'Skopje', 1.8, 25713],
  ['me', 'Montenegro', 'Podgorica', 0.62, 13812],
  ['mt', 'Malta', 'Valletta', 0.54, 316],
  ['cy', 'Zypern', 'Nikosia', 1.26, 9251],
  ['md', 'Moldau', 'Chișinău', 2.5, 33846],
  ['sa', 'Saudi-Arabien', 'Riad', 36.9, 2149690],
  ['ir', 'Iran', 'Teheran', 89, 1648195],
  ['iq', 'Irak', 'Bagdad', 45.5, 438317],
  ['id', 'Indonesien', null, 278, 1904569],
  ['pk', 'Pakistan', 'Islamabad', 240, 881913],
  ['vn', 'Vietnam', 'Hanoi', 99, 331212],
  ['ph', 'Philippinen', 'Manila', 117, 300000],
  ['my', 'Malaysia', 'Kuala Lumpur', 34.3, 330803],
  ['sg', 'Singapur', 'Singapur', 5.9, 734],
  ['kp', 'Nordkorea', 'Pjöngjang', 26, 120538],
  ['ng', 'Nigeria', 'Abuja', 224, 923768],
  ['ke', 'Kenia', 'Nairobi', 55, 580367],
  ['et', 'Äthiopien', 'Addis Abeba', 127, 1104300],
  ['dz', 'Algerien', 'Algier', 45.6, 2381741],
  ['tn', 'Tunesien', 'Tunis', 12.5, 163610],
  ['gh', 'Ghana', 'Accra', 34, 238533],
  ['cl', 'Chile', 'Santiago de Chile', 19.6, 756102],
  ['co', 'Kolumbien', 'Bogotá', 52, 1141748],
  ['pe', 'Peru', 'Lima', 34, 1285216],
  ['ve', 'Venezuela', 'Caracas', 28.8, 916445],
  ['cu', 'Kuba', 'Havanna', 11.1, 109884],
  ['ae', 'Vereinigte Arabische Emirate', 'Abu Dhabi', 9.5, 83600],
  ['qa', 'Katar', 'Doha', 2.7, 11586],
  ['af', 'Afghanistan', 'Kabul', 42, 652230],
  ['np', 'Nepal', 'Kathmandu', 30.9, 147181],
  ['bd', 'Bangladesch', 'Dhaka', 173, 148460],
  ['kz', 'Kasachstan', 'Astana', 20, 2724900],
  ['mn', 'Mongolei', 'Ulaanbaatar', 3.4, 1564116],
  ['ec', 'Ecuador', 'Quito', 18, 283561],
  ['uy', 'Uruguay', 'Montevideo', 3.4, 176215],
  ['py', 'Paraguay', 'Asunción', 6.9, 406752],
  ['jm', 'Jamaika', 'Kingston', 2.8, 10991],
  ['sn', 'Senegal', 'Dakar', 18, 196722],
  ['cm', 'Kamerun', 'Jaunde', 28.6, 475442],
  ['tz', 'Tansania', 'Dodoma', 67, 947303],
  ['ug', 'Uganda', 'Kampala', 48.6, 241550],
  ['cd', 'Kongo (Dem. Rep.)', 'Kinshasa', 102, 2344858],
  ['ao', 'Angola', 'Luanda', 36.7, 1246700],
  ['sd', 'Sudan', 'Khartum', 48, 1861484],
  ['ly', 'Libyen', 'Tripolis', 6.9, 1759540],
  ['sy', 'Syrien', 'Damaskus', 23, 185180],
  ['jo', 'Jordanien', 'Amman', 11.3, 89342],
  ['lb', 'Libanon', 'Beirut', 5.4, 10452],
  ['ge', 'Georgien', 'Tiflis', 3.7, 69700],
  ['am', 'Armenien', 'Jerewan', 2.8, 29743],
  ['az', 'Aserbaidschan', 'Baku', 10.1, 86600],
  ['uz', 'Usbekistan', 'Taschkent', 35.6, 448978],
  ['mm', 'Myanmar', 'Naypyidaw', 54, 676578],
  ['kh', 'Kambodscha', 'Phnom Penh', 17, 181035],
  ['la', 'Laos', 'Vientiane', 7.6, 236800],
];

const L3: Row[] = [
  ['tm', 'Turkmenistan', 'Aşgabat', 6.5, 488100],
  ['kg', 'Kirgisistan', 'Bischkek', 7, 199951],
  ['tj', 'Tadschikistan', 'Duschanbe', 10, 143100],
  ['bt', 'Bhutan', 'Thimphu', 0.78, 38394],
  ['mv', 'Malediven', 'Malé', 0.52, 298],
  ['bn', 'Brunei', 'Bandar Seri Begawan', 0.45, 5765],
  ['tl', 'Osttimor', 'Dili', 1.36, 14874],
  ['pg', 'Papua-Neuguinea', 'Port Moresby', 10.3, 462840],
  ['fj', 'Fidschi', 'Suva', 0.93, 18274],
  ['td', 'Tschad', "N'Djamena", 18, 1284000],
  ['ne', 'Niger', 'Niamey', 27, 1267000],
  ['ml', 'Mali', 'Bamako', 23, 1240192],
  ['bf', 'Burkina Faso', 'Ouagadougou', 23, 274200],
  ['mr', 'Mauretanien', 'Nouakchott', 4.9, 1030700],
  ['gn', 'Guinea', 'Conakry', 14, 245857],
  ['sl', 'Sierra Leone', 'Freetown', 8.8, 71740],
  ['lr', 'Liberia', 'Monrovia', 5.4, 111369],
  ['ci', 'Elfenbeinküste', 'Yamoussoukro', 29, 322463],
  ['tg', 'Togo', 'Lomé', 9, 56785],
  ['bj', 'Benin', 'Porto-Novo', 13.7, 114763],
  ['ga', 'Gabun', 'Libreville', 2.4, 267668],
  ['cg', 'Kongo (Rep.)', 'Brazzaville', 6.1, 342000],
  ['cf', 'Zentralafrikanische Republik', 'Bangui', 5.7, 622984],
  ['er', 'Eritrea', 'Asmara', 3.7, 117600],
  ['dj', 'Dschibuti', 'Dschibuti', 1.1, 23200],
  ['so', 'Somalia', 'Mogadischu', 18, 637657],
  ['rw', 'Ruanda', 'Kigali', 14, 26338],
  ['bi', 'Burundi', 'Gitega', 13, 27834],
  ['mw', 'Malawi', 'Lilongwe', 20.9, 118484],
  ['zm', 'Sambia', 'Lusaka', 20.6, 752612],
  ['zw', 'Simbabwe', 'Harare', 16.6, 390757],
  ['mz', 'Mosambik', 'Maputo', 33.9, 801590],
  ['mg', 'Madagaskar', 'Antananarivo', 30, 587041],
  ['na', 'Namibia', 'Windhoek', 2.6, 825615],
  ['bw', 'Botswana', 'Gaborone', 2.7, 581730],
  ['ls', 'Lesotho', 'Maseru', 2.3, 30355],
  ['ss', 'Südsudan', 'Juba', 11, 644329],
  ['ye', 'Jemen', 'Sanaa', 34, 527968],
  ['om', 'Oman', 'Maskat', 4.6, 309500],
  ['kw', 'Kuwait', 'Kuwait-Stadt', 4.3, 17818],
  ['bh', 'Bahrain', 'Manama', 1.5, 785],
  ['ht', 'Haiti', 'Port-au-Prince', 11.7, 27750],
  ['do', 'Dominikanische Republik', 'Santo Domingo', 11.3, 48671],
  ['gt', 'Guatemala', 'Guatemala-Stadt', 18, 108889],
  ['hn', 'Honduras', 'Tegucigalpa', 10.6, 112492],
  ['sv', 'El Salvador', 'San Salvador', 6.3, 21041],
  ['ni', 'Nicaragua', 'Managua', 6.9, 130373],
  ['cr', 'Costa Rica', 'San José', 5.2, 51100],
  ['pa', 'Panama', 'Panama-Stadt', 4.5, 75417],
  ['tt', 'Trinidad und Tobago', 'Port of Spain', 1.5, 5130],
  ['gy', 'Guyana', 'Georgetown', 0.8, 214969],
  ['sr', 'Suriname', 'Paramaribo', 0.62, 163820],
  ['bs', 'Bahamas', 'Nassau', 0.41, 13943],
  ['bb', 'Barbados', 'Bridgetown', 0.28, 430],
  ['li', 'Liechtenstein', 'Vaduz', 0.04, 160],
  ['ad', 'Andorra', 'Andorra la Vella', 0.08, 468],
  ['sm', 'San Marino', 'San Marino', 0.034, 61],
  ['mc', 'Monaco', 'Monaco', 0.039, 2.02],
  ['ws', 'Samoa', 'Apia', 0.22, 2842],
];

function rows(level: 1 | 2 | 3, list: Row[]): Country[] {
  return list.map(([code, name, capital, pop, area]) => ({ code, name, capital, pop, area, level }));
}

export const COUNTRIES: Country[] = [...rows(1, L1), ...rows(2, L2), ...rows(3, L3)];

export type Continent = 'europe' | 'asia' | 'africa' | 'north-america' | 'south-america' | 'oceania';

const CONTINENT_CODES: Record<Continent, string> = {
  europe: 'de fr it es gb at ch nl be pl dk se no fi pt gr ie cz hu ru ua hr is lu sk si ro bg rs ee lv lt by ba al mk me mt cy md li ad sm mc',
  asia: 'tr cn jp in kr th sa ir iq id pk vn ph my sg kp ae qa af np bd kz mn sy jo lb ge am az uz mm kh la tm kg tj bt mv bn tl ye om kw bh',
  africa: 'eg za ma ng ke et dz tn gh sn cm tz ug cd ao sd ly td ne ml bf mr gn sl lr ci tg bj ga cg cf er dj so rw bi mw zm zw mz mg na bw ls ss',
  'north-america': 'us ca mx cu jm ht do gt hn sv ni cr pa tt bs bb',
  'south-america': 'br ar cl co pe ve ec uy py gy sr',
  oceania: 'au nz pg fj ws',
};

/** Continent of a country (Russia and Turkey: by their capital). */
export const CONTINENT: Record<string, Continent> = Object.fromEntries(
  Object.entries(CONTINENT_CODES).flatMap(([c, codes]) => codes.split(' ').map((code) => [code, c as Continent])),
);

/** Flags that look alike (used on "schwer" for wrong pairs). */
export const SIMILAR_FLAGS: string[][] = [
  ['ro', 'td'],
  ['id', 'mc'],
  ['ie', 'ci', 'it'],
  ['nl', 'lu', 'fr', 'ru'],
  ['au', 'nz'],
  ['no', 'is', 'dk', 'fi', 'se'],
  ['sn', 'ml', 'gn', 'cm'],
  ['co', 've', 'ec'],
  ['at', 'lv', 'lb'],
  ['si', 'sk', 'rs', 'ru'],
  ['hu', 'it', 'ir', 'bg'],
  ['ad', 'md', 'ro', 'td'],
  ['ae', 'kw', 'jo', 'sd'],
  ['cl', 'cz', 'ph'],
  ['qa', 'bh'],
  ['eg', 'iq', 'sy', 'ye'],
  ['gh', 'bo', 'et'],
  ['pl', 'mc', 'id'],
  ['de', 'be'],
  ['ar', 'uy', 'sv', 'ni', 'hn'],
];

/** Countries usable on a level: level 1 only well-known, higher levels include the lower ones. */
export function countriesFor(level: 1 | 2 | 3): Country[] {
  return COUNTRIES.filter((c) => c.level <= level);
}

export function flagUrl(code: string): string {
  return `./flags/${code}.svg`;
}
