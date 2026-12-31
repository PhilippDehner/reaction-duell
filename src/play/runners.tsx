import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef, type ReactNode } from 'react';
import type { ChoiceGame, ChoiceItem, GameCtx, MashGame, StreamGame, StreamItem, TimingGame, TimingRound } from '../games/types';
import { stopAllSounds } from '../lib/audio';
import { stopVibration } from '../lib/device';
import TimeLine from '../components/TimeLine';
import Board from './Board';
import type { FaceGeom } from './layout';
import type { GameClock } from './clock';
import { scoreMash, scoreTiming, wantHit, type RoundOutcome } from './engine';

export interface RunnerApi {
  tap(player: number): void;
  choose?(player: number, option: number): void;
}

export interface RunnerProps {
  ctx: GameCtx;
  clock: GameClock;
  faces: FaceGeom[];
  solutionMs: number;
  award: (player: number, delta: number) => void;
  /** Called when a round is complete; returns false if the game is over/changes */
  onRound: (outcome: RoundOutcome) => boolean;
  /** Wraps the content of a face (score, feedback, badges) */
  chrome: (player: number, content: ReactNode, extra?: { solution?: ReactNode; keyHint?: string }) => ReactNode;
  center: ReactNode;
  /** Keyboard hints on a PC: key per player */
  keyHints?: string[];
  /** Answer keys on a PC per player */
  optionKeys?: string[][];
}

