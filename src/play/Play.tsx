import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { GAME_BY_ID, GAMES, isReading } from '../games/registry';
import type { GameCtx, GameDef } from '../games/types';
import { feedbackBeep, stopAllSounds, unlockAudio } from '../lib/audio';
import { canVibrate, isPC, stopVibration, vibrate } from '../lib/device';
import { createRng } from '../lib/rng';
import { DIFFICULTY_LABEL, gameSetting, getSettings, setSettings, TEMPO_MS, type Difficulty, type LayoutMode, type PlayerCount } from '../lib/settings';
import Icon from '../components/Icon';
import Dialog from '../components/Dialog';
import Board, { useViewport, type Flash } from './Board';
import { GameClock } from './clock';
import { afterRound, NEW_SWITCH_STATE, nextRun, places, winner, type RoundOutcome, type SwitchState } from './engine';
import { boardCenter, computeLayout, fullFaces, introLayout } from './layout';
import Intro from './Intro';
import { APP_BACK_EVENT } from '../lib/backNav';
import { useWakeLock } from '../lib/wakeLock';
import { ChoiceRunner, MashRunner, StreamRunner, TimingRunner, type RunnerApi, type RunnerProps } from './runners';
import { clearSession, saveSession, type SavedSession } from './session';

type Phase = 'layout' | 'intro' | 'play' | 'end';
type PauseView = 'menu' | 'rules';

/** Lead-in after a pause, so nobody is surprised by the running game */
const RESUME_MS = 1500;
/** Taps right after the explanation appears still belong to the previous round */
const INTRO_GUARD_MS = 700;

/** Seed from the URL (?seed=123) for reproducible test runs; otherwise truly random. */
function urlSeed(): number | undefined {
  const m = /[?&]seed=(\d+)/.exec(window.location.search);
  return m ? Number(m[1]) : undefined;
}

/** Games that can run on this device. */
export function availableGames(pc: boolean): GameDef[] {
  return GAMES.filter((g) => (g.needs === 'vibration' ? canVibrate() && !pc : true));
}

export function activeGameIds(pc: boolean): string[] {
  const s = getSettings();
  const available = availableGames(pc);
  const active = available.filter((g) => gameSetting(s, g.id).enabled).map((g) => g.id);
  return active.length ? active : available.map((g) => g.id);
}

/** Shown once per app start before the first sound game. */
let soundHintShown = false;

const P1_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH'];
const P2_KEYS = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'];
const P1_LABELS = ['A', 'S', 'D', 'F', 'G', 'H'];
const P2_LABELS = ['J', 'K', 'L', 'Ö', 'Ä', '#'];

/** Answers in choice games per difficulty */
const OPTION_COUNT: Record<Difficulty, number> = { 1: 2, 2: 4, 3: 6 };

/** Test mode: step through single games without winning or automatic game switching. */
export interface TestOptions {
  ids: string[];
  start: number;
  difficulty: Difficulty;
}

