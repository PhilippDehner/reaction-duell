import type { LayoutMode, PlayerCount } from '../lib/settings';

/** One player's area: the tap area (screen rect) and the rotated content box. */
export interface FaceGeom {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rotation of the content in degrees (clockwise); 0 = player sits at the bottom edge */
  rot: number;
  /** Size of the content box (before rotation) */
  cw: number;
  ch: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
}

const GAP = 3;

function contentSize(w: number, h: number, rot: number): { cw: number; ch: number } {
  const r = ((rot % 360) + 360) % 360;
  if (r === 0 || r === 180) return { cw: w, ch: h };
  if (r === 90 || r === 270) return { cw: h, ch: w };
  // 45° rotations: square that fits into the area
  const s = (Math.min(w, h) / Math.SQRT2) * 0.98;
  return { cw: s, ch: s };
}

/**
 * Layout in a portrait frame (short side = width). The long sides are left
 * and right. Player 1 is listed first.
 */
function portrait(W: number, H: number, players: PlayerCount, mode: LayoutMode): Rect[] {
  const g = GAP;
  if (players === 2) {
    return [
      { x: 0, y: H / 2 + g, w: W, h: H / 2 - g, rot: 0 },
      { x: 0, y: 0, w: W, h: H / 2 - g, rot: 180 },
    ];
  }
  if (players === 3) {
    const left: Rect = { x: 0, y: 0, w: W / 2 - g, h: H, rot: 90 };
    if (mode === 'B') {
      return [left, { x: W / 2 + g, y: 0, w: W / 2 - g, h: H / 2 - g, rot: -90 }, { x: W / 2 + g, y: H / 2 + g, w: W / 2 - g, h: H / 2 - g, rot: -90 }];
    }
    return [left, { x: W / 2 + g, y: 0, w: W / 2 - g, h: H / 2 - g, rot: -135 }, { x: W / 2 + g, y: H / 2 + g, w: W / 2 - g, h: H / 2 - g, rot: -45 }];
  }
  if (mode === 'B') {
    // Every player at a corner, content rotated by 45°
    return [
      { x: 0, y: H / 2 + g, w: W / 2 - g, h: H / 2 - g, rot: 45 },
      { x: 0, y: 0, w: W / 2 - g, h: H / 2 - g, rot: 135 },
      { x: W / 2 + g, y: 0, w: W / 2 - g, h: H / 2 - g, rot: -135 },
      { x: W / 2 + g, y: H / 2 + g, w: W / 2 - g, h: H / 2 - g, rot: -45 },
    ];
  }
  // Mode A: one player at every side; top/bottom H/4, left/right W/2 × H/2 (equal areas)
  return [
    { x: 0, y: (H * 3) / 4 + g, w: W, h: H / 4 - g, rot: 0 },
    { x: 0, y: H / 4 + g, w: W / 2 - g, h: H / 2 - 2 * g, rot: 90 },
    { x: 0, y: 0, w: W, h: H / 4 - g, rot: 180 },
    { x: W / 2 + g, y: H / 4 + g, w: W / 2 - g, h: H / 2 - 2 * g, rot: -90 },
  ];
}

/**
 * Faces for the current screen. On landscape screens the portrait layout is
 * turned by 90°, so the layout always follows the long and short sides.
 * On a PC two players sit side by side and the content is not rotated.
 */
export function computeLayout(W: number, H: number, players: PlayerCount, mode: LayoutMode, pc: boolean): FaceGeom[] {
  let rects: Rect[];
  if (pc) {
    rects = [
      { x: 0, y: 0, w: W / 2 - GAP, h: H, rot: 0 },
      { x: W / 2 + GAP, y: 0, w: W / 2 - GAP, h: H, rot: 0 },
    ];
  } else if (H >= W) {
    rects = portrait(W, H, players, mode);
  } else {
    // Portrait frame with width H (short side) and height W; canonical left edge -> screen bottom
    rects = portrait(H, W, players, mode).map((r) => ({
      x: r.y,
      y: H - (r.x + r.w),
      w: r.h,
      h: r.w,
      rot: r.rot - 90,
    }));
  }
  // Same content size for every player (the largest that fits into every area), so nobody has an advantage
  const sizes = rects.map((r) => contentSize(r.w, r.h, r.rot));
  const cw = Math.min(...sizes.map((x) => x.cw));
  const ch = Math.min(...sizes.map((x) => x.ch));
  return rects.map((r) => ({ ...r, cw, ch }));
}
