import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createRng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import { ICONS } from '../data/icons.gen';
import { OBJECTS } from '../data/objects';
import { ANIMALS } from '../data/animals';
import { SYMBOL_GROUPS, SYMBOLS_MORE } from '../data/symbols';
import { COUNTRIES, CONTINENT, SIMILAR_FLAGS } from '../data/countries';
import { LETTER_WORDS, OPPOSITES, SYNONYMS, wordClass } from '../data/words';
import { MORSE } from '../lib/audio';
import { GAMES } from './registry';
import type { ChoiceGame, GameCtx, StreamGame, TimingGame } from './types';
import { BAND_SPACING, bandPool, bandVisible, blockMaze, findFour, makeBands, makeMaze, solveMaze } from './shapes';
import { digitSum, fromRoman, makeStatement, toRoman } from './math';
import { chooseLetterTask, countLetter } from './words';
import { comparePair, MIN_RATIO } from './geo';
import { chordName, intervalName, keyName, noteAbove, noteName, triad } from '../music/theory';

const LEVELS: Difficulty[] = [1, 2, 3];
const ctx = (seed: number, difficulty: Difficulty): GameCtx => ({ rng: createRng(seed), difficulty, intervalMs: 3000 });

describe('registry', () => {
  it('has unique ids and 42 games (37 tap, 5 choice)', () => {
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
    expect(GAMES.filter((g) => g.kind === 'choice')).toHaveLength(5);
    expect(GAMES).toHaveLength(42);
  });
});

describe('every tap game', () => {
  for (const g of GAMES.filter((x): x is StreamGame => x.kind === 'stream')) {
    for (const d of LEVELS) {
      it(`${g.name} (${d}) produces items; hits are honoured`, () => {
        const inst = g.create(ctx(d * 31 + g.id.length, d));
        let honoured = 0;
        for (let i = 0; i < 150; i++) {
          const want = i % 3 === 0;
          const item = inst.next(want);
          expect(item.view).toBeDefined();
          if (item.windows) {
            expect(item.windows.length).toBeGreaterThan(0);
            for (const [a, b] of item.windows) expect(b).toBeGreaterThan(a);
            expect(item.durationMs).toBeGreaterThan(0);
          } else if (item.hit === want) honoured++;
          if (i % 5 === 4) inst.reset?.();
        }
        // Games with a natural flow (dice, bigger number, bands, plus/minus, four in a row) can't always honour the wish
        if (!['dice', 'bigger', 'bands', 'plusminus', 'fourrow'].includes(g.id)) expect(honoured).toBe(150);
      });
    }
  }
});

describe('every choice game', () => {
  for (const g of GAMES.filter((x): x is ChoiceGame => x.kind === 'choice')) {
    for (const d of LEVELS) {
      it(`${g.name} (${d}) has the right number of distinct options and a valid answer`, () => {
        const inst = g.create(ctx(d + 100, d));
        const n = [0, 2, 4, 6][d];
        for (let i = 0; i < 80; i++) {
          const item = inst.next(n);
          expect(item.options).toHaveLength(n);
          expect(item.correct).toBeGreaterThanOrEqual(0);
          expect(item.correct).toBeLessThan(n);
          const keys = item.options.map((o) => o.label ?? o.color);
          expect(new Set(keys).size).toBe(n);
        }
      });
    }
  }
});

describe('every timing game', () => {
  for (const g of GAMES.filter((x): x is TimingGame => x.kind === 'timing')) {
    for (const d of LEVELS) {
      it(`${g.name} (${d}) has a positive event time`, () => {
        const inst = g.create(ctx(d, d));
        for (let i = 0; i < 30; i++) {
          const r = inst.next();
          expect(r.eventAt).toBeGreaterThan(1000);
          expect(r.tailMs).toBeGreaterThanOrEqual(1000);
        }
      });
    }
  }
});

