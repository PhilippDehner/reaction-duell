/** Pure game-flow logic (no React), covered by tests. */
import type { Rng } from '../lib/rng';

/** Index of the winner: reached the target and alone in front; otherwise null. */
export function winner(scores: number[], target: number): number | null {
  const max = Math.max(...scores);
  if (max < target) return null;
  const leaders = scores.filter((s) => s === max).length;
  return leaders === 1 ? scores.indexOf(max) : null;
}

/** Places (1 = best), ties share a place: [7, 3, 7, 1] -> [1, 3, 1, 4]. */
export function places(scores: number[]): number[] {
  return scores.map((s) => 1 + scores.filter((o) => o > s).length);
}

/**
 * Order of games: every active game comes once per run in random order;
 * the same game never follows directly (also across runs).
 */
export function nextRun(active: string[], rng: Rng, previous: string | null): string[] {
  const run = rng.shuffle(active);
  if (run.length > 1 && run[0] === previous) {
    const j = 1 + Math.floor(rng.next() * (run.length - 1));
    [run[0], run[j]] = [run[j], run[0]];
  }
  return run;
}

/** Counters that decide when the game changes. */
export interface SwitchState {
  /** Score events in this game (+1 and −1 of all players together) */
  points: number;
  /** Missed hits in a row (quick games) */
  missStreak: number;
  /** Rounds without a point in a row (long games) */
  roundsWithoutPoint: number;
}

export const NEW_SWITCH_STATE: SwitchState = { points: 0, missStreak: 0, roundsWithoutPoint: 0 };

export type RoundOutcome = 'point' | 'miss' | 'none';

/**
 * Updates the counters after a round.
 * Quick games: switch after 3 points or 3 missed hits in a row.
 * Long games: switch after 3 points or 4 rounds without a point.
 */
export function afterRound(
  s: SwitchState,
  outcome: RoundOutcome,
  long: boolean,
): { state: SwitchState; switchGame: boolean } {
  const state: SwitchState = {
    points: s.points + (outcome === 'point' ? 1 : 0),
    missStreak: outcome === 'miss' ? s.missStreak + 1 : outcome === 'point' ? 0 : s.missStreak,
    roundsWithoutPoint: outcome === 'point' ? 0 : s.roundsWithoutPoint + 1,
  };
  const switchGame = state.points >= 3 || (long ? state.roundsWithoutPoint >= 4 : state.missStreak >= 3);
  return { state, switchGame };
}

/**
 * Decides whether the next combination should be a hit: about every 3rd to
 * 4th combination, never more than 6 non-hits in a row.
 */
export function wantHit(rng: Rng, nonHitsInARow: number): boolean {
  if (nonHitsInARow >= 5) return true;
  if (nonHitsInARow === 0) return rng.chance(0.12);
  return rng.chance(0.3);
}

/**
 * Timing games: every player taps once. `taps[i]` = tap time or null.
 * before: the latest tap before the event gets +1, every tap after it −1.
 * absolute: the tap closest to the event gets +1 (ties: nobody).
 */
export function scoreTiming(taps: (number | null)[], eventAt: number, scoring: 'before' | 'absolute'): number[] {
  const deltas = taps.map(() => 0);
  if (scoring === 'before') {
    let best = -Infinity;
    taps.forEach((t, i) => {
      if (t === null) return;
      if (t > eventAt) deltas[i] = -1;
      else best = Math.max(best, t);
    });
    if (best > -Infinity) {
      const winners = taps.map((t, i) => (t === best ? i : -1)).filter((i) => i >= 0);
      if (winners.length === 1) deltas[winners[0]] = 1;
    }
    return deltas;
  }
  let bestDist = Infinity;
  taps.forEach((t) => {
    if (t !== null) bestDist = Math.min(bestDist, Math.abs(t - eventAt));
  });
  if (bestDist < Infinity) {
    const winners = taps.map((t, i) => (t !== null && Math.abs(t - eventAt) === bestDist ? i : -1)).filter((i) => i >= 0);
    if (winners.length === 1) deltas[winners[0]] = 1;
  }
  return deltas;
}

/** Fast tapping: most taps gets +1; tie for first place: nobody. */
export function scoreMash(counts: number[]): number[] {
  const max = Math.max(...counts);
  const deltas = counts.map(() => 0);
  if (max > 0 && counts.filter((c) => c === max).length === 1) deltas[counts.indexOf(max)] = 1;
  return deltas;
}
