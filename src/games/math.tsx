import type { Rng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import { makeFresh } from '../lib/seen';
import type { StreamGame } from './types';
import { Big, Center, Dots, makeDots, Task, type Dot } from './parts';

/* ---------- Math statements ---------- */

export interface Statement {
  text: string;
  truth: boolean;
  explain: string;
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
}

function calc(rng: Rng, d: Difficulty, truth: boolean): Statement {
  const ops = d === 1 ? ['+', '−'] : ['+', '−', '·', ':'];
  const op = rng.pick(ops);
  const max = d === 1 ? 20 : d === 2 ? 100 : 1000;
  let a: number;
  let b: number;
  let c: number;
  if (op === '+') {
    a = rng.int(1, max - 1);
    b = rng.int(1, max - a);
    c = a + b;
  } else if (op === '−') {
    a = rng.int(2, max);
    b = rng.int(1, a - 1);
    c = a - b;
  } else if (op === '·') {
    const lim = d === 2 ? 10 : 20;
    a = rng.int(2, lim);
    b = rng.int(2, Math.max(2, Math.min(lim, Math.floor(max / a))));
    c = a * b;
  } else {
    const lim = d === 2 ? 10 : 20;
    b = rng.int(2, lim);
    c = rng.int(2, lim);
    a = b * c;
  }
  const shown = truth ? c : c + rng.pick([-1, 1, -2, 2, d === 1 ? 3 : 10, d === 1 ? -3 : -10].filter((x) => c + x >= 0));
  return { text: `${a} ${op} ${b} = ${shown}`, truth, explain: `${a} ${op} ${b} = ${c}` };
}

function property(rng: Rng, d: Difficulty, truth: boolean): Statement {
  for (;;) {
    const kinds = d === 2 ? ['even', 'odd'] : ['prime', 'div', 'square', 'even'];
    const kind = rng.pick(kinds);
    const n = rng.int(d === 2 ? 2 : 10, d === 2 ? 100 : 200);
    let text: string;
    let actual: boolean;
    let explain: string;
    switch (kind) {
      case 'even':
        actual = n % 2 === 0;
        text = `${n} ist gerade`;
        explain = `${n} ist ${actual ? 'gerade' : 'ungerade'}`;
        break;
      case 'odd':
        actual = n % 2 === 1;
        text = `${n} ist ungerade`;
        explain = `${n} ist ${actual ? 'ungerade' : 'gerade'}`;
        break;
      case 'prime': {
        actual = isPrime(n);
        text = `${n} ist prim`;
        let f = 2;
        while (!actual && n % f !== 0) f++;
        explain = actual ? `${n} ist prim` : `${n} = ${f} · ${n / f}`;
        break;
      }
      case 'div': {
        const k = rng.int(3, 9);
        actual = n % k === 0;
        text = `${n} ist durch ${k} teilbar`;
        explain = actual ? `${n} = ${k} · ${n / k}` : `${n} : ${k} geht nicht auf`;
        break;
      }
      default: {
        const r = rng.int(2, 15);
        const m = truth ? r * r : r * r + rng.pick([-1, 1, 2, -2]);
        actual = Math.round(Math.sqrt(m)) ** 2 === m;
        text = `${m} ist eine Quadratzahl`;
        explain = actual ? `${m} = ${Math.sqrt(m)}²` : `${m} ist keine Quadratzahl`;
      }
    }
    if (actual === truth) return { text, truth, explain };
  }
}

export function makeStatement(rng: Rng, d: Difficulty, truth: boolean): Statement {
  if (d === 1 || rng.chance(d === 2 ? 0.7 : 0.5)) return calc(rng, d, truth);
  return property(rng, d, truth);
}

export const mathStatements: StreamGame<{ text: string }> = {
  kind: 'stream',
  id: 'math',
  name: 'Mathe-Aussagen',
  category: 'math',
  rules: 'Rechnungen und Aussagen wie „7 ist prim“ erscheinen. Tippt, wenn die Aussage stimmt.',
  create({ rng, difficulty }) {
    return {
      next(wantHit) {
        const s = makeFresh('math', () => makeStatement(rng, difficulty, wantHit), (x) => x.text);
        return { view: { text: s.text }, hit: s.truth, explain: s.explain };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={view.text.length > 14 ? 10 : 13}>{view.text}</Big>
      </Center>
    );
  },
};

/* ---------- Counting dots ---------- */

export function dotsFor(rng: Rng, d: Difficulty, n: number): Dot[] {
  return makeDots(rng, n, d === 1 ? 'dice' : d === 2 ? 'random' : 'scatter');
}

export const count: StreamGame<{ target: number; dots: Dot[] }> = {
  kind: 'stream',
  id: 'count',
  name: 'Zählen',
  category: 'math',
  reading: 'hard',
  rules: 'Oben steht eine Zahl. Tippt, wenn genau so viele Punkte zu sehen sind.',
  create({ rng, difficulty }) {
    const max = [0, 5, 10, 15][difficulty];
    const target = rng.int(difficulty === 1 ? 2 : 4, max);
    return {
      next(wantHit) {
        let n = target;
        if (!wantHit) {
          const options = [-2, -1, 1, 2].map((x) => target + x).filter((x) => x >= 1 && x <= max);
          n = rng.pick(options);
        }
        return { view: { target, dots: dotsFor(rng, difficulty, n) }, hit: wantHit, explain: `${n} Punkte` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={3}>
        <Task>Genau {view.target}</Task>
        <Dots dots={view.dots} />
      </Center>
    );
  },
};

/* ---------- Bigger number ---------- */

function formatNum(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 }).replace('-', '−');
}

export const bigger: StreamGame<{ n: number }> = {
  kind: 'stream',
  id: 'bigger',
  name: 'Größere Zahl',
  category: 'math',
  rules: 'Zahlen erscheinen nacheinander. Tippt, wenn die neue Zahl größer ist als die vorherige.',
  create({ rng, difficulty }) {
    const [min, max] = difficulty === 1 ? [0, 9] : difficulty === 2 ? [0, 100] : [-50, 50];
    const make = () => (difficulty === 3 && rng.chance(0.5) ? Math.round((min + rng.next() * (max - min)) * 10) / 10 : rng.int(min, max));
    let prev: number | null = null;
    return {
      next(wantHit) {
        let n = make();
        if (prev === null) {
          prev = n;
          return { view: { n }, hit: false };
        }
        const p = prev;
        const canBigger = p < max;
        const canSmaller = p > min;
        const bigger = (wantHit && canBigger) || !canSmaller;
        for (let i = 0; i < 50 && (n === p || n > p !== bigger); i++) {
          n = make();
          // Hard: often close to the previous number
          if (difficulty === 3 && rng.chance(0.6)) n = Math.round((p + (bigger ? 1 : -1) * rng.int(1, 30) / 10) * 10) / 10;
        }
        if (n === p || n > p !== bigger) n = bigger ? max : min;
        prev = n;
        const hit = n > p;
        return { view: { n }, hit, explain: `${formatNum(n)} ${hit ? '>' : '<'} ${formatNum(p)}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={30}>{formatNum(view.n)}</Big>
      </Center>
    );
  },
};

/* ---------- Even digit sum ---------- */

export function digitSum(n: number): number {
  return String(n)
    .split('')
    .reduce((s, c) => s + Number(c), 0);
}

export const digitSumGame: StreamGame<{ n: number }> = {
  kind: 'stream',
  id: 'digitsum',
  name: 'Gerade Quersumme',
  category: 'math',
  rules: 'Zahlen erscheinen nacheinander. Tippt, wenn ihre Quersumme gerade ist. Die Quersumme wird nur einmal gebildet: 58 → 5 + 8 = 13, also ungerade.',
  create({ rng, difficulty }) {
    const digits = difficulty + 1;
    return {
      next(wantHit) {
        let n = 0;
        for (let i = 0; i < 100; i++) {
          n = rng.int(10 ** (digits - 1), 10 ** digits - 1);
          if ((digitSum(n) % 2 === 0) === wantHit) break;
        }
        const s = digitSum(n);
        return { view: { n }, hit: s % 2 === 0, explain: `${String(n).split('').join(' + ')} = ${s}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={28}>{view.n}</Big>
      </Center>
    );
  },
};

/* ---------- Ascending order ---------- */

export const order: StreamGame<{ digits: number[] }> = {
  kind: 'stream',
  id: 'order',
  name: 'Reihenfolge',
  category: 'math',
  rules: 'Ziffern stehen nebeneinander. Tippt, wenn sie aufsteigend sortiert sind (die kleinste links).',
  create({ rng, difficulty }) {
    const n = [0, 2, 4, 6][difficulty];
    return {
      next(wantHit) {
        const set = rng.sample([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], n);
        const sorted = set.slice().sort((a, b) => a - b);
        let digits = sorted;
        if (!wantHit) {
          do digits = rng.shuffle(set);
          while (digits.every((d, i) => d === sorted[i]));
          // Hard: often only two neighbours swapped
          if (difficulty === 3 && rng.chance(0.6)) {
            const i = rng.int(0, n - 2);
            digits = sorted.slice();
            [digits[i], digits[i + 1]] = [digits[i + 1], digits[i]];
          }
        }
        return { view: { digits }, hit: wantHit };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={view.digits.length > 4 ? 19 : 26} style={{ letterSpacing: '0.25em' }}>
          {view.digits.join('')}
        </Big>
      </Center>
    );
  },
};

/* ---------- Roman numerals ---------- */

const ROMAN: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(n: number): string {
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) {
    s += r;
    n -= v;
  }
  return s;
}

/** Plausible wrong numbers: neighbours, swapped symbols (IV/VI), ±10 … */
function romanDecoy(rng: Rng, n: number, max: number): number {
  const cands = [n + 1, n - 1, n + 2, n - 2, n + 10, n - 10, n + 5, n - 5, n + 100, n - 100];
  const r = toRoman(n);
  // swapped pair
  for (let i = 0; i < r.length - 1; i++) {
    const s = r.slice(0, i) + r[i + 1] + r[i] + r.slice(i + 2);
    const v = fromRoman(s);
    if (v !== null) cands.push(v);
  }
  const ok = cands.filter((x) => x >= 1 && x <= max && x !== n);
  return rng.pick(ok);
}

const ROMAN_VALUE: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Value of a correctly written Roman numeral, otherwise null. */
export function fromRoman(s: string): number | null {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN_VALUE[s[i]];
    if (!v) return null;
    const next = ROMAN_VALUE[s[i + 1]] ?? 0;
    n += v < next ? -v : v;
  }
  return n >= 1 && n <= 3999 && toRoman(n) === s ? n : null;
}

export const roman: StreamGame<{ roman: string; arabic: number }> = {
  kind: 'stream',
  id: 'roman',
  name: 'Römische Zahlen',
  category: 'math',
  rules: 'Eine römische und eine arabische Zahl. Tippt, wenn beide gleich sind.',
  reading: true,
  create({ rng, difficulty }) {
    const max = [0, 12, 50, 500][difficulty];
    return {
      next(wantHit) {
        const n = difficulty === 3 && rng.chance(0.4) ? rng.int(100, max) : rng.int(1, difficulty === 3 ? 100 : max);
        const shown = wantHit ? n : romanDecoy(rng, n, max);
        return { view: { roman: toRoman(n), arabic: shown }, hit: wantHit, explain: `${toRoman(n)} = ${n}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={5}>
        <Big size={view.roman.length > 8 ? 10 : 16} style={{ fontFamily: 'Georgia, serif' }}>
          {view.roman}
        </Big>
        <Big size={16}>{view.arabic}</Big>
      </Center>
    );
  },
};
