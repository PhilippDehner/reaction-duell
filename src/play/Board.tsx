import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { FaceGeom } from './layout';

export function useViewport(): { W: number; H: number } {
  const get = () => ({ W: window.innerWidth, H: window.innerHeight });
  const [v, setV] = useState(get);
  useEffect(() => {
    const on = () => setV(get());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return v;
}

export interface Flash {
  delta: number;
  until: number;
}

/**
 * The play area: one face per player (tap area + rotated content) and a
 * center overlay (pause button, layout choice, …).
 */
export default function Board({
  faces,
  renderFace,
  onTap,
  center,
  faceStyle,
}: {
  faces: FaceGeom[];
  renderFace: (player: number, size: { w: number; h: number }) => ReactNode;
  onTap?: (player: number) => void;
  center?: ReactNode;
  faceStyle?: (player: number) => CSSProperties | undefined;
}) {
  return (
    <div className="board">
      {faces.map((f, i) => (
        <div
          key={i}
          className="face"
          style={{ left: f.x, top: f.y, width: f.w, height: f.h, ...faceStyle?.(i) }}
          onPointerDown={(e) => {
            e.preventDefault();
            onTap?.(i);
          }}
        >
          <div
            className="face-content"
            style={{
              width: f.cw,
              height: f.ch,
              transform: `translate(-50%, -50%) rotate(${f.rot}deg)`,
            }}
          >
            {renderFace(i, { w: f.cw, h: f.ch })}
          </div>
        </div>
      ))}
      {center && <div className="board-center">{center}</div>}
    </div>
  );
}
