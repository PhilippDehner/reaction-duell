import { describe, expect, it } from 'vitest';
import { createRng } from '../lib/rng';
import { afterRound, NEW_SWITCH_STATE, nextRun, places, scoreMash, scoreTiming, wantHit, winner } from './engine';
import { GameClock } from './clock';
import { boardCenter, computeLayout, introLayout } from './layout';

describe('winner', () => {
  it('needs the target and a single leader', () => {
    expect(winner([6, 3], 7)).toBeNull();
    expect(winner([7, 3], 7)).toBe(0);
    expect(winner([7, 7], 7)).toBeNull();
    expect(winner([8, 7, 2], 7)).toBe(0);
    expect(winner([-1, 9, 9, 10], 7)).toBe(3);
  });
});

describe('places', () => {
  it('shares places on ties', () => {
    expect(places([7, 3, 7, 1])).toEqual([1, 3, 1, 4]);
    expect(places([-2, 0])).toEqual([2, 1]);
  });
});

describe('nextRun', () => {
  it('contains every game once and never repeats the previous game first', () => {
    const rng = createRng(1);
    const ids = ['a', 'b', 'c', 'd'];
    for (let i = 0; i < 200; i++) {
      const run = nextRun(ids, rng, 'a');
      expect([...run].sort()).toEqual(ids);
      expect(run[0]).not.toBe('a');
    }
  });
  it('works with a single game', () => {
    expect(nextRun(['x'], createRng(2), 'x')).toEqual(['x']);
  });
});

describe('afterRound', () => {
  it('switches quick games after 3 points', () => {
    let s = NEW_SWITCH_STATE;
    let r = afterRound(s, 'point', false);
    s = r.state;
    r = afterRound(s, 'none', false);
    s = r.state;
    r = afterRound(s, 'point', false);
    expect(r.switchGame).toBe(false);
    r = afterRound(r.state, 'point', false);
    expect(r.switchGame).toBe(true);
  });
  it('switches quick games after 3 missed hits in a row', () => {
    let r = afterRound(NEW_SWITCH_STATE, 'miss', false);
    r = afterRound(r.state, 'none', false);
    r = afterRound(r.state, 'miss', false);
    expect(r.switchGame).toBe(false);
    r = afterRound(r.state, 'miss', false);
    expect(r.switchGame).toBe(true);
  });
  it('a point resets the miss streak', () => {
    let r = afterRound(NEW_SWITCH_STATE, 'miss', false);
    r = afterRound(r.state, 'miss', false);
    r = afterRound(r.state, 'point', false);
    r = afterRound(r.state, 'miss', false);
    expect(r.switchGame).toBe(false);
  });
  it('switches long games after 4 rounds without a point', () => {
    let r = afterRound(NEW_SWITCH_STATE, 'none', true);
    for (let i = 0; i < 2; i++) r = afterRound(r.state, 'none', true);
    expect(r.switchGame).toBe(false);
    r = afterRound(r.state, 'none', true);
    expect(r.switchGame).toBe(true);
  });
});

describe('wantHit', () => {
  it('gives about every 3rd to 4th combination as hit and never more than 6 non-hits in a row', () => {
    const rng = createRng(5);
    let nonHits = 0;
    let hits = 0;
    let maxGap = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      if (wantHit(rng, nonHits)) {
        hits++;
        nonHits = 0;
      } else {
        nonHits++;
        maxGap = Math.max(maxGap, nonHits);
      }
    }
    const rate = hits / N;
    expect(rate).toBeGreaterThan(0.24);
    expect(rate).toBeLessThan(0.36);
    expect(maxGap).toBeLessThanOrEqual(6);
  });
});

describe('scoreTiming', () => {
  it('before: closest tap before the event wins, taps after it lose', () => {
    expect(scoreTiming([900, 950, 1100, null], 1000, 'before')).toEqual([0, 1, -1, 0]);
    expect(scoreTiming([null, null], 1000, 'before')).toEqual([0, 0]);
    expect(scoreTiming([1200, 1300], 1000, 'before')).toEqual([-1, -1]);
    expect(scoreTiming([900, 900], 1000, 'before')).toEqual([0, 0]);
  });
  it('absolute: closest tap either side wins', () => {
    expect(scoreTiming([900, 1050], 1000, 'absolute')).toEqual([0, 1]);
    expect(scoreTiming([950, 1050], 1000, 'absolute')).toEqual([0, 0]);
  });
});

