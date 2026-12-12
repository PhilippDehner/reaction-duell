import { useEffect, useMemo, useState } from 'react';
import type { Rng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import Icon from '../components/Icon';
import { SYMBOL_COLORS, SYMBOL_GROUPS, SYMBOLS_EASY, SYMBOLS_MORE } from '../data/symbols';
import type { StreamGame } from './types';
import { Center, Die } from './parts';

/* ---------- Colors ---------- */

export interface NamedColor {
  name: string;
  hex: string;
}

export const COLORS: NamedColor[] = [
  { name: 'Rot', hex: '#e53935' },
  { name: 'Blau', hex: '#1e63d8' },
  { name: 'Grün', hex: '#2e9d3a' },
  { name: 'Gelb', hex: '#f5c400' },
  { name: 'Orange', hex: '#f57c00' },
  { name: 'Lila', hex: '#8e24aa' },
  { name: 'Rosa', hex: '#f472b6' },
  { name: 'Braun', hex: '#795548' },
];

export function colorsFor(d: Difficulty): NamedColor[] {
  return COLORS.slice(0, [0, 4, 6, 8][d]);
}

/* ---------- Symbols ---------- */

/** Symbol pool for a difficulty: easy few distinct, medium more, hard one group of similar symbols. */
export function symbolPool(rng: Rng, d: Difficulty): string[] {
  if (d === 1) return SYMBOLS_EASY;
  if (d === 2) return SYMBOLS_MORE;
  return rng.pick(SYMBOL_GROUPS);
}

interface SymbolsView {
  symbols: string[];
  color: string;
}

export const symbols: StreamGame<SymbolsView> = {
  kind: 'stream',
  id: 'symbols',
  name: 'Gleiche Symbole',
  category: 'shapes',
  rules: 'Tippt, wenn zwei gleiche Symbole zu sehen sind.',
  create({ rng, difficulty }) {
    const count = difficulty + 1;
    let pool = symbolPool(rng, difficulty);
    let n = 0;
    return {
      next(wantHit) {
        if (difficulty === 3 && ++n % 6 === 0) pool = symbolPool(rng, difficulty);
        const distinct = rng.sample(pool, wantHit ? count - 1 : count);
        const list = wantHit ? rng.shuffle([...distinct, rng.pick(distinct)]) : distinct;
        return { view: { symbols: list, color: rng.pick(SYMBOL_COLORS) }, hit: wantHit };
      },
    };
  },
  View({ view, solved }) {
    const size = view.symbols.length <= 2 ? 34 : view.symbols.length === 3 ? 27 : 21;
    // Solution: mark the two equal symbols, dim the others
    const dup = view.symbols.find((x, i) => view.symbols.indexOf(x) !== i);
    return (
      <Center gap={3} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {view.symbols.map((s, i) => {
          const mark = solved && dup !== undefined;
          return (
            <span key={i} className={mark && s === dup ? 'sym-match' : undefined} style={{ display: 'inline-flex', opacity: mark && s !== dup ? 0.3 : 1 }}>
              <Icon name={s} size={`${size}cqmin`} color={view.color} />
            </span>
          );
        })}
      </Center>
    );
  },
};

/* ---------- Double (symbols change one after another) ---------- */

interface DoubleView {
  slots: string[];
  /** Slot that changed last */
  changed: number;
  color: string;
}

export const double: StreamGame<DoubleView> = {
  kind: 'stream',
  id: 'double',
  name: 'Doppelt',
  category: 'shapes',
  rules: 'Mehrere verschiedene Symbole, die der Reihe nach wechseln. Tippt, sobald ein Symbol zweimal zu sehen ist.',
  create({ rng, difficulty }) {
    const n = [0, 4, 6, 8][difficulty];
    let pool: string[] = [];
    let slots: string[] = [];
    let pos = 0;
    let color = '';
    // Start: all different
    const reset = () => {
      pool = bandPool(rng, difficulty);
      slots = rng.sample(pool, n);
      pos = rng.int(0, n - 1);
      color = rng.pick(SYMBOL_COLORS);
    };
    reset();
    return {
      next(wantHit) {
        const others = slots.filter((_, i) => i !== pos);
        // Hit: a symbol that is already shown elsewhere; otherwise one that is nowhere on the screen
        const sym = wantHit ? rng.pick(others) : rng.pick(pool.filter((x) => !slots.includes(x)));
        slots = slots.slice();
        slots[pos] = sym;
        const changed = pos;
        pos = (pos + 1) % n;
        return { view: { slots, changed, color }, hit: wantHit };
      },
      reset,
    };
  },
  View({ view, solved }) {
    const n = view.slots.length;
    const cols = n <= 4 ? 2 : n <= 6 ? 3 : 4;
    const size = n <= 4 ? 26 : n <= 6 ? 21 : 17;
    const dup = view.slots.find((x, i) => view.slots.indexOf(x) !== i);
    return (
      <Center>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, auto)`, gap: '4cqmin' }}>
          {view.slots.map((s, i) => {
            const mark = solved && dup !== undefined;
            return (
              <span
                key={`${i}-${s}`}
                className={[i === view.changed ? 'sym-pop' : '', mark && s === dup ? 'sym-match' : ''].join(' ')}
                style={{ display: 'inline-flex', opacity: mark && s !== dup ? 0.3 : 1 }}
              >
                <Icon name={s} size={`${size}cqmin`} color={view.color} />
              </span>
            );
          })}
        </div>
      </Center>
    );
  },
};

/* ---------- Four in a row ---------- */

/** First line of 4 equal discs (horizontal, vertical or diagonal) as cell indices, or null. Cells: 0 empty, 1/2 colour */
export function findFour(cells: number[], size: number): number[] | null {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = cells[y * size + x];
      if (!c) continue;
      for (const [dx, dy] of dirs) {
        const line = [0, 1, 2, 3].map((k) => [x + dx * k, y + dy * k]);
        if (line.every(([lx, ly]) => lx >= 0 && ly >= 0 && lx < size && ly < size && cells[ly * size + lx] === c)) return line.map(([lx, ly]) => ly * size + lx);
      }
    }
  return null;
}

/** Longest line of equal discs through cell i. */
function longestRun(cells: number[], size: number, i: number): number {
  const c = cells[i];
  const x0 = i % size;
  const y0 = Math.floor(i / size);
  let best = 1;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let n = 1;
    for (const sgn of [1, -1])
      for (let k = 1; ; k++) {
        const x = x0 + sgn * dx * k;
        const y = y0 + sgn * dy * k;
        if (x < 0 || y < 0 || x >= size || y >= size || cells[y * size + x] !== c) break;
        n++;
      }
    best = Math.max(best, n);
  }
  return best;
}

interface FourView {
  size: number;
  cells: number[];
  last: number;
  line: number[] | null;
}

const FOUR_COLORS = ['', '#e53935', '#1e63d8'];

export const fourRow: StreamGame<FourView> = {
  kind: 'stream',
  id: 'fourrow',
  name: 'Vier in einer Reihe',
  category: 'shapes',
  rules: 'Ein Raster füllt sich nach und nach mit roten und blauen Steinen. Tippt, sobald irgendwo 4 gleiche in einer Reihe liegen – waagrecht, senkrecht oder diagonal.',
  create({ rng, difficulty }) {
    const size = [0, 5, 6, 7][difficulty];
    let cells: number[] = [];
    /** All possible moves (cell, colour) and whether they complete a line of 4 */
    const moves = () =>
      cells.flatMap((c, i) =>
        c
          ? []
          : [1, 2].map((col) => {
              const next = cells.slice();
              next[i] = col;
              return { i, col, four: findFour(next, size) !== null, run: longestRun(next, size, i) };
            }),
      );
    // Start with a partly filled board (no line of 4 yet), so lines come sooner
    const reset = () => {
      cells = new Array(size * size).fill(0);
      for (let k = 0; k < Math.round(size * size * 0.3); k++) {
        const m = rng.pick(moves().filter((x) => !x.four));
        cells[m.i] = m.col;
      }
    };
    reset();
    return {
      next(wantHit) {
        let options = moves();
        // Board (almost) full or no safe move left: start with an empty board
        if (!options.some((m) => !m.four)) {
          reset();
          options = moves();
        }
        const wins = options.filter((m) => m.four);
        const safe = options.filter((m) => !m.four);
        // Hit wanted but not possible yet: build towards a line (longest run of one colour)
        const best = Math.max(...safe.map((x) => x.run));
        const m = wantHit ? (wins.length ? rng.pick(wins) : rng.pick(safe.filter((x) => x.run === best))) : rng.pick(safe);
        cells = cells.slice();
        cells[m.i] = m.col;
        const line = findFour(cells, size);
        return { view: { size, cells, last: m.i, line }, hit: line !== null };
      },
      reset,
    };
  },
  View({ view, solved }) {
    const { size, cells, last, line } = view;
    const inLine = new Set(solved ? line ?? [] : []);
    return (
      <div className="g-fill">
        <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '80cqmin', height: '80cqmin' }}>
          <rect x="0" y="0" width={size} height={size} rx="0.3" fill="var(--surface-2)" />
          {cells.map((c, i) => {
            const x = (i % size) + 0.5;
            const y = Math.floor(i / size) + 0.5;
            return (
              <g key={i}>
                <circle cx={x} cy={y} r="0.38" fill={c ? FOUR_COLORS[c] : 'var(--face-bg)'} className={i === last && !solved ? 'four-new' : undefined} />
                {inLine.has(i) && <circle cx={x} cy={y} r="0.42" fill="none" stroke="#f59e0b" strokeWidth="0.1" />}
              </g>
            );
          })}
        </svg>
      </div>
    );
  },
};

/* ---------- Outlier ---------- */

interface OutlierView {
  n: number;
  base: string;
  odd: { index: number; icon: string; rotate: number; color: string } | null;
  color: string;
}

export const outlier: StreamGame<OutlierView> = {
  kind: 'stream',
  id: 'outlier',
  name: 'Ausreißer',
  category: 'shapes',
  rules: 'Ein Raster voller gleicher Symbole. Tippt, wenn eins davon anders ist.',
  create({ rng, difficulty }) {
    const n = [0, 3, 4, 5][difficulty];
    return {
      next(wantHit) {
        const pool = difficulty === 3 ? rng.pick(SYMBOL_GROUPS) : difficulty === 2 ? SYMBOLS_MORE : SYMBOLS_EASY;
        const [base, other] = rng.sample(pool, 2);
        const col = rng.pick(SYMBOL_COLORS);
        let odd: OutlierView['odd'] = null;
        if (wantHit) {
          const index = rng.int(0, n * n - 1);
          if (difficulty === 3) {
            const kind = rng.int(0, 2);
            odd =
              kind === 0
                ? { index, icon: base, rotate: rng.pick([-20, 20, 25, -25]), color: col }
                : kind === 1
                  ? { index, icon: base, rotate: 0, color: shiftHue(col) }
                  : { index, icon: other, rotate: 0, color: col };
          } else {
            odd = { index, icon: other, rotate: 0, color: col };
          }
        }
        return { view: { n, base, odd, color: col }, hit: wantHit };
      },
    };
  },
  View({ view, solved }) {
    return (
      <div className="g-fill">
        <div className="g-grid" style={{ gridTemplateColumns: `repeat(${view.n}, 1fr)`, width: '80cqmin', height: '80cqmin' }}>
          {Array.from({ length: view.n * view.n }, (_, i) => {
            const o = view.odd && view.odd.index === i ? view.odd : null;
            return (
              <div key={i} className={o && solved ? 'g-mark' : undefined}>
                <Icon name={o ? o.icon : view.base} size="100%" color={o ? o.color : view.color} rotate={o ? o.rotate : 0} />
              </div>
            );
          })}
        </div>
      </div>
    );
  },
};

/** Slightly different hue of a hex color. */
function shiftHue(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (v: number, w: number) => Math.round(v * 0.72 + w * 0.28);
  return `rgb(${mix(r, g)}, ${mix(g, b)}, ${mix(b, r)})`;
}

/* ---------- Bands ---------- */

interface BandsView {
  band1: string[];
  band2: string[];
  /** Spacing between symbols (fraction of the face width) */
  spacing: number;
  /** Speed (face widths per second) */
  speed: number;
  /** Offset of band 2 (face widths) */
  offset: number;
  color2: string;
}

/** A symbol counts as visible while any part of it is in the band: its center up to this far outside (band widths) */
export const BAND_MARGIN = 0.08;

/** Time interval (ms) in which symbol i of a band is visible. */
export function bandVisible(i: number, spacing: number, speed: number, offset = 0): [number, number] {
  // Band 1 position: x = 1 - ((i + 1) * spacing + offset) + speed * t (band 2 mirrored); visible while -m <= x <= 1 + m
  const start = ((i + 1) * spacing + offset - 1 - BAND_MARGIN) / speed;
  return [start * 1000, (start + (1 + 2 * BAND_MARGIN) / speed) * 1000];
}

/**
 * Two bands of symbols; returns them and the first time window in which the
 * same symbol is visible on both bands. Within one band a symbol is never
 * visible twice at the same time.
 */
export function makeBands(
  rng: Rng,
  pool: string[],
  spacing: number,
  speed: number,
  matchAfterMs: number,
): { band1: string[]; band2: string[]; offset: number; window: [number, number] } {
  const offset = spacing / 2;
  const LEN = 80;
  // Symbols i and i-k of one band are visible together if k * spacing < 1 + 2m
  const visibleCount = Math.ceil((1 + 2 * BAND_MARGIN) / spacing) - 1;
  const band1: string[] = [];
  for (let i = 0; i < LEN; i++) {
    const recent = band1.slice(Math.max(0, i - visibleCount));
    band1.push(rng.pick(pool.filter((s) => !recent.includes(s))));
  }
  const vis1 = band1.map((_, i) => bandVisible(i, spacing, speed));
  const band2: string[] = [];
  let planned = -1;
  for (let j = 0; j < LEN; j++) {
    const [a, b] = bandVisible(j, spacing, speed, offset);
    const recent = band2.slice(Math.max(0, j - visibleCount));
    const overlapping = band1.filter((_, i) => vis1[i][0] < b && vis1[i][1] > a);
    let candidates: string[] = [];
    if (planned < 0 && a >= matchAfterMs) {
      candidates = overlapping.filter((s) => !recent.includes(s));
      // No usable symbol here: plan the match for the next one (otherwise there would never be a match)
      if (candidates.length) planned = j;
    }
    if (!candidates.length) {
      candidates = pool.filter((s) => !recent.includes(s) && !overlapping.includes(s));
      if (candidates.length === 0) candidates = pool.filter((s) => !recent.includes(s));
    }
    band2.push(rng.pick(candidates));
  }
  // First window where the same symbol is visible on both bands
  let window: [number, number] = [Infinity, Infinity];
  band2.forEach((s, j) => {
    const [a, b] = bandVisible(j, spacing, speed, offset);
    band1.forEach((s1, i) => {
      if (s1 !== s) return;
      const start = Math.max(a, vis1[i][0]);
      const end = Math.min(b, vis1[i][1]);
      if (end > start && start < window[0]) window = [start, end];
    });
  });
  return { band1, band2, offset, window };
}

export const BAND_SPACING = 0.3;

/** Symbols for the bands: enough of them so that matches don't happen all the time. */
export function bandPool(rng: Rng, d: Difficulty): string[] {
  if (d === 1) return SYMBOLS_MORE.slice(0, 12);
  if (d === 2) return SYMBOLS_MORE.slice(0, 16);
  const [a, b] = rng.sample(SYMBOL_GROUPS, 2);
  return [...a, ...b];
}

export const bands: StreamGame<BandsView> = {
  kind: 'stream',
  id: 'bands',
  name: 'Bänder',
  category: 'shapes',
  rules:
    'Zwei Bänder mit Symbolen laufen über den Bildschirm, eins von links, eins von rechts. Tippt, sobald dasselbe Symbol auf beiden Bändern gleichzeitig zu sehen ist – egal wo.',
  long: true,
  create({ rng, difficulty }) {
    const speed = [0, 0.09, 0.13, 0.18][difficulty];
    const spacing = BAND_SPACING;
    return {
      next() {
        const pool = bandPool(rng, difficulty);
        const { band1, band2, offset, window } = makeBands(rng, pool, spacing, speed, rng.int(1500, 5000));
        return {
          view: { band1, band2, spacing, speed, offset, color2: rng.pick(SYMBOL_COLORS) },
          hit: true,
          windows: [window],
          durationMs: window[1],
          line: false,
        };
      },
    };
  },
  View({ view, t }) {
    const s = t / 1000;
    const render = (band: string[], dir: 1 | -1, offset: number, colorValue: string) =>
      band.map((sym, i) => {
        const x = dir === 1 ? 1 - ((i + 1) * view.spacing + offset) + view.speed * s : (i + 1) * view.spacing + offset - view.speed * s;
        if (x < -0.15 || x > 1.15) return null;
        return (
          <div key={i} className="g-band-item" style={{ left: `${x * 100}%` }}>
            <Icon name={sym} size="100%" color={colorValue} />
          </div>
        );
      });
    return (
      <div className="g-fill g-bands">
        <div className="g-band">{render(view.band1, 1, 0, 'var(--fg)')}</div>
        <div className="g-band">{render(view.band2, -1, view.offset, view.color2)}</div>
      </div>
    );
  },
};

/* ---------- Plus/Minus ---------- */

interface PlusMinusView {
  cols: number;
  rows: number;
  /** Order in which cells turn to plus */
  order: number[];
  /** Times (ms) at which the k-th cell turns */
  times: number[];
}

/** Maximum duration of the Plus/Minus solution animation (ms) */
const PM_SWAP_MS = 1500;

export const plusMinus: StreamGame<PlusMinusView> = {
  kind: 'stream',
  id: 'plusminus',
  name: 'Plus/Minus',
  category: 'shapes',
  rules: 'Das Raster ist voller Minuszeichen, nach und nach werden daraus Pluszeichen. Tippt, sobald mehr Plus- als Minuszeichen da sind.',
  long: true,
  // Verdict only after the swap animation; then the result stays visible
  verdictDelayMs: PM_SWAP_MS,
  // The sorted grid needs a moment to be compared with the half line
  solutionExtraMs: 1500,
  create({ rng, difficulty }) {
    const [cols, rows] = [[0, 0], [10, 8], [15, 12], [20, 16]][difficulty];
    return {
      next() {
        const n = cols * rows;
        const half = Math.floor(n / 2) + 1;
        // Runs until every cell is a plus (unless someone taps)
        const total = n;
        const order = rng.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, total);
        // Fast at first, slower near the threshold
        const times: number[] = [];
        let tt = 600;
        for (let k = 0; k < total; k++) {
          times.push(tt);
          const near = Math.abs(k - half) < n * 0.12;
          tt += (near ? 260 : 90) * (0.6 + rng.next() * 0.8) * (80 / n) ** 0.5;
        }
        const crossAt = times[half - 1];
        return {
          view: { cols, rows, order, times },
          hit: true,
          windows: [[crossAt, times[total - 1] + 900]],
          durationMs: times[total - 1] + 900,
          line: false,
        };
      },
    };
  },
  View({ view, t, size, solved }) {
    const landscape = size.w > size.h;
    const cols = landscape ? view.cols : view.rows;
    const rows = landscape ? view.rows : view.cols;
    const n = cols * rows;
    let k = 0;
    while (k < view.times.length && view.times[k] <= t) k++;
    const plusSet = new Set(view.order.slice(0, k));
    const isPlus = Array.from({ length: n }, (_, i) => plusSet.has(i));
    // Solution: the grid is sorted, pluses to the top, minuses to the bottom. Minuses from the top left
    // swap one by one with pluses from the bottom row; the border to the half line shows the majority
    const swaps = useMemo(() => {
      const plusCount = isPlus.filter(Boolean).length;
      const minusesUp = isPlus.slice(0, plusCount).flatMap((p, i) => (p ? [] : [i]));
      const plusesDown: number[] = [];
      for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) if (r * cols + c >= plusCount && isPlus[r * cols + c]) plusesDown.push(r * cols + c);
      return minusesUp.map((m, i) => [m, plusesDown[i]] as const);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [solved, k, cols, rows]);
    const [step, setStep] = useState(0);
    useEffect(() => {
      setStep(0);
      if (!solved || !swaps.length) return;
      // At most PM_SWAP_MS in total (the verdict follows after that), at most 120 ms per swap
      const total = Math.min(PM_SWAP_MS, swaps.length * 120);
      const start = performance.now();
      const id = setInterval(() => {
        const i = Math.min(swaps.length, Math.ceil(((performance.now() - start) / total) * swaps.length));
        setStep(i);
        if (i >= swaps.length) clearInterval(id);
      }, 15);
      return () => clearInterval(id);
    }, [solved, swaps]);
    const cells = isPlus.slice();
    if (solved) for (const [a, b] of swaps.slice(0, step)) [cells[a], cells[b]] = [cells[b], cells[a]];
    return (
      <div className="g-fill">
        <div className="g-pm" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, fontSize: `min(${80 / cols}cqw, ${80 / rows}cqh)` }}>
          {cells.map((p, i) =>
            p ? (
              <span key={i} className="pm-plus">+</span>
            ) : (
              <span key={i} className="pm-minus">−</span>
            ),
          )}
        </div>
        {solved && <div className="pm-half-line" style={{ top: `${(Math.floor(rows / 2) / rows) * 100}%` }} />}
      </div>
    );
  },
};

/* ---------- Dice ---------- */

const RED = '#d32f2f';
const BLUE = '#1565c0';

interface DiceView {
  red: number[];
  blue: number[];
}

export const dice: StreamGame<DiceView> = {
  kind: 'stream',
  id: 'dice',
  name: 'Würfel',
  category: 'shapes',
  rules: 'Rote und blaue Würfel kommen nacheinander dazu und bleiben liegen. Tippt, wenn die Augensumme der roten gleich der der blauen ist.',
  create({ rng, difficulty }) {
    const max = [0, 4, 6, 8][difficulty];
    let red: number[] = [];
    let blue: number[] = [];
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    return {
      next(wantHit) {
        if (red.length + blue.length >= max) {
          red = [];
          blue = [];
        }
        const r = sum(red);
        const b = sum(blue);
        const diff = Math.abs(r - b);
        let value: number;
        let toRed: boolean;
        if (wantHit && diff >= 1 && diff <= 6 && red.length + blue.length > 0) {
          value = diff;
          toRed = r < b;
        } else {
          toRed = rng.chance(0.5);
          const other = toRed ? b - r : r - b;
          const options = [1, 2, 3, 4, 5, 6].filter((v) => v !== other);
          value = rng.pick(options);
        }
        if (toRed) red = [...red, value];
        else blue = [...blue, value];
        const hit = sum(red) === sum(blue);
        return { view: { red, blue }, hit, explain: `Rot ${sum(red)} – Blau ${sum(blue)}` };
      },
      reset() {
        red = [];
        blue = [];
      },
    };
  },
  View({ view }) {
    const n = Math.max(view.red.length, view.blue.length, 3);
    const size = `${Math.min(17, 80 / n)}cqmin`;
    return (
      <Center gap={6}>
        <div className="g-row">{view.red.map((v, i) => <Die key={i} value={v} color={RED} size={size} />)}</div>
        <div className="g-row">{view.blue.map((v, i) => <Die key={i} value={v} color={BLUE} size={size} />)}</div>
      </Center>
    );
  },
};

/* ---------- Maze ---------- */

export interface Maze {
  n: number;
  /** walls[cell] bit mask: 1 = right wall, 2 = bottom wall */
  walls: number[];
}

/** Perfect maze (exactly one path between any two cells), recursive backtracker. */
export function makeMaze(rng: Rng, n: number): Maze {
  const walls = new Array(n * n).fill(3);
  const seen = new Array(n * n).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const x = c % n;
    const y = Math.floor(c / n);
    const nb: number[] = [];
    if (x > 0 && !seen[c - 1]) nb.push(c - 1);
    if (x < n - 1 && !seen[c + 1]) nb.push(c + 1);
    if (y > 0 && !seen[c - n]) nb.push(c - n);
    if (y < n - 1 && !seen[c + n]) nb.push(c + n);
    if (!nb.length) {
      stack.pop();
      continue;
    }
    const d = rng.pick(nb);
    if (d === c + 1) walls[c] &= ~1;
    else if (d === c - 1) walls[d] &= ~1;
    else if (d === c + n) walls[c] &= ~2;
    else walls[d] &= ~2;
    seen[d] = true;
    stack.push(d);
  }
  return { n, walls };
}

function neighbours(m: Maze, c: number): number[] {
  const { n, walls } = m;
  const x = c % n;
  const res: number[] = [];
  if (x < n - 1 && !(walls[c] & 1)) res.push(c + 1);
  if (x > 0 && !(walls[c - 1] & 1)) res.push(c - 1);
  if (c + n < n * n && !(walls[c] & 2)) res.push(c + n);
  if (c - n >= 0 && !(walls[c - n] & 2)) res.push(c - n);
  return res;
}

/** Path from start (top left) to goal (bottom right), or null. */
export function solveMaze(m: Maze): number[] | null {
  const goal = m.n * m.n - 1;
  const prev = new Map<number, number>([[0, -1]]);
  const queue = [0];
  while (queue.length) {
    const c = queue.shift()!;
    if (c === goal) break;
    for (const d of neighbours(m, c)) if (!prev.has(d)) {
      prev.set(d, c);
      queue.push(d);
    }
  }
  if (!prev.has(goal)) return null;
  const path = [goal];
  while (path[0] !== 0) path.unshift(prev.get(path[0])!);
  return path;
}

/** Closes one passage on the only path, so there is no way from start to goal. */
export function blockMaze(rng: Rng, m: Maze): Maze {
  const path = solveMaze(m)!;
  const k = rng.int(Math.floor(path.length / 4), Math.max(Math.floor(path.length / 4), Math.floor((path.length * 3) / 4) - 1));
  const a = path[k];
  const b = path[k + 1];
  const walls = m.walls.slice();
  const lo = Math.min(a, b);
  walls[lo] |= Math.abs(a - b) === 1 ? 1 : 2;
  return { n: m.n, walls };
}

/** Cells reachable from the start (top left). */
export function reachable(m: Maze): number[] {
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const c = queue.shift()!;
    for (const d of neighbours(m, c)) if (!seen.has(d)) {
      seen.add(d);
      queue.push(d);
    }
  }
  return [...seen];
}

export const maze: StreamGame<Maze & { path: number[] | null; reach: number[] }> = {
  kind: 'stream',
  id: 'maze',
  name: 'Labyrinth',
  category: 'shapes',
  rules: 'Labyrinthe erscheinen nacheinander. Tippt, wenn es einen Weg vom grünen Start zum roten Ziel gibt.',
  create({ rng, difficulty, intervalMs }) {
    const n = [0, 7, 10, 13][difficulty];
    return {
      next(wantHit) {
        let m = makeMaze(rng, n);
        if (!wantHit) m = blockMaze(rng, m);
        const path = solveMaze(m);
        return {
          view: { ...m, path, reach: path ? [] : reachable(m) },
          hit: wantHit,
          durationMs: Math.round(intervalMs * (1.4 + n / 15)),
          explain: wantHit ? 'Es gibt einen Weg.' : 'Kein Weg zum Ziel.',
        };
      },
    };
  },
  View({ view, solved }) {
    const { n, walls, path, reach } = view;
    const lines: string[] = [];
    for (let c = 0; c < n * n; c++) {
      const x = c % n;
      const y = Math.floor(c / n);
      if (walls[c] & 1 && x < n - 1) lines.push(`M${x + 1} ${y}V${y + 1}`);
      if (walls[c] & 2 && y < n - 1) lines.push(`M${x} ${y + 1}H${x + 1}`);
    }
    const pts = path?.map((c) => `${(c % n) + 0.5},${Math.floor(c / n) + 0.5}`).join(' ');
    return (
      <div className="g-fill">
        <svg viewBox={`-0.3 -0.3 ${n + 0.6} ${n + 0.6}`} style={{ width: '86cqmin', height: '86cqmin' }}>
          <rect x="0" y="0" width="1" height="1" fill="#22c55e" />
          <rect x={n - 1} y={n - 1} width="1" height="1" fill="#ef4444" />
          {/* No path: everything reachable from the start */}
          {solved && !path && reach.map((c) => <rect key={c} x={c % n} y={Math.floor(c / n)} width="1" height="1" fill="#f59e0b" opacity="0.45" />)}
          {solved && pts && <polyline points={pts} fill="none" stroke="#f59e0b" strokeWidth="0.3" strokeLinejoin="round" />}
          <path d={lines.join('')} stroke="currentColor" strokeWidth={0.14} strokeLinecap="round" />
          <rect x="0" y="0" width={n} height={n} fill="none" stroke="currentColor" strokeWidth={0.2} />
        </svg>
      </div>
    );
  },
};