describe('content checks', () => {
  it('math statements are true exactly when marked so', () => {
    const rng = createRng(4);
    for (const d of LEVELS)
      for (let i = 0; i < 400; i++) {
        const truth = i % 2 === 0;
        const s = makeStatement(rng, d, truth);
        expect(s.truth).toBe(truth);
        const m = /^(\d+) ([+−·:]) (\d+) = (\d+)$/.exec(s.text);
        if (m) {
          const [a, b, c] = [Number(m[1]), Number(m[3]), Number(m[4])];
          const r = m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '·' ? a * b : a / b;
          expect(r === c).toBe(truth);
        }
      }
  });

  it('digit sum is taken once', () => {
    expect(digitSum(58)).toBe(13);
    expect(digitSum(1234)).toBe(10);
  });

  it('roman numerals round-trip', () => {
    for (let n = 1; n <= 3999; n++) expect(fromRoman(toRoman(n))).toBe(n);
    expect(toRoman(1994)).toBe('MCMXCIV');
    expect(fromRoman('IIII')).toBeNull();
  });

  it('mazes: perfect maze has a path, blocked maze has none', () => {
    const rng = createRng(7);
    for (const n of [7, 10, 13]) {
      for (let i = 0; i < 30; i++) {
        const m = makeMaze(rng, n);
        expect(solveMaze(m)).not.toBeNull();
        expect(solveMaze(blockMaze(rng, m))).toBeNull();
      }
    }
  });

  it('bands: every round has a match (never runs endlessly)', () => {
    const rng = createRng(21);
    for (const d of LEVELS)
      for (const speed of [0.09, 0.13, 0.18])
        for (let k = 0; k < 150; k++) {
          const { window } = makeBands(rng, bandPool(rng, d), BAND_SPACING, speed, rng.int(1500, 5000));
          expect(Number.isFinite(window[1])).toBe(true);
        }
  });

  it('bands: same symbol visible on both bands in the window, never twice on one band', () => {
    const rng = createRng(8);
    for (const d of LEVELS) {
      for (let k = 0; k < 20; k++) {
        const pool = bandPool(rng, d);
        const speed = 0.13;
        const spacing = BAND_SPACING;
        const { band1, band2, offset, window } = makeBands(rng, pool, spacing, speed, 9000);
        expect(window[0]).toBeGreaterThanOrEqual(5000);
        expect(Number.isFinite(window[1])).toBe(true);
        const mid = (window[0] + window[1]) / 2;
        const visible = (band: string[], off: number, t: number) =>
          band.filter((_, i) => {
            const [a, b] = bandVisible(i, spacing, speed, off);
            return t >= a && t <= b;
          });
        const v1 = visible(band1, 0, mid);
        const v2 = visible(band2, offset, mid);
        expect(v1.some((s) => v2.includes(s))).toBe(true);
        // Before the window, no common symbol
        for (let t = 0; t < window[0] - 1; t += 50) {
          const a = visible(band1, 0, t);
          const b = visible(band2, offset, t);
          expect(a.some((s) => b.includes(s))).toBe(false);
          expect(new Set(a).size).toBe(a.length);
          expect(new Set(b).size).toBe(b.length);
        }
      }
    }
  });

  it('letters: task is solvable and counting works', () => {
    expect(countLetter('Erdbeere', 'E', true)).toBe(4);
    expect(countLetter('Erdbeere', 'E', false)).toBe(1);
    const rng = createRng(3);
    for (const d of LEVELS) for (let i = 0; i < 20; i++) expect(chooseLetterTask(rng, LETTER_WORDS[d], [0, 2, 3, 4][d])).toBeDefined();
  });

  it('population/area pairs keep the minimum ratio', () => {
    const rng = createRng(11);
    for (const d of LEVELS)
      for (const key of ['pop', 'area'] as const)
        for (let i = 0; i < 100; i++) {
          const [a, b] = comparePair(rng, COUNTRIES.filter((c) => c.level <= d), key, d);
          expect(Math.max(a[key], b[key]) / Math.min(a[key], b[key])).toBeGreaterThanOrEqual(MIN_RATIO[d]);
        }
  });
});

describe('four in a row', () => {
  it('hit exactly when a line of 4 exists; one disc per step; hits do come', () => {
    const g = GAMES.find((x) => x.id === 'fourrow') as StreamGame;
    for (const d of LEVELS) {
      const inst = g.create(ctx(5, d));
      let hits = 0;
      for (let i = 0; i < 400; i++) {
        const it = inst.next(i % 3 === 0);
        const v = it.view as { size: number; cells: number[] };
        expect(it.hit).toBe(findFour(v.cells, v.size) !== null);
        if (it.hit) {
          hits++;
          inst.reset?.();
        }
      }
      expect(hits).toBeGreaterThan(30);
    }
  });
});

