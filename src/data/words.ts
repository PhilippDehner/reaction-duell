/**
 * Word lists. Every pair has a level and a topic; wrong pairs combine words
 * from different topics, so they are clearly unrelated.
 */
export interface WordPair {
  a: string;
  b: string;
  level: 1 | 2 | 3;
  topic: string;
}

type P = [string, string, string];

function pairs(level: 1 | 2 | 3, list: P[]): WordPair[] {
  return list.map(([a, b, topic]) => ({ a, b, level, topic }));
}

const VERBS = new Set(
  ('lachen weinen kommen gehen geben nehmen fragen antworten kaufen verkaufen gewinnen verlieren erlauben verbieten ' +
    'steigen fallen vergessen erinnern triumphieren scheitern akzeptieren ablehnen beginnen anfangen sprechen reden ' +
    'schauen gucken laufen rennen wählen aussuchen bekommen erhalten helfen unterstützen zeigen vorführen siegen gestatten billigen').split(' '),
);

/** Word class: nouns are capitalized, verbs are listed, everything else is an adjective or adverb. */
export function wordClass(w: string): 'noun' | 'verb' | 'adj' {
  if (w[0] !== w[0].toLowerCase()) return 'noun';
  return VERBS.has(w) ? 'verb' : 'adj';
}

/* ---------- Opposites ---------- */

export const OPPOSITES: WordPair[] = [
  ...pairs(1, [
    ['heiß', 'kalt', 'temp'], ['groß', 'klein', 'size'], ['schnell', 'langsam', 'speed'], ['hell', 'dunkel', 'light'],
    ['laut', 'leise', 'sound'], ['alt', 'jung', 'age'], ['oben', 'unten', 'place'], ['links', 'rechts', 'side'],
    ['voll', 'leer', 'fill'], ['nass', 'trocken', 'wet'], ['hart', 'weich', 'touch'], ['dick', 'dünn', 'body'],
    ['lang', 'kurz', 'length'], ['schwer', 'leicht', 'weight'], ['arm', 'reich', 'money'], ['früh', 'spät', 'time'],
    ['Tag', 'Nacht', 'day'], ['offen', 'geschlossen', 'door'], ['süß', 'sauer', 'taste'], ['sauber', 'schmutzig', 'clean'],
    ['richtig', 'falsch', 'truth'], ['innen', 'außen', 'inside'], ['vorne', 'hinten', 'front'], ['gut', 'schlecht', 'quality'],
    ['krank', 'gesund', 'health'], ['lachen', 'weinen', 'emotion'], ['kommen', 'gehen', 'move'], ['geben', 'nehmen', 'exchange'],
    ['Anfang', 'Ende', 'order'], ['Sommer', 'Winter', 'season'], ['fragen', 'antworten', 'talk'], ['kaufen', 'verkaufen', 'trade'],
    ['stark', 'schwach', 'power'], ['viel', 'wenig', 'amount'], ['hoch', 'tief', 'height'], ['breit', 'schmal', 'width'],
    ['fröhlich', 'traurig', 'mood'], ['wach', 'müde', 'sleep'], ['neu', 'gebraucht', 'state'], ['immer', 'nie', 'freq'],
  ]),
  ...pairs(2, [
    ['ehrlich', 'verlogen', 'truth'], ['mutig', 'feige', 'courage'], ['fleißig', 'faul', 'work'], ['billig', 'teuer', 'price'],
    ['einfach', 'kompliziert', 'complexity'], ['Freund', 'Feind', 'relation'], ['Krieg', 'Frieden', 'war'], ['gewinnen', 'verlieren', 'game'],
    ['erlauben', 'verbieten', 'rule'], ['Ebbe', 'Flut', 'sea'], ['Himmel', 'Hölle', 'belief'], ['Liebe', 'Hass', 'feeling'],
    ['steigen', 'fallen', 'rise'], ['vergessen', 'erinnern', 'memory'], ['bekannt', 'fremd', 'known'], ['geizig', 'großzügig', 'giving'],
    ['höflich', 'frech', 'manners'], ['ruhig', 'nervös', 'calm'], ['gefährlich', 'sicher', 'danger'], ['wild', 'zahm', 'animal'],
    ['Ausgang', 'Eingang', 'way'], ['Mehrheit', 'Minderheit', 'group'], ['Import', 'Export', 'economy'], ['Plus', 'Minus', 'math'],
    ['Lob', 'Tadel', 'judge'], ['Sieg', 'Niederlage', 'game'], ['Angebot', 'Nachfrage', 'market'], ['Vorteil', 'Nachteil', 'merit'],
    ['ernst', 'witzig', 'humor'], ['glatt', 'rau', 'surface'], ['scharf', 'stumpf', 'blade'], ['erlaubt', 'verboten', 'rule'],
  ]),
  ...pairs(3, [
    ['spärlich', 'üppig', 'abundance'], ['bescheiden', 'überheblich', 'pride'], ['abstrakt', 'konkret', 'concept'], ['optimistisch', 'pessimistisch', 'outlook'],
    ['subjektiv', 'objektiv', 'view'], ['flüchtig', 'beständig', 'duration'], ['vage', 'präzise', 'precision'], ['aktiv', 'passiv', 'activity'],
    ['zentral', 'peripher', 'center'], ['Theorie', 'Praxis', 'knowledge'], ['Ursache', 'Wirkung', 'cause'], ['Chaos', 'Ordnung', 'structure'],
    ['offensiv', 'defensiv', 'tactic'], ['progressiv', 'konservativ', 'politics'], ['maximal', 'minimal', 'limit'], ['Synonym', 'Antonym', 'language'],
    ['dilettantisch', 'professionell', 'skill'], ['akut', 'chronisch', 'disease'], ['implizit', 'explizit', 'clarity'], ['Zenit', 'Nadir', 'astronomy'],
    ['heterogen', 'homogen', 'mixture'], ['Prolog', 'Epilog', 'book'], ['Monolog', 'Dialog', 'speech'], ['Altruismus', 'Egoismus', 'ethics'],
    ['euphorisch', 'deprimiert', 'mood'], ['triumphieren', 'scheitern', 'game'], ['akzeptieren', 'ablehnen', 'decision'], ['konvex', 'konkav', 'shape'],
  ]),
];

