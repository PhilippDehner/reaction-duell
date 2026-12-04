/** Minimal music theory with German note names. */

export interface Note {
  /** 0 = C … 6 = H */
  letter: number;
  /** −1 flat, 0 natural, +1 sharp */
  acc: number;
  /** Scientific octave (c' = 4) */
  octave: number;
}

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];

/** Diatonic step number (C0 = 0) */
export function step(n: Note): number {
  return n.octave * 7 + n.letter;
}

/** Semitone number (C0 = 0) */
export function semis(n: Note): number {
  return n.octave * 12 + LETTER_PC[n.letter] + n.acc;
}

export function fromStep(s: number, acc = 0): Note {
  return { letter: ((s % 7) + 7) % 7, acc, octave: Math.floor(s / 7) };
}

/** German name: C, Cis, Des, Es, As, H, B, … */
export function noteName(n: { letter: number; acc: number }): string {
  const l = LETTERS[n.letter];
  if (n.acc === 0) return l;
  if (n.acc === 1) return l === 'H' ? 'His' : l + 'is';
  if (n.acc === 2) return (l === 'H' ? 'His' : l + 'is') + 'is';
  if (n.acc === -1) {
    if (l === 'H') return 'B';
    if (l === 'E') return 'Es';
    if (l === 'A') return 'As';
    return l + 'es';
  }
  return noteName({ letter: n.letter, acc: -1 }) + 'es';
}

/** Note `generic` steps above `base` with the given number of semitones (null if not spellable with −1…+1). */
export function noteAbove(base: Note, generic: number, semitones: number): Note | null {
  const s = step(base) + generic - 1;
  const n = fromStep(s);
  const acc = semis(base) + semitones - semis(n);
  if (acc < -1 || acc > 1) return null;
  return { ...n, acc };
}

/* ---------- Intervals ---------- */

export const GENERIC_NAMES = ['Prime', 'Sekunde', 'Terz', 'Quarte', 'Quinte', 'Sexte', 'Septime', 'Oktave'];

const PERFECT: Record<number, number> = { 1: 0, 4: 5, 5: 7, 8: 12 };
const MAJOR: Record<number, number> = { 2: 2, 3: 4, 6: 9, 7: 11 };

/** Full interval name, e.g. "kleine Terz", "reine Quinte", "übermäßige Quarte". */
export function intervalName(generic: number, semitones: number): string | null {
  const g = GENERIC_NAMES[generic - 1];
  if (generic in PERFECT) {
    const d = semitones - PERFECT[generic];
    if (d === 0) return `reine ${g}`;
    if (d === 1) return `übermäßige ${g}`;
    if (d === -1) return `verminderte ${g}`;
    return null;
  }
  const d = semitones - MAJOR[generic];
  if (d === 0) return `große ${g}`;
  if (d === -1) return `kleine ${g}`;
  if (d === 1) return `übermäßige ${g}`;
  if (d === -2) return `verminderte ${g}`;
  return null;
}

/** Interval qualities used on "schwer": [generic, semitones] */
export const COMMON_INTERVALS: [number, number][] = [
  [2, 1], [2, 2], [3, 3], [3, 4], [4, 5], [4, 6], [5, 6], [5, 7], [6, 8], [6, 9], [7, 10], [7, 11], [8, 12],
];

/* ---------- Keys ---------- */

export interface KeyDef {
  /** Number of accidentals: positive = sharps, negative = flats */
  sig: number;
  name: string;
  minor: boolean;
}

const MAJOR_KEYS: Record<number, string> = {
  0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'H', 6: 'Fis', 7: 'Cis',
  [-1]: 'F', [-2]: 'B', [-3]: 'Es', [-4]: 'As', [-5]: 'Des', [-6]: 'Ges', [-7]: 'Ces',
};
const MINOR_KEYS: Record<number, string> = {
  0: 'a', 1: 'e', 2: 'h', 3: 'fis', 4: 'cis', 5: 'gis', 6: 'dis', 7: 'ais',
  [-1]: 'd', [-2]: 'g', [-3]: 'c', [-4]: 'f', [-5]: 'b', [-6]: 'es', [-7]: 'as',
};

export function keyName(sig: number, minor: boolean): string {
  return minor ? `${MINOR_KEYS[sig]}-Moll` : `${MAJOR_KEYS[sig]}-Dur`;
}

export function allKeys(maxAcc: number, withMinor: boolean): KeyDef[] {
  const keys: KeyDef[] = [];
  for (let sig = -maxAcc; sig <= maxAcc; sig++) {
    keys.push({ sig, name: keyName(sig, false), minor: false });
    if (withMinor) keys.push({ sig, name: keyName(sig, true), minor: true });
  }
  return keys;
}

/* ---------- Chords ---------- */

/** Major/minor triads on roots that are common key names. */
export const CHORD_ROOTS: { letter: number; acc: number }[] = [
  { letter: 0, acc: 0 }, { letter: 1, acc: 0 }, { letter: 2, acc: 0 }, { letter: 3, acc: 0 }, { letter: 4, acc: 0 },
  { letter: 5, acc: 0 }, { letter: 6, acc: 0 }, { letter: 1, acc: -1 }, { letter: 2, acc: -1 }, { letter: 4, acc: -1 },
  { letter: 5, acc: -1 }, { letter: 6, acc: -1 }, { letter: 3, acc: 1 }, { letter: 0, acc: 1 },
];

export function triad(root: Note, minor: boolean): Note[] | null {
  const third = noteAbove(root, 3, minor ? 3 : 4);
  const fifth = noteAbove(root, 5, 7);
  return third && fifth ? [root, third, fifth] : null;
}

export function chordName(root: { letter: number; acc: number }, minor: boolean): string {
  const n = noteName(root);
  return minor ? `${n.toLowerCase()}-Moll` : `${n}-Dur`;
}
