import { useLayoutEffect, useRef } from 'react';
import { Accidental, Barline, Formatter, Renderer, Stave, StaveNote } from 'vexflow/bravura';
import { step, type Note } from './theory';

export type Clef = 'treble' | 'bass';

/** Diatonic step of the top staff line */
const TOP_STEP: Record<Clef, number> = { treble: 5 * 7 + 3, bass: 3 * 7 + 5 };
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const ACC: Record<number, string> = { 1: '#', [-1]: 'b', 0: 'n', 2: '##', [-2]: 'bb' };
const SHARP_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const FLAT_KEYS = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'];
const GROUP_GAP = 45;
const STAVE_Y = 60;

function vexKey(n: Note): string {
  return `${LETTERS[n.letter]}/${n.octave}`;
}

/**
 * A staff with clef, optional key signature and whole notes, engraved with
 * VexFlow (Bravura font, as in Harmonio). `groups` are drawn left to right;
 * the notes of one group are stacked (chord). Scales to the container width.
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
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify([clef, keySig, groups, showNaturals]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = '';
    const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
    const ctx = renderer.getContext();
    ctx.setFillStyle('currentColor');
    ctx.setStrokeStyle('currentColor');

    const stave = new Stave(0, STAVE_Y, 100);
    stave.setStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
    stave.addClef(clef);
    if (keySig !== 0) stave.addKeySignature(keySig > 0 ? SHARP_KEYS[keySig] : FLAT_KEYS[-keySig]);
    stave.setBegBarType(Barline.type.NONE);
    stave.setEndBarType(Barline.type.NONE);
    stave.format();
    const width = Math.max(110, stave.getNoteStartX() + (groups.length ? 16 + groups.length * GROUP_GAP : 0) + 12);
    stave.setWidth(width);

    // Vertical extent: staff plus room for ledger-line notes
    const topLine = stave.getYForLine(0);
    const bottomLine = stave.getYForLine(4);
    const steps = groups.flat().map(step);
    const yOf = (s: number) => topLine - (s - TOP_STEP[clef]) * 5;
    const minY = Math.min(topLine - 22, ...steps.map((s) => yOf(s) - 15));
    const maxY = Math.max(bottomLine + 22, ...steps.map((s) => yOf(s) + 15));
    renderer.resize(width, maxY + 10);
    stave.setContext(ctx).draw();

    if (groups.length) {
      const notes = groups.map((g) => {
        const sorted = g.slice().sort((a, b) => step(a) - step(b));
        const sn = new StaveNote({ keys: sorted.map(vexKey), duration: 'w', clef });
        sorted.forEach((n, i) => {
          if (n.acc !== 0 || showNaturals) sn.addModifier(new Accidental(ACC[n.acc]), i);
        });
        sn.setStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
        sn.setLedgerLineStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
        return sn;
      });
      Formatter.FormatAndDraw(ctx, stave, notes);
    }

    // Crop and scale with the container
    const svg = el.querySelector('svg');
    if (svg) {
      svg.setAttribute('viewBox', `0 ${minY} ${width} ${maxY - minY}`);
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.style.width = '100%';
      svg.style.height = 'auto';
      svg.style.maxHeight = '55cqh';
      svg.style.display = 'block';
    }
    // VexFlow sizes the container too; let CSS decide
    el.style.width = '';
    el.style.height = '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return <div ref={ref} className="staff" role="img" />;
}