describe('double', () => {
  it('hit exactly when a symbol is shown twice; only one slot changes per step', () => {
    const g = GAMES.find((x) => x.id === 'double') as StreamGame;
    for (const d of LEVELS) {
      const inst = g.create(ctx(17, d));
      let prev: string[] | null = null;
      for (let i = 0; i < 300; i++) {
        const want = i % 4 === 3;
        const v = inst.next(want).view as { slots: string[] };
        expect(v.slots).toHaveLength([0, 4, 6, 8][d]);
        expect(new Set(v.slots).size < v.slots.length).toBe(want);
        if (prev) expect(v.slots.filter((s, k) => s !== prev![k]).length).toBeLessThanOrEqual(1);
        prev = v.slots;
        if (want) {
          inst.reset?.();
          prev = null;
        }
      }
    }
  });
});

describe('data', () => {
  it('word pairs: both words of the same class, wrong pairs too', () => {
    for (const p of [...OPPOSITES, ...SYNONYMS]) expect(wordClass(p.a), `${p.a} – ${p.b}`).toBe(wordClass(p.b));
    for (const id of ['opposite', 'synonym']) {
      const g = GAMES.find((x) => x.id === id) as StreamGame;
      for (const d of LEVELS) {
        const inst = g.create(ctx(3, d));
        for (let i = 0; i < 200; i++) {
          const v = inst.next(false).view as { a: string; b: string };
          expect(wordClass(v.a), `${v.a} – ${v.b}`).toBe(wordClass(v.b));
        }
      }
    }
  });

  it('every country has a continent', () => {
    for (const c of COUNTRIES) expect(CONTINENT[c.code], c.code).toBeDefined();
    expect(Object.keys(CONTINENT)).toHaveLength(COUNTRIES.length);
  });

  it('every icon used by data exists', () => {
    const names = [...OBJECTS.map((o) => o.icon), ...ANIMALS.map((a) => a.icon), ...SYMBOLS_MORE, ...SYMBOL_GROUPS.flat()];
    for (const n of names) expect(ICONS[n], n).toBeDefined();
  });

  it('object words and country codes are unique, every flag file exists', () => {
    expect(new Set(OBJECTS.map((o) => o.word)).size).toBe(OBJECTS.length);
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) expect(existsSync(new URL(`../../public/flags/${c.code}.svg`, import.meta.url)), c.code).toBe(true);
    for (const g of SIMILAR_FLAGS) for (const code of g) expect(COUNTRIES.some((c) => c.code === code) || code === 'bo', code).toBe(true);
  });

  it('capitals are unique per country', () => {
    const caps = COUNTRIES.filter((c) => c.capital).map((c) => c.capital);
    expect(new Set(caps).size).toBe(caps.length);
  });

  it('word pairs have no duplicates', () => {
    for (const list of [OPPOSITES, SYNONYMS]) {
      const keys = list.map((p) => `${p.a}|${p.b}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('morse table has all letters', () => {
    expect(Object.keys(MORSE)).toHaveLength(26);
  });
});

describe('music theory', () => {
  it('German note names', () => {
    expect(noteName({ letter: 6, acc: 0 })).toBe('H');
    expect(noteName({ letter: 6, acc: -1 })).toBe('B');
    expect(noteName({ letter: 2, acc: -1 })).toBe('Es');
    expect(noteName({ letter: 5, acc: -1 })).toBe('As');
    expect(noteName({ letter: 3, acc: 1 })).toBe('Fis');
  });
  it('intervals and chords', () => {
    expect(intervalName(3, 3)).toBe('kleine Terz');
    expect(intervalName(5, 7)).toBe('reine Quinte');
    expect(intervalName(4, 6)).toBe('übermäßige Quarte');
    const es = { letter: 2, acc: -1, octave: 4 };
    expect(triad(es, false)!.map(noteName)).toEqual(['Es', 'G', 'B']);
    expect(chordName(es, false)).toBe('Es-Dur');
    expect(chordName({ letter: 0, acc: 0 }, true)).toBe('c-Moll');
    expect(noteAbove({ letter: 0, acc: 0, octave: 4 }, 3, 3)).toEqual({ letter: 2, acc: -1, octave: 4 });
  });
  it('key names', () => {
    expect(keyName(2, false)).toBe('D-Dur');
    expect(keyName(-3, true)).toBe('c-Moll');
    expect(keyName(5, false)).toBe('H-Dur');
  });
});