export default function Play({
  players: requestedPlayers,
  resume,
  test,
  onExit,
}: {
  players: PlayerCount;
  resume?: SavedSession;
  test?: TestOptions;
  onExit: () => void;
}) {
  const pc = useMemo(isPC, []);
  const players: PlayerCount = pc ? 2 : (resume?.players ?? requestedPlayers);
  const settings = getSettings();
  const needsLayoutChoice = !pc && players > 2 && !resume && !test;
  const [testIndex, setTestIndex] = useState(test?.start ?? 0);
  const [testDifficulty, setTestDifficulty] = useState<Difficulty>(test?.difficulty ?? 2);
  const [mode, setMode] = useState<LayoutMode>(resume?.mode ?? (players > 2 ? settings.layoutModes[players as 3 | 4] : 'A'));
  const [phase, setPhase] = useState<Phase>(needsLayoutChoice ? 'layout' : 'intro');
  const [scores, setScores] = useState<number[]>(resume?.scores ?? new Array(players).fill(0));
  const [gameId, setGameId] = useState<string | null>(resume?.gameId ?? null);
  const [gameSeq, setGameSeq] = useState(0);
  const [pause, setPause] = useState<PauseView | 'resuming' | null>(null);
  /** Players who confirmed the explanation */
  const [ready, setReady] = useState<boolean[]>(new Array(players).fill(false));
  const [testRun, setTestRun] = useState(false);
  const [flashes, setFlashes] = useState<(Flash | null)[]>(new Array(players).fill(null));

  const clock = useRef(new GameClock()).current;
  const rng = useRef(createRng(urlSeed())).current;
  const runner = useRef<RunnerApi>(null);
  const switchState = useRef<SwitchState>(NEW_SWITCH_STATE);
  const scoresRef = useRef(scores);
  const testRunRef = useRef(false);
  const runRef = useRef<{ run: string[]; index: number }>({ run: resume?.run ?? [], index: resume?.runIndex ?? 0 });
  const phaseStart = useRef(0);

  useWakeLock();

  const { W, H } = useViewport();
  const faces = useMemo(() => computeLayout(W, H, players, mode, pc), [W, H, players, mode, pc]);
  const introFaces = useMemo(() => introLayout(faces), [faces]);
  const center = useMemo(() => boardCenter(W, H, players, mode, pc), [W, H, players, mode, pc]);

  const save = useCallback(
    (gid: string | null, sc: number[]) => {
      if (test) return;
      saveSession({ players, mode, scores: sc, run: runRef.current.run, runIndex: runRef.current.index, gameId: gid });
    },
    [players, mode],
  );

  /** Picks the next game: every active game once per run, no direct repetition. */
  const pickNextGame = useCallback(() => {
    if (test) return test.ids[testIndex];
    const r = runRef.current;
    const active = activeGameIds(pc);
    // Skip games that were switched off since the run started
    while (r.index < r.run.length && !active.includes(r.run[r.index])) r.index++;
    if (r.index >= r.run.length) {
      r.run = nextRun(active, rng, gameId);
      r.index = 0;
    }
    const id = r.run[r.index++];
    return id;
  }, [pc, rng, gameId, test, testIndex]);

  const startIntro = useCallback(
    (id: string) => {
      setGameId(id);
      switchState.current = NEW_SWITCH_STATE;
      testRunRef.current = false;
      setTestRun(false);
      phaseStart.current = clock.now();
      setReady(new Array(players).fill(false));
      setPhase('intro');
      save(id, scoresRef.current);
    },
    [clock, save, players],
  );

  // First game (also when resuming)
  useEffect(() => {
    if (phase === 'intro' && gameId === null) startIntro(pickNextGame());
    else if (phase === 'intro' && phaseStart.current === 0) phaseStart.current = clock.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Pause ---------- */

  const doPause = useCallback(() => {
    if (phase === 'end' || phase === 'layout') return;
    clock.pause();
    stopAllSounds();
    stopVibration();
    setPause('menu');
  }, [clock, phase]);

  // System back button: pause menu while playing, leave the game on the layout choice and end screen
  useEffect(() => {
    const onBack = () => {
      if (phase === 'end' || phase === 'layout') onExit();
      else doPause();
    };
    window.addEventListener(APP_BACK_EVENT, onBack);
    return () => window.removeEventListener(APP_BACK_EVENT, onBack);
  }, [phase, doPause, onExit]);

  const resumeNow = useCallback(() => {
    clock.resume();
    setPause(null);
  }, [clock]);

  /** A running game continues after a short lead-in, the explanation right away. */
  const doResume = () => {
    if (phase === 'play') setPause('resuming');
    else resumeNow();
  };

  useEffect(() => {
    if (pause !== 'resuming') return;
    const id = setTimeout(resumeNow, RESUME_MS);
    return () => clearTimeout(id);
  }, [pause, resumeNow]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) doPause();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', doPause);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', doPause);
    };
  }, [doPause]);

  /* ---------- Scoring ---------- */

  const award = useCallback(
    (player: number, delta: number) => {
      const s = getSettings();
      if (s.feedbackSound) feedbackBeep(delta > 0);
      if (s.vibration && canVibrate()) vibrate(delta > 0 ? 40 : [80, 60, 80]);
      setFlashes((f) => f.map((x, i) => (i === player ? { delta, until: performance.now() + 900 } : x)));
      if (testRunRef.current) return;
      const next = scoresRef.current.map((v, i) => (i === player ? v + delta : v));
      scoresRef.current = next;
      setScores(next);
      save(gameId, next);
    },
    [save, gameId],
  );

  const onRound = useCallback(
    (outcome: RoundOutcome): boolean => {
      if (test) return true;
      if (testRunRef.current) {
        if (outcome === 'point') {
          testRunRef.current = false;
          setTestRun(false);
          switchState.current = NEW_SWITCH_STATE;
        }
        return true;
      }
      if (winner(scoresRef.current, getSettings().target) !== null) {
        clearSession();
        setPhase('end');
        return false;
      }
      const game = gameId ? GAME_BY_ID[gameId] : null;
      const r = afterRound(switchState.current, outcome, !!game?.long || game?.kind !== 'stream');
      switchState.current = r.state;
      if (r.switchGame) {
        startIntro(pickNextGame());
        return false;
      }
      return true;
    },
    [gameId, pickNextGame, startIntro, test],
  );

  // Flashes expire
  useEffect(() => {
    if (!flashes.some((f) => f)) return;
    const id = setTimeout(() => setFlashes((f) => f.map((x) => (x && x.until > performance.now() ? x : null))), 120);
    return () => clearTimeout(id);
  }, [flashes]);

  /* ---------- Intro timing ---------- */

  const [, setTick] = useState(0);
  useEffect(() => {
    if (phase !== 'intro') return;
    let id = 0;
    const loop = () => {
      const elapsed = clock.now() - phaseStart.current;
      if (!clock.paused) {
        if (elapsed >= getSettings().introSeconds * 1000) {
          setPhase('play');
          return;
        }
      }
      setTick((x) => x + 1);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [phase, clock]);

  // Everyone is ready: no need to wait for the end of the explanation time
  useEffect(() => {
    if (phase === 'intro' && ready.every(Boolean)) setPhase('play');
  }, [phase, ready]);

  const chooseMode = (m: LayoutMode) => {
    setMode(m);
    setSettings((s) => ({ layoutModes: { ...s.layoutModes, [players]: m } }));
  };

  /** Test mode: jump to another game of the list (wraps around). */
  const goTestGame = (delta: number) => {
    if (!test) return;
    const i = (testIndex + delta + test.ids.length) % test.ids.length;
    setTestIndex(i);
    setGameSeq((x) => x + 1);
    startIntro(test.ids[i]);
  };

  /* ---------- Input ---------- */

  const tap = (player: number) => {
    unlockAudio();
    if (pause) return;
    if (phase === 'intro') {
      if (clock.now() - phaseStart.current < INTRO_GUARD_MS) return;
      // Test mode is mostly used alone: one tap is enough
      if (test) setPhase('play');
      else setReady((r) => r.map((x, i) => x || i === player));
      return;
    }
    if (phase === 'play') runner.current?.tap(player);
  };

  useEffect(() => {
    if (!pc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Escape') {
        // A focused button in the menu is operated with the space key as usual
        if (e.code === 'Space' && pause && e.target instanceof HTMLButtonElement && e.target.closest('.dialog')) return;
        if (phase === 'end') return;
        e.preventDefault();
        if (pause === 'rules') setPause('menu');
        else if (pause === 'menu') doResume();
        else doPause();
        return;
      }
      if (pause || phase === 'end') return;
      if (test && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        goTestGame(e.code === 'ArrowLeft' ? -1 : 1);
        return;
      }
      let player = -1;
      if (e.code === 'ControlLeft') player = 0;
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'ControlRight') player = 1;
      if (player >= 0) {
        e.preventDefault();
        tap(player);
        return;
      }
      const k1 = P1_KEYS.indexOf(e.code);
      const k2 = P2_KEYS.indexOf(e.code);
      if (k1 < 0 && k2 < 0) return;
      if (phase === 'intro') tap(k1 >= 0 ? 0 : 1);
      else if (phase === 'play') {
        e.preventDefault();
        if (k1 >= 0) runner.current?.choose?.(0, k1);
        else runner.current?.choose?.(1, k2);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------- Face chrome ---------- */

  const now = performance.now();
  const chrome = (player: number, content: ReactNode, extra?: { solution?: ReactNode; keyHint?: string; headCenter?: boolean }) => {
    const f = flashes[player];
    const flash = f && f.until > now ? f : null;
    return (
      <div className="face-inner">
        <div className={`face-head ${extra?.headCenter ? 'face-head-center' : ''}`}>
          <span>Spieler {player + 1}</span>
          <span className="face-score">
            {scores[player]}
            {!test && <small> / {settings.target}</small>}
          </span>
        </div>
        <div className="face-body">{content}</div>
        {extra?.solution}
        {testRun && <div className="testrun-badge">Testlauf</div>}
        {pause === 'resuming' && (
          <div className="resume-badge">
            <span>Gleich geht’s weiter …</span>
          </div>
        )}
        {flash && <div className={`flash ${flash.delta > 0 ? 'flash-plus' : 'flash-minus'}`}>{flash.delta > 0 ? '+1' : '−1'}</div>}
        {extra?.keyHint && <span className="key-hint key-hint-corner">{extra.keyHint}</span>}
      </div>
    );
  };

  const pauseButton = (
    <button className={`pause-button${test ? ' pause-test' : ''}`} aria-label="Pause" onPointerDown={(e) => e.stopPropagation()} onClick={doPause}>
      <Icon name="pause" size={30} />
    </button>
  );

  const game = gameId ? GAME_BY_ID[gameId] : null;
  const keyHints = pc ? ['Strg links', 'Enter / Strg rechts'] : undefined;

  /* ---------- Phases ---------- */

  let content: ReactNode;

  if (phase === 'layout') {
    content = (
      <Board
        faces={fullFaces(faces)}
        renderFace={(i) => (
          <div className="face-inner">
            {/* At the player's own edge, so the dialog in the middle does not cover it */}
            <div className="g-center seat-name">
              <div className="g-big">Spieler {i + 1}</div>
            </div>
          </div>
        )}
        center={
          <div className="layout-choice" onPointerDown={(e) => e.stopPropagation()}>
            <strong>Wie sitzt ihr?</strong>
            <div className="layout-options" role="group" aria-label="Aufteilung">
              {(['A', 'B'] as const).map((m) => (
                <button key={m} className={mode === m ? 'active' : ''} aria-pressed={mode === m} onClick={() => chooseMode(m)}>
                  <LayoutIcon players={players} mode={m} />
                  {m}
                </button>
              ))}
            </div>
            <button className="primary" onClick={() => startIntro(pickNextGame())}>
              Los geht’s
            </button>
            <button onClick={onExit}>Abbrechen</button>
          </div>
        }
      />
    );
  } else if (phase === 'intro' && game) {
    const elapsed = clock.now() - phaseStart.current;
    const hint = game.needs === 'sound' && !soundHintShown;
    const optionCount = OPTION_COUNT[test ? testDifficulty : gameSetting(settings, game.id).difficulty];
    const introKeys = game.kind === 'choice' && pc ? [P1_LABELS, P2_LABELS].map((l) => l.slice(0, optionCount).join(' ')) : keyHints;
    content = (
      <Board
        faces={introFaces}
        onTap={tap}
        center={pauseButton}
        renderFace={(i, size) =>
          chrome(
            i,
            <Intro
              game={game}
              soundHint={hint}
              ready={ready[i]}
              waiting={ready.filter((x) => !x).length}
              keys={introKeys?.[i]}
              fraction={1 - elapsed / (getSettings().introSeconds * 1000)}
              size={size}
            />,
            // Turned upright: the head's corners would lie under the pause button
            { headCenter: introFaces[i].rot !== faces[i].rot },
          )
        }
      />
    );
  } else if (phase === 'play' && game) {
    if (game.needs === 'sound') soundHintShown = true;
    const gs = test ? { enabled: true, difficulty: testDifficulty } : gameSetting(getSettings(), game.id);
    const ctx: GameCtx = {
      rng,
      difficulty: game.noDifficulty ? 2 : gs.difficulty,
      intervalMs: TEMPO_MS[getSettings().tempo] * (isReading(game, gs.difficulty) ? 1.5 : 1),
    };
    const props: RunnerProps = {
      ctx,
      clock,
      faces,
      solutionMs: getSettings().solutionSeconds * 1000,
      award,
      onRound,
      chrome,
      center: pauseButton,
      keyHints,
      optionKeys: pc ? [P1_LABELS, P2_LABELS] : undefined,
    };
    const key = `${game.id}-${gameSeq}`;
    content =
      game.kind === 'stream' ? (
        <StreamRunner key={key} ref={runner} game={game} {...props} />
      ) : game.kind === 'choice' ? (
        <ChoiceRunner key={key} ref={runner} game={game} optionCount={OPTION_COUNT[gs.difficulty]} {...props} />
      ) : game.kind === 'timing' ? (
        <TimingRunner key={key} ref={runner} game={game} {...props} />
      ) : (
        <MashRunner key={key} ref={runner} game={game} {...props} />
      );
  } else if (phase === 'end') {
    const pl = places(scores);
    content = (
      <Board
        faces={faces}
        renderFace={(i) => (
          <div className={`face-inner end-face ${pl[i] === 1 ? 'end-winner' : ''}`}>
            <div className="g-center">
              {pl[i] === 1 && <Icon name="trophy" size="22cqmin" color="#f5b400" />}
              <div className="g-big" style={{ fontSize: '15cqmin' }}>
                {pl[i]}. Platz
              </div>
              <div className="g-big" style={{ fontSize: '9cqmin' }}>
                {scores[i]} {Math.abs(scores[i]) === 1 ? 'Punkt' : 'Punkte'}
              </div>
            </div>
          </div>
        )}
        center={
          <div className="end-buttons" onPointerDown={(e) => e.stopPropagation()}>
            <button
              className="primary"
              onClick={() => {
                const zero = new Array(players).fill(0);
                scoresRef.current = zero;
                setScores(zero);
                runRef.current = { run: [], index: 0 };
                setGameSeq((x) => x + 1);
                startIntro(pickNextGame());
              }}
            >
              Nochmal spielen
            </button>
            <button onClick={onExit}>Zum Menü</button>
          </div>
        }
      />
    );
  }

  return (
    <div
      className="play"
      // The pause button may sit off the middle (3 players); dialogs (layout choice, end) stay centered
      style={phase === 'intro' || phase === 'play' ? ({ '--center-x': `${center.x}px`, '--center-y': `${center.y}px` } as CSSProperties) : undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      {content}
      {pause && pause !== 'resuming' && game && (
        <PauseMenu
          view={pause}
          game={game}
          test={
            test && {
              position: `${testIndex + 1} / ${test.ids.length}`,
              difficulty: game.noDifficulty ? null : testDifficulty,
              onDifficulty: (d) => {
                setTestDifficulty(d);
                setGameSeq((x) => x + 1);
              },
              onPrev: () => {
                resumeNow();
                goTestGame(-1);
              },
              onNext: () => {
                resumeNow();
                goTestGame(1);
              },
            }
          }
          layout={
            !test && !pc && players > 2
              ? {
                  players,
                  mode,
                  onChange: (m) => {
                    chooseMode(m);
                    saveSession({ players, mode: m, scores: scoresRef.current, run: runRef.current.run, runIndex: runRef.current.index, gameId });
                  },
                }
              : undefined
          }
          onView={setPause}
          onResume={doResume}
          onTestRun={() => {
            testRunRef.current = true;
            setTestRun(true);
            switchState.current = NEW_SWITCH_STATE;
            if (phase === 'intro') setPhase('play');
            setGameSeq((x) => x + 1);
            resumeNow();
          }}
          onSkip={() => {
            resumeNow();
            setGameSeq((x) => x + 1);
            startIntro(pickNextGame());
          }}
          // The game stays saved and can be continued from the home screen
          onQuit={onExit}
        />
      )}
    </div>
  );
}

interface TestMenu {
  position: string;
  difficulty: Difficulty | null;
  onDifficulty: (d: Difficulty) => void;
  onPrev: () => void;
  onNext: () => void;
}

function PauseMenu({
  view,
  game,
  test,
  layout,
  onView,
  onResume,
  onTestRun,
  onSkip,
  onQuit,
}: {
  view: PauseView;
  game: GameDef;
  test?: TestMenu;
  layout?: { players: PlayerCount; mode: LayoutMode; onChange: (m: LayoutMode) => void };
  onView: (v: PauseView) => void;
  onResume: () => void;
  onTestRun: () => void;
  onSkip: () => void;
  onQuit: () => void;
}) {
  return (
    <Dialog
      key={view}
      title={view === 'rules' ? game.name : test ? 'Testmodus' : 'Pause'}
      onClose={view === 'rules' ? () => onView('menu') : onResume}
      keepOnBackdrop
    >
        {view === 'menu' && test && (
          <>
            <p className="muted small">
              Spiel {test.position}: {game.name}
            </p>
            <button className="primary" onClick={onResume}>
              Weiter
            </button>
            <div className="test-nav">
              <button onClick={test.onPrev}>Vorheriges</button>
              <button onClick={test.onNext}>Nächstes</button>
            </div>
            {test.difficulty !== null && (
              <div className="segmented" role="group" aria-label="Schwierigkeit">
                {([1, 2, 3] as const).map((d) => (
                  <button key={d} className={test.difficulty === d ? 'active' : ''} aria-pressed={test.difficulty === d} onClick={() => test.onDifficulty(d)}>
                    {DIFFICULTY_LABEL[d]}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => onView('rules')}>Regel: {game.name}</button>
            <button className="danger" onClick={onQuit}>
              Zur Spieleliste
            </button>
          </>
        )}
        {view === 'menu' && !test && (
          <>
            <button className="primary" onClick={onResume}>
              Weiter
            </button>
            {layout && (
              <div className="segmented layout-switch" role="group" aria-label="Aufteilung">
                {(['A', 'B'] as const).map((m) => (
                  <button key={m} className={layout.mode === m ? 'active' : ''} aria-pressed={layout.mode === m} onClick={() => layout.onChange(m)}>
                    <LayoutIcon players={layout.players} mode={m} />
                    {m}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => onView('rules')}>Regel: {game.name}</button>
            <button onClick={onTestRun}>Testlauf ohne Punkte</button>
            <button onClick={onSkip}>Spiel überspringen</button>
            <button onClick={onQuit}>Zum Menü</button>
            <p className="muted small">Der Spielstand bleibt gespeichert.</p>
          </>
        )}
        {view === 'rules' && (
          <>
            <p>{game.rules}</p>
            <button className="primary" onClick={() => onView('menu')}>
              Zurück
            </button>
          </>
        )}
    </Dialog>
  );
}

/** Small pictogram of a layout mode. */
export function LayoutIcon({ players, mode }: { players: PlayerCount; mode: LayoutMode }) {
  const rects: [number, number, number, number][] =
    players === 3
      ? mode === 'A'
        ? [[1, 1, 20, 9.5], [1, 11.5, 15, 5], [1, 17.5, 20, 9.5]]
        : [[1, 1, 9, 26], [12, 1, 9, 12.5], [12, 14.5, 9, 12.5]]
      : mode === 'A'
        ? [[1, 1, 20, 6], [1, 8, 9.5, 12], [11.5, 8, 9.5, 12], [1, 21, 20, 6]]
        : [[1, 1, 9.5, 12.5], [11.5, 1, 9.5, 12.5], [1, 14.5, 9.5, 12.5], [11.5, 14.5, 9.5, 12.5]];
  // Dots show where the players sit
  const seats: [number, number][] =
    players === 3
      ? mode === 'A'
        ? [[2.5, 14], [20, 2.5], [20, 25.5]]
        : [[2.5, 14], [19.5, 7], [19.5, 21]]
      : mode === 'A'
        ? [[11, 2.5], [2.5, 14], [19.5, 14], [11, 25.5]]
        : [[2.5, 2.5], [19.5, 2.5], [2.5, 25.5], [19.5, 25.5]];
  return (
    <svg viewBox="0 0 22 28" width="26" height="33" aria-hidden="true">
      {rects.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="1.5" fill="none" stroke="currentColor" strokeWidth="1" />
      ))}
      {seats.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="currentColor" />
      ))}
    </svg>
  );
}