/* ---------- Synonyms ---------- */

export const SYNONYMS: WordPair[] = [
  ...pairs(1, [
    ['schnell', 'rasch', 'speed'], ['groß', 'riesig', 'size'], ['klein', 'winzig', 'size'], ['schön', 'hübsch', 'beauty'],
    ['Auto', 'Wagen', 'car'], ['beginnen', 'anfangen', 'start'], ['sprechen', 'reden', 'talk'], ['schauen', 'gucken', 'see'],
    ['Junge', 'Bub', 'child'], ['Pferd', 'Ross', 'animal'], ['Geld', 'Moneten', 'money'], ['traurig', 'betrübt', 'mood'],
    ['fröhlich', 'heiter', 'mood'], ['Haus', 'Gebäude', 'building'], ['Weg', 'Pfad', 'way'], ['leise', 'still', 'sound'],
    ['müde', 'schläfrig', 'sleep'], ['klug', 'schlau', 'mind'], ['Arzt', 'Doktor', 'health'], ['Fehler', 'Irrtum', 'error'],
    ['Angst', 'Furcht', 'fear'], ['laufen', 'rennen', 'move'], ['Stuhl', 'Sessel', 'furniture'], ['Bild', 'Gemälde', 'art'],
    ['Geschenk', 'Präsent', 'gift'], ['nett', 'freundlich', 'kind'], ['Ende', 'Schluss', 'order'], ['wählen', 'aussuchen', 'choice'],
    ['kaputt', 'defekt', 'state'], ['Ferien', 'Urlaub', 'holiday'], ['Samstag', 'Sonnabend', 'week'], ['Orange', 'Apfelsine', 'fruit'],
  ]),
  ...pairs(2, [
    ['ehrlich', 'aufrichtig', 'truth'], ['mutig', 'tapfer', 'courage'], ['faul', 'träge', 'work'], ['teuer', 'kostspielig', 'price'],
    ['einfach', 'simpel', 'complexity'], ['Freund', 'Kumpel', 'relation'], ['gewinnen', 'siegen', 'game'], ['erlauben', 'gestatten', 'rule'],
    ['Gefahr', 'Risiko', 'danger'], ['Ziel', 'Absicht', 'goal'], ['Antwort', 'Erwiderung', 'reply'], ['Streit', 'Zank', 'conflict'],
    ['merkwürdig', 'seltsam', 'odd'], ['berühmt', 'bekannt', 'fame'], ['bekommen', 'erhalten', 'get'], ['helfen', 'unterstützen', 'help'],
    ['Regel', 'Vorschrift', 'law'], ['Hilfe', 'Beistand', 'help'], ['zornig', 'wütend', 'anger'], ['zeigen', 'vorführen', 'show'],
    ['sofort', 'unverzüglich', 'time'], ['manchmal', 'gelegentlich', 'freq'], ['Gaststätte', 'Lokal', 'food'], ['Abfall', 'Müll', 'waste'],
    ['Erfolg', 'Gelingen', 'game'], ['Gesicht', 'Antlitz', 'body'], ['Kleidung', 'Gewand', 'clothes'], ['Vorteil', 'Nutzen', 'merit'],
  ]),
  ...pairs(3, [
    ['spärlich', 'karg', 'abundance'], ['vage', 'unbestimmt', 'precision'], ['bescheiden', 'genügsam', 'pride'], ['flüchtig', 'vergänglich', 'duration'],
    ['Ursache', 'Grund', 'cause'], ['akzeptieren', 'billigen', 'decision'], ['eloquent', 'redegewandt', 'speech'], ['obsolet', 'veraltet', 'age'],
    ['pragmatisch', 'sachbezogen', 'approach'], ['ambivalent', 'zwiespältig', 'feeling'], ['Indiz', 'Anhaltspunkt', 'evidence'], ['marginal', 'geringfügig', 'amount'],
    ['evident', 'offenkundig', 'clarity'], ['Diskrepanz', 'Missverhältnis', 'difference'], ['lapidar', 'knapp', 'brevity'], ['Prämisse', 'Voraussetzung', 'logic'],
    ['akribisch', 'sorgfältig', 'care'], ['Fauxpas', 'Taktlosigkeit', 'manners'], ['opulent', 'üppig', 'luxury'], ['rigoros', 'unnachgiebig', 'strict'],
    ['Usus', 'Brauch', 'custom'], ['Konsens', 'Übereinstimmung', 'agreement'], ['Renommee', 'Ansehen', 'fame'], ['Ressentiment', 'Groll', 'anger'],
  ]),
];

