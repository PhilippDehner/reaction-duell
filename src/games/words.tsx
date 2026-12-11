import type { Rng } from '../lib/rng';
import { pickFresh } from '../lib/seen';
import Icon from '../components/Icon';
import { OBJECTS } from '../data/objects';
import { LETTER_WORDS, OPPOSITES, SYNONYMS, wordClass, type WordPair } from '../data/words';
import type { StreamGame } from './types';
import { Big, Center, Task } from './parts';

/* ---------- Word – picture ---------- */

export const wordImage: StreamGame<{ word: string; icon: string }> = {
  kind: 'stream',
  id: 'wordimage',
  name: 'Wort-Bild',
  category: 'words',
  rules: 'Ein Bild und ein Wort. Tippt, wenn beide zusammenpassen.',
  create({ rng, difficulty }) {
    const items = OBJECTS.filter((o) => o.level <= difficulty);
    return {
      next(wantHit) {
        const obj = pickFresh('wordimage', rng, items, (o) => o.word);
        if (wantHit) return { view: { word: obj.word, icon: obj.icon }, hit: true };
        const similar = items.filter((o) => o !== obj && o.group && o.group === obj.group);
        const other = difficulty === 3 && similar.length > 0 && rng.chance(0.75) ? rng.pick(similar) : rng.pick(items.filter((o) => o !== obj));
        return { view: { word: other.word, icon: obj.icon }, hit: false, explain: `Das Bild zeigt: ${obj.word}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={4}>
        <Icon name={view.icon} size="44cqmin" />
        <Big size={view.word.length > 12 ? 8 : 11}>{view.word}</Big>
      </Center>
    );
  },
};

/* ---------- Letters ---------- */

export function countLetter(word: string, letter: string, caseInsensitive: boolean): number {
  const w = caseInsensitive ? word.toUpperCase() : word;
  return [...w].filter((c) => c === letter).length;
}

/** Chooses letter and count so that enough words match and enough don't. */
export function chooseLetterTask(rng: Rng, words: string[], maxCount: number): { letter: string; n: number } {
  const options: { letter: string; n: number }[] = [];
  for (const letter of 'ABDEFGHIKLMNOPRSTUZ') {
    for (let n = 1; n <= maxCount; n++) {
      const hits = words.filter((w) => countLetter(w, letter, true) === n).length;
      const near = words.filter((w) => {
        const c = countLetter(w, letter, true);
        return c !== n && c > 0;
      }).length;
      if (hits >= 3 && near >= 3) options.push({ letter, n });
    }
  }
  return rng.pick(options);
}

export const letters: StreamGame<{ task: string; word: string }> = {
  kind: 'stream',
  id: 'letters',
  name: 'Buchstaben',
  category: 'words',
  reading: true,
  rules: 'Oben steht eine Vorgabe wie „3× H“. Tippt, wenn das Wort den Buchstaben genau so oft enthält. Nach jedem Tipp kommt eine neue Vorgabe.',
  create({ rng, difficulty }) {
    const words = LETTER_WORDS[difficulty];
    let task = '';
    let letter = '';
    let n = 0;
    let hits: string[] = [];
    let misses: string[] = [];
    let near: string[] = [];
    // New task (e.g. "3× H") at the start and after every tap or missed hit
    const newTask = () => {
      let next: { letter: string; n: number };
      do next = chooseLetterTask(rng, words, [0, 2, 3, 4][difficulty]);
      while (`${next.n}× ${next.letter}` === task && rng.chance(0.9));
      ({ letter, n } = next);
      task = `${n}× ${letter}`;
      hits = words.filter((w) => countLetter(w, letter, true) === n);
      misses = words.filter((w) => countLetter(w, letter, true) !== n);
      // Misses that contain the letter (but a different number of times) are more interesting
      near = misses.filter((w) => countLetter(w, letter, true) > 0);
    };
    newTask();
    return {
      next(wantHit) {
        const pool = wantHit ? hits : rng.chance(0.7) && near.length ? near : misses;
        const word = pickFresh('letters', rng, pool, (w) => w);
        const shown = difficulty === 3 ? word : word.toUpperCase();
        const c = countLetter(word, letter, true);
        return { view: { task, word: shown }, hit: c === n, explain: `${c}× ${letter}` };
      },
      reset: newTask,
    };
  },
  View({ view }) {
    return (
      <Center gap={5}>
        <Task>{view.task}</Task>
        <Big size={view.word.length > 14 ? 7 : view.word.length > 9 ? 9.5 : 13}>{view.word}</Big>
      </Center>
    );
  },
};

/* ---------- Alphabetical order ---------- */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const alphabet: StreamGame<{ letters: string[] }> = {
  kind: 'stream',
  id: 'alphabet',
  name: 'Alphabet',
  category: 'words',
  rules: 'Buchstaben stehen nebeneinander. Tippt, wenn sie in der Reihenfolge des Alphabets stehen (A links).',
  create({ rng, difficulty }) {
    const n = [0, 2, 4, 6][difficulty];
    return {
      next(wantHit) {
        // Hard: letters from a narrow part of the alphabet (e.g. M N P R S T)
        const from = difficulty === 3 ? rng.int(0, ALPHABET.length - 10) : 0;
        const pool = difficulty === 3 ? ALPHABET.slice(from, from + 10) : ALPHABET;
        const sorted = rng.sample(pool, n).sort();
        let letters = sorted;
        if (!wantHit) {
          do letters = rng.shuffle(sorted);
          while (letters.every((l, i) => l === sorted[i]));
          // Medium and hard: often only two neighbours swapped
          if (difficulty >= 2 && rng.chance(0.6)) {
            const i = rng.int(0, n - 2);
            letters = sorted.slice();
            [letters[i], letters[i + 1]] = [letters[i + 1], letters[i]];
          }
        }
        return { view: { letters }, hit: wantHit, explain: wantHit ? undefined : `Richtig: ${sorted.join(' ')}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={view.letters.length > 4 ? 17 : 24} style={{ letterSpacing: '0.25em' }}>
          {view.letters.join('')}
        </Big>
      </Center>
    );
  },
};

/* ---------- Opposites / synonyms ---------- */

function pairGame(id: string, name: string, list: WordPair[], rules: string): StreamGame<{ a: string; b: string }> {
  return {
    kind: 'stream',
    id,
    name,
    category: 'words',
    reading: 'hard',
    rules,
    create({ rng, difficulty }) {
      const pool = list.filter((p) => (difficulty === 3 ? p.level >= 2 : p.level <= difficulty));
      const all = list.filter((p) => p.level <= difficulty);
      return {
        next(wantHit) {
          const p = pickFresh(id, rng, pool, (x) => x.a + x.b);
          if (wantHit) {
            const [a, b] = rng.chance(0.5) ? [p.a, p.b] : [p.b, p.a];
            return { view: { a, b }, hit: true };
          }
          // Wrong partner of the same word class (noun with noun, adjective with adjective …)
          const q = rng.pick(all.filter((x) => x.topic !== p.topic && wordClass(x.a) === wordClass(p.a)));
          const a = rng.chance(0.5) ? p.a : p.b;
          const b = rng.chance(0.5) ? q.a : q.b;
          return { view: rng.chance(0.5) ? { a, b } : { a: b, b: a }, hit: false, explain: `${p.a} – ${p.b}` };
        },
      };
    },
    View({ view }) {
      const size = Math.max(view.a.length, view.b.length) > 11 ? 8.5 : 11;
      return (
        <Center gap={4}>
          <Big size={size}>{view.a}</Big>
          <Big size={size * 0.6} style={{ opacity: 0.5 }}>
            ·
          </Big>
          <Big size={size}>{view.b}</Big>
        </Center>
      );
    },
  };
}

export const opposite = pairGame(
  'opposite',
  'Gegenteil',
  OPPOSITES,
  'Zwei Wörter erscheinen. Tippt, wenn sie Gegenteile sind (z. B. heiß – kalt).',
);

export const synonym = pairGame(
  'synonym',
  'Synonym',
  SYNONYMS,
  'Zwei Wörter erscheinen. Tippt, wenn sie dasselbe bedeuten (z. B. schnell – rasch).',
);

