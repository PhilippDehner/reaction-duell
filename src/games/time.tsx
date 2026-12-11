import type { Rng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import type { StreamGame, TimingGame } from './types';
import { AnalogClock, Big, Center, formatTime, Task } from './parts';

/** Random time (12-hour) with the precision of the difficulty: quarter hours, 5 minutes or minutes. */
export function randomTime(rng: Rng, d: Difficulty): { h: number; m: number } {
  const step = d === 1 ? 15 : d === 2 ? 5 : 1;
  return { h: rng.int(1, 12), m: rng.int(0, 60 / step - 1) * step };
}

function shiftTime(t: { h: number; m: number }, minutes: number): { h: number; m: number } {
  const total = (((t.h % 12) * 60 + t.m + minutes) % 720 + 720) % 720;
  const h = Math.floor(total / 60);
  return { h: h === 0 ? 12 : h, m: total % 60 };
}

export const clockMatch: StreamGame<{ h: number; m: number; dh: number; dm: number }> = {
  kind: 'stream',
  id: 'clock',
  name: 'Uhrzeit',
  category: 'time',
  rules: 'Eine Zeigeruhr und eine Digitaluhr. Tippt, wenn beide dieselbe Uhrzeit zeigen.',
  create({ rng, difficulty }) {
    return {
      next(wantHit) {
        const t = randomTime(rng, difficulty);
        let d = t;
        if (!wantHit) {
          const step = difficulty === 1 ? 15 : difficulty === 2 ? 5 : 1;
          const deltas = [step, -step, 60, -60, 2 * step, -2 * step];
          // Swapped hands (e.g. 3:20 vs 4:15) are a classic mistake
          const swapped = { h: t.m === 0 ? 12 : Math.round(t.m / 5) || 12, m: (t.h % 12) * 5 };
          d = rng.chance(0.25) && (swapped.h !== t.h || swapped.m !== t.m) && swapped.m % step === 0 ? swapped : shiftTime(t, rng.pick(deltas));
        }
        return { view: { h: t.h, m: t.m, dh: d.h, dm: d.m }, hit: wantHit, explain: `Die Zeigeruhr zeigt ${formatTime(t.h, t.m)}.` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={4}>
        <AnalogClock hours={view.h} minutes={view.m} size="58cqmin" />
        <Big size={16} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatTime(view.dh, view.dm)}
        </Big>
      </Center>
    );
  },
};

/* ---------- Clock hand (timing) ---------- */

interface HandView {
  target: { h: number; m: number };
  /** Clock minutes at round start (minutes since 0:00) */
  start: number;
  /** Clock minutes per second */
  rate: number;
}

/** Clock reading (12-hour, fractional minutes) t ms after round start. */
function clockAt(start: number, rate: number, t: number): { h: number; m: number } {
  const total = (((start + (rate * t) / 1000) % 720) + 720) % 720;
  const h = Math.floor(total / 60);
  return { h: h === 0 ? 12 : h, m: total % 60 };
}

export const clockHand: TimingGame<HandView> = {
  kind: 'timing',
  id: 'clockhand',
  name: 'Uhrzeiger',
  category: 'time',
  rules: 'Oben steht eine Uhrzeit, die Uhr läuft im Zeitraffer. Jeder tippt einmal, wenn die Uhr genau diese Zeit zeigt. Wer am genauesten tippt, bekommt den Punkt.',
  long: true,
  create({ rng, difficulty }) {
    // Clock minutes per second (easy: quarter hours, slow enough to aim at)
    const rate = [0, 30, 40, 25][difficulty];
    return {
      next() {
        const target = randomTime(rng, difficulty);
        const eventAt = rng.int(3000, 6000);
        const targetMin = (target.h % 12) * 60 + target.m;
        const start = targetMin - (rate * eventAt) / 1000;
        return {
          view: { target, start, rate },
          eventAt,
          scoring: 'absolute',
          tailMs: 1200,
          explain: `Ziel: ${formatTime(target.h, target.m)}`,
          describeTap: (t) => {
            const { h, m } = clockAt(start, rate, t);
            return formatTime(h, Math.floor(m));
          },
        };
      },
    };
  },
  View({ view, t }) {
    const { h, m } = clockAt(view.start, view.rate, t);
    return (
      <Center gap={3}>
        <Task>{formatTime(view.target.h, view.target.m)}</Task>
        <AnalogClock hours={h} minutes={m} size="62cqmin" />
      </Center>
    );
  },
};