/** Calls `tick` on every animation frame and re-renders. */
function useTicker(tick: () => void) {
  const [, force] = useReducer((x: number) => x + 1, 0);
  const ref = useRef(tick);
  ref.current = tick;
  useEffect(() => {
    let id = 0;
    const loop = () => {
      ref.current();
      force();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

function useCleanupSounds() {
  useEffect(
    () => () => {
      stopAllSounds();
      stopVibration();
    },
    [],
  );
}

/** `by`: index of the player who caused the result, when shown to the others. */
function Solution({ text, kind, by }: { text?: string; kind: 'ok' | 'err' | 'miss' | 'info'; by?: number }) {
  const title = kind === 'ok' ? 'Treffer!' : kind === 'err' ? 'Kein Treffer' : kind === 'miss' ? 'Verpasst!' : '';
  return (
    <div className={`solution solution-${by === undefined ? kind : 'info'}`}>
      {title && <strong>{by === undefined ? title : `Spieler ${by + 1}: ${kind === 'ok' ? 'richtig' : 'falsch'}`}</strong>}
      {text && <span>{text}</span>}
    </div>
  );
}

/* =================== Tap games =================== */

interface StreamState {
  item: StreamItem<unknown> | null;
  start: number;
  nonHits: number;
  phase: 'show' | 'solution';
  solEnd: number;
  solKind: 'ok' | 'err' | 'miss';
  outcome: RoundOutcome;
  frozenT: number;
  /** Time from which the verdict is shown */
  verdictAt: number;
  /** Player who tapped, null if the hit was missed */
  by: number | null;
  /** Point to award once the verdict is shown */
  pending: { player: number; delta: number } | null;
  stopped: boolean;
  cleanup?: (() => void) | void;
}

export const StreamRunner = forwardRef<RunnerApi, RunnerProps & { game: StreamGame }>(function StreamRunner(p, ref) {
  const inst = useRef(p.game.create(p.ctx));
  const s = useRef<StreamState>({ item: null, start: 0, nonHits: 0, phase: 'show', solEnd: 0, solKind: 'ok', outcome: 'none', frozenT: 0, verdictAt: 0, by: null, pending: null, stopped: false });
  useCleanupSounds();

  const show = () => {
    const st = s.current;
    st.cleanup?.();
    const hit = wantHit(p.ctx.rng, st.nonHits);
    st.item = inst.current.next(hit) as StreamItem<unknown>;
    st.start = p.clock.now();
    st.phase = 'show';
    st.cleanup = st.item.effect?.();
  };

  const isHitAt = (item: StreamItem<unknown>, t: number) => (item.windows ? item.windows.some(([a, b]) => t >= a && t <= b) : item.hit);

  const solve = (kind: StreamState['solKind'], outcome: RoundOutcome, t: number) => {
    const st = s.current;
    const delay = p.game.verdictDelayMs ?? 0;
    st.phase = 'solution';
    st.solKind = kind;
    st.outcome = outcome;
    st.by = null;
    st.frozenT = t;
    st.verdictAt = p.clock.now() + delay;
    st.solEnd = st.verdictAt + p.solutionMs + (p.game.solutionExtraMs ?? 0);
    st.cleanup?.();
    st.cleanup = undefined;
    stopAllSounds();
  };

  const finishRound = (outcome: RoundOutcome) => {
    const st = s.current;
    if (!p.onRound(outcome)) {
      st.stopped = true;
      return;
    }
    if (outcome !== 'none') inst.current.reset?.();
    show();
  };

  useTicker(() => {
    const st = s.current;
    if (st.stopped || p.clock.paused) return;
    if (!st.item) {
      show();
      return;
    }
    const now = p.clock.now();
    const t = now - st.start;
    if (st.phase === 'show') {
      const item = st.item;
      const dur = item.durationMs ?? p.ctx.intervalMs;
      const missedWindow = item.windows?.some(([, b]) => t > b);
      if (missedWindow || (t >= dur && !item.windows && item.hit)) {
        st.nonHits = 0;
        solve('miss', 'miss', t);
      } else if (t >= dur) {
        st.nonHits++;
        finishRound('none');
      }
    } else {
      if (st.pending && now >= st.verdictAt) {
        p.award(st.pending.player, st.pending.delta);
        st.pending = null;
      }
      if (now >= st.solEnd) finishRound(st.outcome);
    }
  });

  const tap = (player: number) => {
    const st = s.current;
    if (st.stopped || p.clock.paused || st.phase !== 'show' || !st.item) return;
    const t = p.clock.now() - st.start;
    const correct = isHitAt(st.item, t);
    st.nonHits = 0;
    solve(correct ? 'ok' : 'err', 'point', t);
    st.by = player;
    const delta = correct ? 1 : -1;
    if (p.game.verdictDelayMs) st.pending = { player, delta };
    else p.award(player, delta);
  };

  useImperativeHandle(ref, () => ({ tap }));

  const st = s.current;
  const item = st.item;
  const View = p.game.View;
  const now = p.clock.now();
  const t = st.phase === 'solution' ? st.frozenT : now - st.start;
  const dur = item?.durationMs ?? p.ctx.intervalMs;
  const showLine = item && item.line !== false && st.phase === 'show';
  return (
    <Board
      faces={p.faces}
      center={p.center}
      renderFace={(i, size) =>
        p.chrome(
          i,
          <>
            {item && <View view={item.view} t={t} size={size} solved={st.phase === 'solution'} />}
            {showLine && <TimeLine fraction={1 - t / dur} />}
          </>,
          {
            solution: st.phase === 'solution' && now >= st.verdictAt ? <Solution kind={st.solKind} text={st.item?.explain} by={st.by === null || st.by === i ? undefined : st.by} /> : undefined,
            keyHint: p.keyHints?.[i],
          },
        )
      }
      onTap={tap}
    />
  );
});

/* =================== Choice games =================== */

interface ChoiceState {
  item: ChoiceItem<unknown> | null;
  start: number;
  phase: 'show' | 'solution';
  solEnd: number;
  outcome: RoundOutcome;
  /** Player and option that ended the round */
  picked: { player: number; option: number } | null;
  stopped: boolean;
}

export const ChoiceRunner = forwardRef<RunnerApi, RunnerProps & { game: ChoiceGame; optionCount: number }>(function ChoiceRunner(p, ref) {
  const inst = useRef(p.game.create(p.ctx));
  const s = useRef<ChoiceState>({ item: null, start: 0, phase: 'show', solEnd: 0, outcome: 'none', picked: null, stopped: false });
  const duration = p.ctx.intervalMs * 1.5;

  const show = () => {
    const st = s.current;
    st.item = inst.current.next(p.optionCount) as ChoiceItem<unknown>;
    st.start = p.clock.now();
    st.phase = 'show';
    st.picked = null;
  };

  const solve = (outcome: RoundOutcome) => {
    const st = s.current;
    st.phase = 'solution';
    st.outcome = outcome;
    st.solEnd = p.clock.now() + p.solutionMs;
  };

  useTicker(() => {
    const st = s.current;
    if (st.stopped || p.clock.paused) return;
    if (!st.item) return show();
    const now = p.clock.now();
    if (st.phase === 'show' && now - st.start >= duration) solve('none');
    else if (st.phase === 'solution' && now >= st.solEnd) {
      if (!p.onRound(st.outcome)) st.stopped = true;
      else show();
    }
  });

  const choose = (player: number, option: number) => {
    const st = s.current;
    if (st.stopped || p.clock.paused || st.phase !== 'show' || !st.item || option >= st.item.options.length) return;
    const correct = option === st.item.correct;
    p.award(player, correct ? 1 : -1);
    st.picked = { player, option };
    solve('point');
  };

  useImperativeHandle(ref, () => ({ tap() {}, choose }));

  const st = s.current;
  const item = st.item;
  const View = p.game.View;
  const t = p.clock.now() - st.start;
  return (
    <Board
      faces={p.faces}
      center={p.center}
      renderFace={(i, size) => {
        const n = item?.options.length ?? 0;
        const cols = n <= 2 ? 2 : n === 4 ? 2 : 3;
        return p.chrome(
          i,
          item && (
            <div className="choice">
              <div className="choice-question">
                <View view={item.view} t={t} size={{ w: size.w, h: size.h * 0.42 }} solved={st.phase === 'solution'} />
              </div>
              {st.phase === 'show' && <TimeLine fraction={1 - t / duration} className="timeline-inline" />}
              <div className="choice-options" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                {item.options.map((o, k) => {
                  const solved = st.phase === 'solution';
                  const cls = solved && k === item.correct ? 'opt-correct' : solved && st.picked?.player === i && st.picked.option === k ? 'opt-wrong' : '';
                  return (
                    <button
                      key={k}
                      className={`option ${cls}`}
                      style={o.color ? { background: o.color } : undefined}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        choose(i, k);
                      }}
                    >
                      {o.label}
                      {o.node}
                      {p.optionKeys?.[i]?.[k] && <span className="key-hint">{p.optionKeys[i][k]}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ),
          {
            solution:
              st.phase === 'solution' && item ? (
                st.picked ? (
                  <Solution kind={st.picked.option === item.correct ? 'ok' : 'err'} text={item.explain} by={st.picked.player === i ? undefined : st.picked.player} />
                ) : (
                  <Solution kind="info" text={['Zeit abgelaufen', item.explain].filter(Boolean).join(' · ')} />
                )
              ) : undefined,
          },
        );
      }}
    />
  );
});

/* =================== Timing games =================== */

interface TimingState {
  round: TimingRound<unknown> | null;
  start: number;
  taps: (number | null)[];
  phase: 'run' | 'solution';
  solEnd: number;
  deltas: number[];
  stopped: boolean;
}

function formatOffset(ms: number): string {
  const s = Math.abs(ms / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return ms <= 0 ? `${s} s zu früh` : `${s} s zu spät`;
}

export const TimingRunner = forwardRef<RunnerApi, RunnerProps & { game: TimingGame }>(function TimingRunner(p, ref) {
  const inst = useRef(p.game.create(p.ctx));
  const players = p.faces.length;
  const s = useRef<TimingState>({ round: null, start: 0, taps: [], phase: 'run', solEnd: 0, deltas: [], stopped: false });

  const start = () => {
    const st = s.current;
    st.round = inst.current.next() as TimingRound<unknown>;
    st.start = p.clock.now() + 600;
    st.taps = new Array(players).fill(null);
    st.phase = 'run';
  };

  useTicker(() => {
    const st = s.current;
    if (st.stopped || p.clock.paused) return;
    if (!st.round) return start();
    const now = p.clock.now();
    // Round ends after the event, or as soon as everyone has tapped
    if (st.phase === 'run' && (now - st.start >= st.round.eventAt + st.round.tailMs || st.taps.every((x) => x !== null))) {
      st.deltas = scoreTiming(st.taps, st.round.eventAt, st.round.scoring);
      st.deltas.forEach((d, i) => d !== 0 && p.award(i, d));
      st.phase = 'solution';
      st.solEnd = now + p.solutionMs + 500;
    } else if (st.phase === 'solution' && now >= st.solEnd) {
      const outcome: RoundOutcome = st.deltas.some((d) => d !== 0) ? 'point' : 'none';
      if (!p.onRound(outcome)) st.stopped = true;
      else start();
    }
  });

  const tap = (player: number) => {
    const st = s.current;
    if (st.stopped || p.clock.paused || st.phase !== 'run' || !st.round) return;
    const t = p.clock.now() - st.start;
    if (t < 0 || st.taps[player] !== null) return;
    st.taps[player] = t;
  };

  useImperativeHandle(ref, () => ({ tap }));

  const st = s.current;
  const round = st.round;
  const View = p.game.View;
  const solved = st.phase === 'solution';
  // Negative before the round starts (short lead-in); views handle that themselves
  const t = solved && round ? round.eventAt + round.tailMs : p.clock.now() - st.start;
  return (
    <Board
      faces={p.faces}
      center={p.center}
      onTap={tap}
      renderFace={(i, size) => {
        const tapT = st.taps[i];
        let solution: ReactNode;
        if (solved && round) {
          const d = st.deltas[i];
          const text =
            tapT === null ? 'Nicht getippt' : round.describeTap ? `${round.describeTap(tapT)} · ${formatOffset(tapT - round.eventAt)}` : formatOffset(tapT - round.eventAt);
          solution = <Solution kind={d > 0 ? 'ok' : d < 0 ? 'err' : 'info'} text={text} />;
        }
        return p.chrome(
          i,
          <>
            {/* Solution: each player sees the moment of their own tap */}
            {round && <View view={round.view} t={solved && tapT !== null ? tapT : t} size={size} solved={solved} />}
            {!solved && tapT !== null && <div className="tapped-badge">getippt</div>}
          </>,
          { solution, keyHint: p.keyHints?.[i] },
        );
      }}
    />
  );
});

/* =================== Fast tapping =================== */

export const MashRunner = forwardRef<RunnerApi, RunnerProps & { game: MashGame }>(function MashRunner(p, ref) {
  const players = p.faces.length;
  const s = useRef({ start: -1, counts: new Array(players).fill(0) as number[], phase: 'run' as 'run' | 'solution', solEnd: 0, deltas: [] as number[], stopped: false });

  useTicker(() => {
    const st = s.current;
    if (st.stopped || p.clock.paused) return;
    const now = p.clock.now();
    if (st.start < 0) {
      st.start = now + 800;
      return;
    }
    if (st.phase === 'run' && now - st.start >= p.game.durationMs) {
      st.deltas = scoreMash(st.counts);
      st.deltas.forEach((d, i) => d !== 0 && p.award(i, d));
      st.phase = 'solution';
      st.solEnd = now + p.solutionMs + 1000;
    } else if (st.phase === 'solution' && now >= st.solEnd) {
      if (!p.onRound(st.deltas.some((d) => d !== 0) ? 'point' : 'none')) st.stopped = true;
      else {
        st.start = now + 800;
        st.counts = new Array(players).fill(0);
        st.phase = 'run';
      }
    }
  });

  const tap = (player: number) => {
    const st = s.current;
    if (st.stopped || p.clock.paused || st.phase !== 'run') return;
    if (p.clock.now() < st.start) return;
    st.counts[player]++;
  };

  useImperativeHandle(ref, () => ({ tap }));

  const st = s.current;
  const now = p.clock.now();
  const running = st.phase === 'run' && st.start >= 0 && now >= st.start;
  const max = Math.max(...st.counts);
  return (
    <Board
      faces={p.faces}
      center={p.center}
      onTap={tap}
      renderFace={(i) =>
        p.chrome(
          i,
          <>
            <div className="g-center">
              <div className="g-big" style={{ fontSize: '30cqmin' }}>
                {st.counts[i]}
              </div>
              {!running && st.phase === 'run' && <div className="g-task">Gleich geht’s los …</div>}
            </div>
            {running && <TimeLine fraction={1 - (now - st.start) / p.game.durationMs} />}
          </>,
          {
            solution:
              st.phase === 'solution' ? (
                <Solution
                  kind={st.deltas[i] > 0 ? 'ok' : 'info'}
                  text={st.deltas[i] > 0 ? `${st.counts[i]} Tipps – die meisten!` : `${st.counts[i]} Tipps (Bestwert ${max})`}
                />
              ) : undefined,
            keyHint: p.keyHints?.[i],
          },
        )
      }
    />
  );
});
