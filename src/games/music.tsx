import type { Rng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import { pickFresh } from '../lib/seen';
import { MORSE, morseTiming, morseVibration, playAnimal, playMorse, preloadAnimals, ANIMAL_LENGTH } from '../lib/audio';
import { vibrate } from '../lib/device';
import Icon from '../components/Icon';
import Staff, { type Clef } from '../music/Staff';
import {
  allKeys, CHORD_ROOTS, chordName, COMMON_INTERVALS, fromStep, GENERIC_NAMES, intervalName, noteAbove, noteName,
  triad, type Note,
} from '../music/theory';
import { ANIMALS } from '../data/animals';
import type { StreamGame } from './types';
import { Big, Center } from './parts';

/* ---------- Note reading ---------- */

export interface NoteTask {
  clef: Clef;
  notes: Note[];
  name: string;
}

/** Steps of the lowest and highest note per clef (up to 1 ledger line). */
const RANGE: Record<Clef, [number, number]> = { treble: [4 * 7 + 0, 5 * 7 + 5], bass: [2 * 7 + 2, 3 * 7 + 4] };
/** Single notes on "schwer": up to 3 ledger lines */
const RANGE_HARD: Record<Clef, [number, number]> = { treble: [3 * 7 + 3, 6 * 7 + 2], bass: [1 * 7 + 5, 4 * 7 + 4] };

/** Single notes avoid Eis, His, Fes, Ces. */
function plainAcc(rng: Rng, letter: number): number {
  const opts = [0];
  if (letter !== 2 && letter !== 6) opts.push(1);
  if (letter !== 0 && letter !== 3) opts.push(-1);
  return rng.pick(opts);
}

export function noteTask(rng: Rng, d: Difficulty): NoteTask {
  const clef: Clef = d === 1 ? 'treble' : rng.pick(['treble', 'bass'] as const);
  if (d === 3 && rng.chance(0.5)) {
    const root = rng.pick(CHORD_ROOTS);
    const minor = rng.chance(0.5);
    const [lo] = RANGE[clef];
    const base = fromStep(lo + 2 + ((root.letter - ((lo + 2) % 7) + 7) % 7), root.acc);
    const notes = triad(base, minor) ?? [base];
    return { clef, notes, name: chordName(root, minor) };
  }
  const [lo, hi] = (d === 3 ? RANGE_HARD : RANGE)[clef];
  const s = rng.int(lo, hi);
  const n = fromStep(s);
  n.acc = d === 1 ? 0 : plainAcc(rng, n.letter) * (rng.chance(0.5) ? 1 : 0);
  return { clef, notes: [n], name: noteName(n) };
}

/** A wrong name for a note task (a neighbour or a confusable name). */
export function wrongNoteName(rng: Rng, task: NoteTask, d: Difficulty): string {
  for (;;) {
    let name: string;
    if (task.notes.length > 1) {
      const root = rng.pick(CHORD_ROOTS);
      name = chordName(root, rng.chance(0.5));
    } else {
      const n = task.notes[0];
      const letter = (n.letter + rng.pick([1, -1, 2, -2]) + 7) % 7;
      name = noteName({ letter, acc: d === 1 ? 0 : rng.chance(0.4) ? plainAcc(rng, letter) : 0 });
      if (d >= 2 && rng.chance(0.3)) name = noteName({ letter: n.letter, acc: n.acc === 0 ? plainAcc(rng, n.letter) : 0 });
    }
    if (name !== task.name) return name;
  }
}

export const noteReading: StreamGame<{ task: NoteTask; name: string }> = {
  kind: 'stream',
  id: 'notes',
  name: 'Notenlesen',
  category: 'music',
  reading: 'hard',
  rules: 'Eine Note (oder ein Akkord) und ein Name. Tippt, wenn der Name stimmt. Deutsche Notennamen: H statt B, B ist das erniedrigte H.',
  create({ rng, difficulty }) {
    return {
      next(wantHit) {
        const task = noteTask(rng, difficulty);
        return {
          view: { task, name: wantHit ? task.name : wrongNoteName(rng, task, difficulty) },
          hit: wantHit,
          explain: `Richtig: ${task.name}`,
        };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={3}>
        <div className="g-staff">
          <Staff clef={view.task.clef} groups={[view.task.notes]} />
        </div>
        <Big size={13}>{view.name}</Big>
      </Center>
    );
  },
};

/* ---------- Interval ---------- */

interface IntervalTask {
  notes: [Note, Note];
  name: string;
  generic: number;
  semitones: number;
}

function intervalTask(rng: Rng, d: Difficulty): IntervalTask {
  for (;;) {
    let generic: number;
    let semitones: number;
    if (d === 3) {
      [generic, semitones] = rng.pick(COMMON_INTERVALS);
    } else {
      generic = d === 1 ? rng.pick([3, 5, 8]) : rng.int(2, 8);
      semitones = -1;
    }
    const s = rng.int(4 * 7, 4 * 7 + 6);
    const base = fromStep(s, d === 3 ? plainAcc(rng, s % 7) * (rng.chance(0.4) ? 1 : 0) : 0);
    let top: Note | null;
    if (semitones < 0) {
      top = fromStep(s + generic - 1);
      const semi = (top.octave * 12 + [0, 2, 4, 5, 7, 9, 11][top.letter]) - (base.octave * 12 + [0, 2, 4, 5, 7, 9, 11][base.letter]);
      semitones = semi;
    } else {
      top = noteAbove(base, generic, semitones);
    }
    if (!top) continue;
    const name = d === 3 ? intervalName(generic, semitones) : GENERIC_NAMES[generic - 1];
    if (!name) continue;
    return { notes: [base, top], name, generic, semitones };
  }
}

function wrongIntervalName(rng: Rng, task: IntervalTask, d: Difficulty): string {
  if (d === 1) return rng.pick(['Terz', 'Quinte', 'Oktave'].filter((n) => n !== task.name));
  if (d === 2) {
    const options = [2, 3, 4, 5, 6, 7, 8].filter((g) => g !== task.generic);
    const near = options.filter((g) => Math.abs(g - task.generic) <= 2);
    return GENERIC_NAMES[rng.pick(rng.chance(0.7) ? near : options) - 1];
  }
  for (;;) {
    const [g, s] = rng.chance(0.5) ? [task.generic, task.semitones + rng.pick([-1, 1])] : rng.pick(COMMON_INTERVALS);
    const n = intervalName(g, s);
    if (n && n !== task.name) return n;
  }
}

export const interval: StreamGame<{ task: IntervalTask; name: string }> = {
  kind: 'stream',
  id: 'interval',
  name: 'Intervall',
  category: 'music',
  rules: 'Zwei Noten und ein Intervallname. Tippt, wenn der Name zum Abstand der Noten passt.',
  create({ rng, difficulty }) {
    return {
      next(wantHit) {
        const task = intervalTask(rng, difficulty);
        return { view: { task, name: wantHit ? task.name : wrongIntervalName(rng, task, difficulty) }, hit: wantHit, explain: `Richtig: ${task.name}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={3}>
        <div className="g-staff">
          <Staff groups={[[view.task.notes[0]], [view.task.notes[1]]]} />
        </div>
        <Big size={view.name.length > 14 ? 8 : 11}>{view.name}</Big>
      </Center>
    );
  },
};

/* ---------- Key ---------- */

export const keySignature: StreamGame<{ sig: number; name: string }> = {
  kind: 'stream',
  id: 'key',
  name: 'Tonart',
  category: 'music',
  rules: 'Eine Vorzeichnung und eine Tonart. Tippt, wenn beide zusammenpassen (Dur groß, Moll klein geschrieben).',
  create({ rng, difficulty }) {
    const keys = allKeys([0, 2, 4, 7][difficulty], difficulty >= 2);
    return {
      next(wantHit) {
        const k = pickFresh('key', rng, keys, (x) => x.name);
        if (wantHit) return { view: { sig: k.sig, name: k.name }, hit: true };
        const near = keys.filter((x) => x !== k && (Math.abs(x.sig - k.sig) <= 1 || x.sig === -k.sig));
        const other = rng.pick(near.length && rng.chance(0.7) ? near : keys.filter((x) => x !== k));
        return { view: { sig: k.sig, name: other.name }, hit: false, explain: `Richtig: ${keys.filter((x) => x.sig === k.sig).map((x) => x.name).join(' / ')}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={3}>
        <div className="g-staff">
          <Staff keySig={view.sig} />
        </div>
        <Big size={12}>{view.name}</Big>
      </Center>
    );
  },
};

/* ---------- Animal sound ---------- */

export const animalSound: StreamGame<{ icon: string; name: string }> = {
  kind: 'stream',
  id: 'animal',
  name: 'Tierlaut',
  category: 'music',
  needs: 'sound',
  rules: 'Ein Tierbild erscheint und ein Tierlaut ertönt. Tippt, wenn Bild und Laut zusammenpassen.',
  create({ rng, difficulty, intervalMs }) {
    const list = ANIMALS.filter((a) => a.level <= difficulty);
    preloadAnimals();
    return {
      next(wantHit) {
        const shown = pickFresh('animal', rng, list, (a) => a.id);
        let sound = shown;
        if (!wantHit) {
          const sim = list.filter((a) => shown.similar.includes(a.id));
          sound = difficulty === 3 && sim.length && rng.chance(0.7) ? rng.pick(sim) : rng.pick(list.filter((a) => a !== shown));
        }
        return {
          view: { icon: shown.icon, name: shown.name },
          hit: wantHit,
          durationMs: ANIMAL_LENGTH[sound.id] + intervalMs,
          explain: wantHit ? undefined : `Das war: ${sound.name}`,
          effect: () => {
            playAnimal(sound.id);
          },
        };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={3}>
        <Icon name={view.icon} size="50cqmin" />
        <Big size={9}>{view.name}</Big>
      </Center>
    );
  },
};

/* ---------- Morse ---------- */

const SIMILAR_MORSE: string[][] = [['U', 'V', 'H', 'S'], ['A', 'R', 'L', 'W', 'P'], ['N', 'D', 'B', 'K'], ['G', 'Z', 'Q'], ['I', 'S', 'H'], ['M', 'O', 'G'], ['F', 'L', 'U']];

export function morseLetters(d: Difficulty): string[] {
  const all = Object.keys(MORSE);
  return d === 1 ? all.filter((l) => MORSE[l].length <= 3) : all;
}

function morseGame(id: string, name: string, mode: 'sound' | 'vibration'): StreamGame<{ letter: string; code: string }> {
  return {
    kind: 'stream',
    id,
    name,
    category: 'music',
    needs: mode,
    long: false,
    rules:
      mode === 'sound'
        ? 'Ein Morsecode steht da (Punkte und Striche). Dann ertönt ein Morsezeichen. Tippt, wenn es zum angezeigten Code passt.'
        : 'Ein Morsecode steht da (Punkte und Striche). Dann vibriert das Gerät ein Morsezeichen. Tippt, wenn es zum angezeigten Code passt.',
    create({ rng, difficulty, intervalMs }) {
      const letters = morseLetters(difficulty);
      // Dot length in ms per difficulty (sound: about 10, 15 and 24 words per minute)
      const unit = mode === 'vibration' ? [0, 140, 100, 65][difficulty] : [0, 120, 80, 50][difficulty];
      return {
        next(wantHit) {
          const letter = pickFresh(id, rng, letters, (l) => l);
          let played = letter;
          if (!wantHit) {
            const sim = (SIMILAR_MORSE.find((g) => g.includes(letter)) ?? []).filter((l) => l !== letter && letters.includes(l));
            played = difficulty === 3 && sim.length && rng.chance(0.75) ? rng.pick(sim) : rng.pick(letters.filter((l) => l !== letter));
          }
          const code = MORSE[played];
          const total = morseTiming(code, unit).total;
          const delay = 700;
          return {
            view: { letter, code: MORSE[letter] },
            hit: wantHit,
            durationMs: delay + total + intervalMs,
            explain: wantHit ? undefined : `Gespielt: ${played} ${pretty(code)}`,
            effect: () => {
              const timer = setTimeout(() => (mode === 'sound' ? playMorse(code, unit) : vibrate(morseVibration(code, unit))), delay);
              return () => clearTimeout(timer);
            },
          };
        },
      };
    },
    View({ view }) {
      return (
        <Center gap={3}>
          <Big size={22} style={{ letterSpacing: '0.15em', fontWeight: 900 }}>
            {pretty(view.code)}
          </Big>
          <Big size={7} style={{ opacity: 0.6 }}>
            {view.letter}
          </Big>
        </Center>
      );
    },
  };
}

function pretty(code: string): string {
  return code.replace(/\./g, '•').replace(/-/g, '−');
}

export const morseSound = morseGame('morse', 'Morse (Ton)', 'sound');
export const morseVibrate = morseGame('morsevib', 'Morse (Vibration)', 'vibration');
