import type { ReactNode } from 'react';
import type { Difficulty } from '../lib/settings';
import type { Rng } from '../lib/rng';

export type CategoryId = 'reaction' | 'shapes' | 'math' | 'words' | 'geo' | 'time' | 'music' | 'choice';

export interface CategoryDef {
  id: CategoryId;
  name: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'reaction', name: 'Reaktion & Timing' },
  { id: 'shapes', name: 'Farben & Formen' },
  { id: 'math', name: 'Zahlen & Mathe' },
  { id: 'words', name: 'Wörter & Sprache' },
  { id: 'geo', name: 'Geografie' },
  { id: 'time', name: 'Zeit' },
  { id: 'music', name: 'Musik & Klang' },
  { id: 'choice', name: 'Auswahlspiele' },
];

/** Context a game instance is created with. */
export interface GameCtx {
  rng: Rng;
  difficulty: Difficulty;
  /** Base interval between combinations in ms (tempo, already scaled for reading-heavy games) */
  intervalMs: number;
}

/** Size of the content box of one player face in px (already rotated). */
export interface FaceSize {
  w: number;
  h: number;
}

export interface ViewProps<V> {
  view: V;
  /** ms since the item was shown (game time, stops while paused) */
  t: number;
  size: FaceSize;
  /** true while the solution is displayed */
  solved: boolean;
}

/* ---------- Tap games: a stream of combinations, tap on a hit ---------- */

export interface StreamItem<V> {
  view: V;
  /** Whether tapping during this item is correct (ignored if `windows` is set) */
  hit: boolean;
  /** How long the item is shown (default: the game's interval) */
  durationMs?: number;
  /** Time windows (ms since start) in which a tap is correct, for continuous games */
  windows?: [number, number][];
  /** Text shown with the solution */
  explain?: string;
  /** Whether a running line shows the remaining time (default true) */
  line?: boolean;
  /** Side effect when shown (sound, vibration); may return a cleanup */
  effect?: () => void | (() => void);
}

export interface StreamInstance<V> {
  /** Next combination; the game tries to make it a hit if `wantHit` */
  next(wantHit: boolean): StreamItem<V>;
  /** Called after a tap or a missed hit (progressive games start over) */
  reset?(): void;
}

/* ---------- Choice games: pick the right answer ---------- */

export interface ChoiceOption {
  label?: string;
  /** Background color of the answer field */
  color?: string;
  node?: ReactNode;
}

export interface ChoiceItem<V> {
  view: V;
  options: ChoiceOption[];
  correct: number;
  explain?: string;
}

export interface ChoiceInstance<V> {
  next(optionCount: number): ChoiceItem<V>;
}

/* ---------- Timing games: everyone taps once, closest to an event wins ---------- */

export interface TimingRound<V> {
  view: V;
  /** Time of the event (ms since round start) */
  eventAt: number;
  /** before: only taps before the event count, later taps −1; absolute: closest either side */
  scoring: 'before' | 'absolute';
  /** Round ends this long after the event */
  tailMs: number;
  explain?: string;
  /** What the game showed at a tap (e.g. the clock time), added to the result */
  describeTap?: (t: number) => string;
}

export interface TimingInstance<V> {
  next(): TimingRound<V>;
}

interface GameBase {
  id: string;
  name: string;
  category: CategoryId;
  /** Explanation before the game (German) */
  rules: string;
  /** Reading-heavy games get 1.5x the interval ('hard': only on "schwer") */
  reading?: boolean | 'hard';
  /** No difficulty levels */
  noDifficulty?: boolean;
  /** Needs vibration or sound */
  needs?: 'vibration' | 'sound';
  /** Longer game: switch after 3 points or 4 rounds without point */
  long?: boolean;
  /** Tap games: the verdict (point, feedback, "Treffer"/"Kein Treffer") only comes this long after
   *  the solution starts, e.g. after a solution animation; the solution is shown that much longer (ms) */
  verdictDelayMs?: number;
  /** Extra time the solution is shown after the verdict (ms) */
  solutionExtraMs?: number;
}

export interface StreamGame<V = any> extends GameBase {
  kind: 'stream';
  create(ctx: GameCtx): StreamInstance<V>;
  View(props: ViewProps<V>): ReactNode;
}

export interface ChoiceGame<V = any> extends GameBase {
  kind: 'choice';
  create(ctx: GameCtx): ChoiceInstance<V>;
  View(props: ViewProps<V>): ReactNode;
}

export interface TimingGame<V = any> extends GameBase {
  kind: 'timing';
  create(ctx: GameCtx): TimingInstance<V>;
  View(props: ViewProps<V>): ReactNode;
}

export interface MashGame extends GameBase {
  kind: 'mash';
  durationMs: number;
}

export type GameDef = StreamGame | ChoiceGame | TimingGame | MashGame;