/* ---------- Words for counting letters ---------- */

/** German words of different lengths (level 1 short, 3 long). */
export const LETTER_WORDS: Record<1 | 2 | 3, string[]> = {
  1: [
    'Hand', 'Haus', 'Hut', 'Ball', 'Baum', 'Nase', 'Rose', 'Sonne', 'Hase', 'Tasse', 'Ente', 'Esel', 'Insel', 'Kamm',
    'Mama', 'Papa', 'Oma', 'Opa', 'Affe', 'Kiste', 'Kerze', 'Lampe', 'Tisch', 'Stuhl', 'Bett', 'Brot', 'Butter', 'Milch',
    'Wolle', 'Welle', 'Teller', 'Mantel', 'Hose', 'Socke', 'Puppe', 'Tante', 'Onkel', 'Regen', 'Nebel', 'Tanne', 'Nonne',
    'Lilie', 'Melone', 'Ananas', 'Banane', 'Salat', 'Suppe', 'Torte', 'Kekse', 'Rabe', 'Robbe', 'Ratte', 'Kanne', 'Pfanne',
    'Gabel', 'Messer', 'Löffel', 'Kino', 'Zoo', 'Uhr', 'Auto', 'Bus', 'Zug', 'Rad', 'Boot', 'Moos', 'Saal', 'Haar', 'Meer',
  ],
  2: [
    'Erdbeere', 'Hängematte', 'Regenbogen', 'Schmetterling', 'Kartoffel', 'Tomatensalat', 'Bananenschale', 'Elefant',
    'Krokodil', 'Papagei', 'Schneemann', 'Sonnenblume', 'Butterbrot', 'Feuerwehr', 'Eisenbahn', 'Hausaufgabe', 'Lehrerin',
    'Gummistiefel', 'Erdnussbutter', 'Ananassaft', 'Kaffeetasse', 'Tannenbaum', 'Seepferdchen', 'Wassermelone',
    'Marmelade', 'Limonade', 'Schokolade', 'Bibliothek', 'Kindergarten', 'Teddybär', 'Pfannkuchen', 'Apfelstrudel',
    'Sommerferien', 'Rasenmäher', 'Mannschaft', 'Kommode', 'Pinnwand', 'Sessellift', 'Schiffsanker', 'Lesebrille',
    'Bananenbrot', 'Nussknacker', 'Zitronenpresse', 'Hammerhai', 'Ameisenhaufen', 'Hasenstall', 'Kellertreppe',
  ],
  3: [
    'Annahmestelle', 'Elektrizitätswerk', 'Ententeich', 'Ehepaar', 'Erdbebengebiet', 'Siebensachen', 'Rennrad',
    'Gesellschaftsspiel', 'Eisenbahnbrücke', 'Tannenzapfen', 'Stresssituation', 'Schifffahrt',
    'Kaffeefilter', 'Teeservice', 'Seeelefant', 'Alleinerziehende', 'Lesesessel', 'Essenseinladung', 'Nennenswert',
    'Regenrinne', 'Sonnenschirmständer', 'Lebensmittelgeschäft', 'Haselnussstrauch', 'Herrenhemden', 'Mittagessen',
    'Ostereiersuche', 'Feierabendbier', 'Gartenzaunlatte', 'Rotkehlchen', 'Wetterbericht', 'Ellenbogengesellschaft',
    'Telefonnummer', 'Abenteuerspielplatz', 'Kaninchenstall', 'Briefmarkensammlung', 'Bettdecke', 'Eierbecher',
    'Sessellehne', 'Bettenlager', 'Teekessel', 'Elementarteilchen', 'Erstsemester', 'Assistenzarzt', 'Ananasscheibe',
  ],
};