describe('scoreMash', () => {
  it('most taps wins, a tie gives nobody a point', () => {
    expect(scoreMash([30, 41, 12])).toEqual([0, 1, 0]);
    expect(scoreMash([30, 30])).toEqual([0, 0]);
    expect(scoreMash([0, 0])).toEqual([0, 0]);
  });
});

describe('GameClock', () => {
  it('stops while paused', () => {
    let real = 0;
    const c = new GameClock(() => real);
    real = 100;
    expect(c.now()).toBe(100);
    c.pause();
    real = 500;
    expect(c.now()).toBe(100);
    c.resume();
    real = 600;
    expect(c.now()).toBe(200);
  });
});

describe('computeLayout', () => {
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

  for (const [W, H] of [
    [400, 800],
    [1200, 800],
  ]) {
    for (const players of [2, 3, 4] as const) {
      for (const mode of ['A', 'B'] as const) {
        it(`${players} players, mode ${mode}, ${W}×${H}: faces inside the screen without overlap`, () => {
          const faces = computeLayout(W, H, players, mode, false);
          expect(faces).toHaveLength(players);
          for (const f of faces) {
            expect(f.x).toBeGreaterThanOrEqual(-0.01);
            expect(f.y).toBeGreaterThanOrEqual(-0.01);
            expect(f.x + f.w).toBeLessThanOrEqual(W + 0.01);
            expect(f.y + f.h).toBeLessThanOrEqual(H + 0.01);
            expect(f.cw).toBeGreaterThan(50);
            // equal content size for everyone
            expect(f.cw).toBe(faces[0].cw);
            expect(f.ch).toBe(faces[0].ch);
          }
          for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) expect(overlap(faces[i], faces[j])).toBe(false);
        });
      }
    }
  }

  it('3 players diagonal: larger content, pause button outside every face', () => {
    for (const [W, H, min] of [
      [412, 915, 220],
      [915, 412, 220],
      [768, 1024, 255],
    ]) {
      const faces = computeLayout(W, H, 3, 'A', false);
      expect(faces[0].cw).toBeGreaterThan(min);
      if (W === 768) continue; // tablet: halves layout, pause button stays in the middle
      const c = boardCenter(W, H, 3, 'A', false);
      for (const f of faces) {
        const inside = c.x > f.x - 30 && c.x < f.x + f.w + 30 && c.y > f.y - 30 && c.y < f.y + f.h + 30;
        expect(inside).toBe(false);
      }
    }
  });

  it('3 players, mode B: pause button outside every face', () => {
    for (const [W, H] of [
      [412, 915],
      [915, 412],
      [768, 1024],
    ]) {
      const faces = computeLayout(W, H, 3, 'B', false);
      const c = boardCenter(W, H, 3, 'B', false);
      for (const f of faces) {
        const inside = c.x > f.x - 30 && c.x < f.x + f.w + 30 && c.y > f.y - 30 && c.y < f.y + f.h + 30;
        expect(inside).toBe(false);
      }
    }
  });

  it('2 players in portrait: top half is rotated', () => {
    const [p1, p2] = computeLayout(400, 800, 2, 'A', false);
    expect(p1.rot).toBe(0);
    expect(p2.rot).toBe(180);
    expect(p2.y).toBeLessThan(p1.y);
  });

  it('PC: side by side, not rotated', () => {
    const faces = computeLayout(1200, 800, 2, 'A', true);
    expect(faces.map((f) => f.rot)).toEqual([0, 0]);
    expect(faces[1].x).toBeGreaterThan(faces[0].x);
  });

  it('explanation: small diagonal faces are shown upright towards their player', () => {
    for (const [W, H] of [
      [375, 700],
      [700, 375],
    ]) {
      const faces = computeLayout(W, H, 4, 'B', false);
      introLayout(faces).forEach((f, i) => {
        const bottom = faces[i].y > H / 2;
        expect(f.rot).toBe(bottom ? 0 : 180);
        expect([f.cw, f.ch]).toEqual([f.w, f.h]);
      });
    }
  });
});
