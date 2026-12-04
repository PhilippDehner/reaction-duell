import { ICONS } from '../data/icons.gen';
import { step, type Note } from './theory';

export type Clef = 'treble' | 'bass';

const LINE_GAP = 10;
const TOP = 30;
const BOTTOM_LINE_Y = TOP + 4 * LINE_GAP;
/** Diatonic step of the bottom staff line */
const BOTTOM_STEP: Record<Clef, number> = { treble: 4 * 7 + 2, bass: 2 * 7 + 4 };

/** Positions of key signature accidentals (diatonic steps) */
const SHARP_STEPS: Record<Clef, number[]> = {
  treble: [5 * 7 + 3, 5 * 7 + 0, 5 * 7 + 4, 5 * 7 + 1, 4 * 7 + 5, 5 * 7 + 2, 4 * 7 + 6],
  bass: [3 * 7 + 3, 3 * 7 + 0, 3 * 7 + 4, 3 * 7 + 1, 2 * 7 + 5, 3 * 7 + 2, 2 * 7 + 6],
};
const FLAT_STEPS: Record<Clef, number[]> = {
  treble: [4 * 7 + 6, 5 * 7 + 2, 4 * 7 + 5, 5 * 7 + 1, 4 * 7 + 4, 5 * 7 + 0, 4 * 7 + 3],
  bass: [2 * 7 + 6, 3 * 7 + 2, 2 * 7 + 5, 3 * 7 + 1, 2 * 7 + 4, 3 * 7 + 0, 2 * 7 + 3],
};

function y(clef: Clef, s: number): number {
  return BOTTOM_LINE_Y - (s - BOTTOM_STEP[clef]) * (LINE_GAP / 2);
}

function Glyph({ name, x, cy, size }: { name: string; x: number; cy: number; size: number }) {
  return (
    <g transform={`translate(${x} ${cy - size / 2}) scale(${size / 24})`} dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }} />
  );
}

const ACC_GLYPH: Record<number, string> = { 1: 'music-accidental-sharp', [-1]: 'music-accidental-flat', 0: 'music-accidental-natural' };

/**
 * A staff with clef, optional key signature and notes. `groups` are drawn
 * left to right; the notes of one group are stacked (chord).
 */
export default function Staff({
  clef = 'treble',
  keySig = 0,
  groups = [],
  showNaturals = false,
}: {
  clef?: Clef;
  keySig?: number;
  groups?: Note[][];
  showNaturals?: boolean;
}) {
  const sigCount = Math.abs(keySig);
  const sigWidth = sigCount * 9;
  const startX = 42 + sigWidth;
  const groupGap = 42;
  const width = Math.max(110, startX + groups.length * groupGap + 20);
  const lines = [0, 1, 2, 3, 4].map((i) => TOP + i * LINE_GAP);
  const bottomStep = BOTTOM_STEP[clef];
  const topStep = bottomStep + 8;

  return (
    <svg viewBox={`0 0 ${width} 100`} className="staff" role="img">
      <g stroke="currentColor" strokeWidth="1">
        {lines.map((ly) => (
          <line key={ly} x1="4" x2={width - 4} y1={ly} y2={ly} />
        ))}
      </g>
      <g fill="currentColor">
        {clef === 'treble' ? (
          <Glyph name="music-clef-treble" x={2} cy={TOP + 2 * LINE_GAP + 2} size={68} />
        ) : (
          <Glyph name="music-clef-bass" x={4} cy={TOP + 1.5 * LINE_GAP} size={40} />
        )}
        {Array.from({ length: sigCount }, (_, i) => {
          const s = (keySig > 0 ? SHARP_STEPS : FLAT_STEPS)[clef][i];
          return <Glyph key={i} name={keySig > 0 ? ACC_GLYPH[1] : ACC_GLYPH[-1]} x={38 + i * 9 - 6} cy={y(clef, s) - (keySig < 0 ? 4 : 0)} size={keySig > 0 ? 22 : 24} />;
        })}
        {groups.map((g, gi) => {
          const cx = startX + gi * groupGap + 14;
          const sorted = g.slice().sort((a, b) => step(a) - step(b));
          // Ledger lines
          const ledgers = new Set<number>();
          for (const n of sorted) {
            const s = step(n);
            for (let l = bottomStep - 2; l >= s; l -= 2) ledgers.add(l);
            for (let l = topStep + 2; l <= s; l += 2) ledgers.add(l);
          }
          // Seconds in a chord: shift every other notehead to the right
          let prev = -99;
          let shifted = false;
          return (
            <g key={gi}>
              {[...ledgers].map((l) => (
                <line key={l} x1={cx - 11} x2={cx + 11} y1={y(clef, l)} y2={y(clef, l)} stroke="currentColor" strokeWidth="1.2" />
              ))}
              {sorted.map((n, ni) => {
                const s = step(n);
                shifted = s - prev === 1 ? !shifted : false;
                prev = s;
                const nx = cx + (shifted ? 13 : 0);
                const ny = y(clef, s);
                const showAcc = n.acc !== 0 || showNaturals;
                return (
                  <g key={ni}>
                    {showAcc && (
                      <Glyph name={ACC_GLYPH[n.acc]} x={cx - 26 - (ni % 2) * 8} cy={ny - (n.acc < 0 ? 4 : 0)} size={n.acc < 0 ? 24 : 22} />
                    )}
                    <ellipse cx={nx} cy={ny} rx="6.6" ry="4.6" transform={`rotate(-20 ${nx} ${ny})`} />
                    <ellipse cx={nx} cy={ny} rx="3.2" ry="2" transform={`rotate(-40 ${nx} ${ny})`} fill="var(--face-bg, #fff)" />
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
