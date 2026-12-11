import { vibrate } from '../lib/device';
import type { MashGame, StreamGame, TimingGame } from './types';
import { Big, Center } from './parts';
import Icon from '../components/Icon';


/* ---------- Signal ---------- */

const GREEN = '#22c55e';
const DECOYS_2 = ['#ef4444', '#3b82f6', '#eab308', '#f97316', '#a855f7'];
const DECOYS_3 = [...DECOYS_2, '#9acd32', '#14b8a6', '#84cc16', '#0d9488'];

export const signal: StreamGame<{ color: string | null; colorMs: number }> = {
  kind: 'stream',
  id: 'signal',
  name: 'Signal',
  category: 'reaction',
  rules: 'Der Bildschirm ist grau. Tippt, sobald er grün wird (wie der kleine Kreis oben) – nicht vorher! Andere Farben zählen nicht.',
  create({ rng, difficulty, intervalMs }) {
    return {
      next(wantHit) {
        if (wantHit) return { view: { color: GREEN, colorMs: Infinity }, hit: true, durationMs: intervalMs, line: false, explain: 'Grün!' };
        // Grey, or (from medium) a short flash of another colour that turns back to grey
        if (difficulty === 1 || rng.chance(0.35)) return { view: { color: null, colorMs: 0 }, hit: false, durationMs: rng.int(700, 2200), line: false };
        const colorMs = rng.int(450, 900);
        const color = rng.pick(difficulty === 2 ? DECOYS_2 : DECOYS_3);
        return { view: { color, colorMs }, hit: false, durationMs: colorMs + rng.int(600, 1600), line: false };
      },
    };
  },
  View({ view, t }) {
    const color = view.color && t < view.colorMs ? view.color : 'var(--zone)';
    return (
      <div className="g-fill" style={{ background: color }}>
        {/* Reference: this is the green to tap on */}
        <div className="signal-ref" style={{ background: GREEN }} />
      </div>
    );
  },
};

/* ---------- Schnelltippen ---------- */

export const mash: MashGame = {
  kind: 'mash',
  id: 'mash',
  name: 'Schnelltippen',
  category: 'reaction',
  rules: 'Tippt 5 Sekunden lang so schnell ihr könnt! Wer am häufigsten tippt, bekommt den Punkt.',
  noDifficulty: true,
  long: true,
  durationMs: 5000,
};

/* ---------- Kollision ---------- */

interface CollisionView {
  eventAt: number;
  speed: number;
  zone: number;
  /** Ball radius (fraction of the width) */
  radius: number;
}

export const collision: TimingGame<CollisionView> = {
  kind: 'timing',
  id: 'collision',
  name: 'Kollision',
  category: 'reaction',
  rules:
    'Zwei Kugeln fliegen aufeinander zu, der Treffpunkt ist verdeckt. Jeder tippt einmal: Wer am knappsten vor dem Zusammenstoß tippt, bekommt +1. Wer danach tippt, bekommt −1.',
  long: true,
  create({ rng, difficulty }) {
    const speed = [0, 0.11, 0.17, 0.25][difficulty];
    const zone = [0, 0.2, 0.32, 0.45][difficulty];
    return {
      next() {
        const eventAt = Math.round((0.47 / speed) * 1000 + rng.int(0, 1200));
        return { view: { eventAt, speed, zone, radius: [0, 0.07, 0.06, 0.045][difficulty] }, eventAt, scoring: 'before', tailMs: 1000 };
      },
    };
  },
  View({ view, t: rawT, size, solved }) {
    const t = Math.max(0, rawT);
    const dt = (view.eventAt - t) / 1000;
    const gap = Math.max(0, view.speed * dt);
    const W = size.w;
    const H = Math.max(40, size.h * 0.4);
    const r = Math.min(view.radius * W, H * 0.4);
    const xl = W / 2 - r - gap * W;
    const xr = W / 2 + r + gap * W;
    const hit = t >= view.eventAt;
    return (
      <div className="g-fill">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: H }}>
          <circle cx={xl} cy={H / 2} r={r} fill="#e53935" />
          <circle cx={xr} cy={H / 2} r={r} fill="#1e88e5" />
          {/* Solution (at the moment of the player's tap): zone uncovered, collision point marked */}
          {!solved && <rect x={(0.5 - view.zone / 2) * W} y="0" width={view.zone * W} height={H} fill="var(--zone)" rx="6" />}
          {solved && <circle cx={W / 2} cy={H / 2} r={r * 2.2} fill="none" stroke="#f59e0b" strokeWidth="5" strokeDasharray={hit ? undefined : '8 6'} />}
        </svg>
      </div>
    );
  },
};

/* ---------- Countdown ---------- */

interface CountdownView {
  from: number;
  hideAt: number;
}

export const countdown: TimingGame<CountdownView> = {
  kind: 'timing',
  id: 'countdown',
  name: 'Countdown',
  category: 'reaction',
  rules:
    'Die Sekunden laufen herunter, irgendwann verschwindet die Anzeige. Jeder tippt einmal: Wer am knappsten vor null tippt, bekommt +1. Wer nach null tippt, bekommt −1.',
  long: true,
  create({ rng, difficulty }) {
    return {
      next() {
        // Whole seconds: the display disappears exactly when the number changes
        const hideSecs = difficulty === 1 ? rng.int(2, 3) : difficulty === 2 ? rng.int(3, 5) : rng.int(5, 8);
        const from = hideSecs + rng.int(2, 4);
        const eventAt = from * 1000;
        return { view: { from, hideAt: eventAt - hideSecs * 1000 }, eventAt, scoring: 'before', tailMs: 1000 };
      },
    };
  },
  View({ view, t, solved }) {
    // Lead-in before the start: no number yet, so the first second is a real second
    if (t < 0) return null;
    const remaining = Math.max(0, Math.ceil((view.from * 1000 - t) / 1000));
    const visible = t < view.hideAt || solved;
    return (
      <Center>
        <Big size={42}>{visible ? (solved && t >= view.from * 1000 ? 0 : remaining) : '?'}</Big>
      </Center>
    );
  },
};

/* ---------- Vibration ---------- */

interface VibView {
  kind: 'wait' | 'buzz' | 'decoy';
}

export const vibration: StreamGame<VibView> = {
  kind: 'stream',
  id: 'vibration',
  name: 'Vibration',
  category: 'reaction',
  needs: 'vibration',
  rules: 'Legt alle einen Finger bereit: Sobald das Gerät vibriert, tippt! Wer zuerst tippt, gewinnt.',
  create({ rng, difficulty, intervalMs }) {
    return {
      next(wantHit) {
        if (wantHit) {
          const pattern = difficulty === 1 ? 600 : 180;
          return {
            view: { kind: 'buzz' },
            hit: true,
            durationMs: intervalMs,
            line: false,
            explain: 'Das war die Vibration.',
            effect: () => vibrate(pattern),
          };
        }
        if (difficulty === 3 && rng.chance(0.4)) {
          const pattern = rng.pick([[60, 80, 60], [40, 60, 40, 60, 40], [90, 120, 90]]);
          return {
            view: { kind: 'decoy' },
            hit: false,
            durationMs: rng.int(1200, 2000),
            line: false,
            explain: 'Täuschung – nicht tippen!',
            effect: () => vibrate(pattern),
          };
        }
        return { view: { kind: 'wait' }, hit: false, durationMs: rng.int(900, 2500), line: false };
      },
    };
  },
  View() {
    return (
      <Center>
        <Icon name="vibrate" size="30cqmin" style={{ opacity: 0.4 }} />
      </Center>
    );
  },
};
