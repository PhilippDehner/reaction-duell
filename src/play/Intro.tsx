import { useLayoutEffect, useRef } from 'react';
import type { GameDef } from '../games/types';
import TimeLine from '../components/TimeLine';

/** Explanation before a game. The text shrinks until it fits, however small the face is. */
export default function Intro({
  game,
  soundHint,
  ready,
  waiting,
  keys,
  fraction,
  size,
}: {
  game: GameDef;
  soundHint: boolean;
  /** This player has confirmed */
  ready: boolean;
  /** Number of players that have not confirmed yet */
  waiting: number;
  /** PC: the keys of this player */
  keys?: string;
  fraction: number;
  size: { w: number; h: number };
}) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const b = box.current;
    const t = text.current;
    if (!b || !t) return;
    let fit = 1;
    const apply = () => t.style.setProperty('--fit', String(fit));
    apply();
    while (fit > 0.5 && (t.offsetHeight > b.clientHeight || t.scrollWidth > b.clientWidth)) {
      fit -= 0.05;
      apply();
    }
  }, [game, soundHint, keys, size.w, size.h]);

  return (
    <div className="intro">
      <div ref={box} className="intro-box">
        <div ref={text} className="intro-text">
          <h2>{game.name}</h2>
          <p>{game.rules}</p>
          {soundHint && <p className="intro-hint">Ton am Gerät einschalten!</p>}
          {keys && (
            <p>
              <strong>{game.kind === 'choice' ? 'Deine Tasten' : 'Deine Taste'}:</strong> {keys}
            </p>
          )}
        </div>
      </div>
      <p className={`intro-ready ${ready ? 'is-ready' : ''}`}>
        {ready ? (waiting === 1 ? 'Bereit – noch 1 Spieler' : `Bereit – noch ${waiting} Spieler`) : keys ? 'Bereit? Taste drücken' : 'Bereit? Tippen'}
      </p>
      <TimeLine fraction={fraction} className="timeline-inline" />
    </div>
  );
}
