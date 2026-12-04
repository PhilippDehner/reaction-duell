/**
 * Random number generator. In the game it is truly random; tests can use a
 * fixed seed for reproducible results.
 */
export interface Rng {
  /** Float in [0, 1) */
  next(): number;
  /** Integer in [min, max] (inclusive) */
  int(min: number, max: number): number;
  /** Random element of a non-empty array */
  pick<T>(items: readonly T[]): T;
  /** True with probability p */
  chance(p: number): boolean;
  /** Shuffled copy */
  shuffle<T>(items: readonly T[]): T[];
  /** n distinct random elements (n <= items.length) */
  sample<T>(items: readonly T[], n: number): T[];
}

/** mulberry32: small, fast, good enough for games */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed?: number): Rng {
  const next = seed === undefined ? Math.random : mulberry32(seed);
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new Error('pick from empty array');
      return items[Math.floor(next() * items.length)];
    },
    chance: (p) => next() < p,
    shuffle: (items) => {
      const a = items.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    sample: (items, n) => rng.shuffle(items).slice(0, n),
  };
  return rng;
}
