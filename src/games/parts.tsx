/** Shared visual building blocks for the games. */
import type { CSSProperties, ReactNode } from 'react';
import type { Rng } from '../lib/rng';

/** Centered content filling the face. */
export function Center({ children, gap = 4, style }: { children: ReactNode; gap?: number; style?: CSSProperties }) {
  return (
    <div className="g-center" style={{ gap: `${gap}cqmin`, ...style }}>
      {children}
    </div>
  );
}

/** Big text, font size in % of the smaller face side. */
export function Big({ children, size = 14, color, style }: { children: ReactNode; size?: number; color?: string; style?: CSSProperties }) {
  return (
    <div className="g-big" style={{ fontSize: `max(12px, min(${size * 1.6}cqh, ${size}cqw))`, color, ...style }}>
      {children}
    </div>
  );
}

/** Header text for the task of a game (e.g. "3× H"). Plain: in the text colour instead of the accent colour. */
export function Task({ children, plain }: { children: ReactNode; plain?: boolean }) {
  return <div className={plain ? 'g-task plain' : 'g-task'}>{children}</div>;
}

/* ---------- Analog clock with numbers ---------- */

export function AnalogClock({ hours, minutes, size = '70cqmin' }: { hours: number; minutes: number; size?: string }) {
  const minuteAngle = minutes * 6;
  const hourAngle = ((hours % 12) + minutes / 60) * 30;
  return (
    <svg viewBox="-50 -50 100 100" style={{ width: size, height: size }} className="clock">
      <circle r="47" fill="var(--surface)" stroke="currentColor" strokeWidth="2.5" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i * Math.PI) / 30;
        const r1 = i % 5 === 0 ? 40 : 43;
        return (
          <line
            key={i}
            x1={Math.sin(a) * r1}
            y1={-Math.cos(a) * r1}
            x2={Math.sin(a) * 45}
            y2={-Math.cos(a) * 45}
            stroke="currentColor"
            strokeWidth={i % 5 === 0 ? 1.8 : 0.7}
          />
        );
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1;
        const a = (n * Math.PI) / 6;
        return (
          <text key={n} x={Math.sin(a) * 32} y={-Math.cos(a) * 32 + 3.8} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">
            {n}
          </text>
        );
      })}
      <line x1="0" y1="0" x2="0" y2="-22" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" transform={`rotate(${hourAngle})`} />
      <line x1="0" y1="0" x2="0" y2="-36" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${minuteAngle})`} />
      <circle r="2.8" fill="currentColor" />
    </svg>
  );
}

export function formatTime(h: number, m: number): string {
  return `${h}:${String(m).padStart(2, '0')}`;
}

/* ---------- Dice ---------- */

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[25, 25], [75, 75]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[25, 25], [75, 25], [25, 75], [75, 75]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[25, 22], [75, 22], [25, 50], [75, 50], [25, 78], [75, 78]],
};

export function Die({ value, color, size = '16cqmin' }: { value: number; color: string; size?: string }) {
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size }}>
      <rect x="3" y="3" width="94" height="94" rx="16" fill={color} />
      {PIPS[value].map(([x, yy], i) => (
        <circle key={i} cx={x} cy={yy} r="9" fill="#fff" />
      ))}
    </svg>
  );
}

/* ---------- Dots ---------- */

export interface Dot {
  x: number;
  y: number;
  r: number;
}

/** Dot positions in a 0..100 box: dice pattern, random or scattered with sizes. */
export function makeDots(rng: Rng, n: number, mode: 'dice' | 'random' | 'scatter'): Dot[] {
  if (mode === 'dice' && n <= 6) return PIPS[n].map(([x, y]) => ({ x, y, r: 9 }));
  const dots: Dot[] = [];
  let tries = 0;
  while (dots.length < n && tries < 3000) {
    tries++;
    const r = mode === 'scatter' ? 3 + rng.next() * 5 : 6;
    const d = { x: r + 2 + rng.next() * (96 - 2 * r), y: r + 2 + rng.next() * (96 - 2 * r), r };
    if (dots.every((o) => Math.hypot(o.x - d.x, o.y - d.y) > o.r + d.r + 2.5)) dots.push(d);
  }
  return dots;
}

export function Dots({ dots, size = '62cqmin', color = 'currentColor' }: { dots: Dot[]; size?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size }}>
      <rect x="0.5" y="0.5" width="99" height="99" rx="8" fill="none" stroke="var(--border)" />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={color} />
      ))}
    </svg>
  );
}

/* ---------- Helpers ---------- */

/** Builds a binary tap item generator from a hit and a non-hit maker. */
export function either<T>(wantHit: boolean, makeHit: () => T, makeMiss: () => T): T {
  return wantHit ? makeHit() : makeMiss();
}
