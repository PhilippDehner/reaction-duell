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

/** Width of the strip that holds the pause button in the 3-player layouts (outside every face). */
const PAUSE_STRIP = 72;

/**
 * 3 players, mode A: player 1 at the left long side, players 2 and 3 at the right corners with
 * diagonal content. Two arrangements, the one with the larger content is used:
 * - stacked (narrow screens such as phones): players 2 and 3 get bands over the full width, player 1
 *   sits between them; the pause button moves to the right of player 1
 * - halves (wider screens such as tablets): player 1 left half, players 2 and 3 share the right half
 */
function diagonal3(W: number, H: number): { rects: Rect[]; center: { x: number; y: number } } {
  const g = GAP;
  const halves: Rect[] = [
    { x: 0, y: 0, w: W / 2 - g, h: H, rot: 90 },
    { x: W / 2 + g, y: 0, w: W / 2 - g, h: H / 2 - g, rot: -135 },
    { x: W / 2 + g, y: H / 2 + g, w: W / 2 - g, h: H / 2 - g, rot: -45 },
  ];
  // Band heights in the ratio of what each content box needs: diagonal √2·s, player 1 s
  const k = Math.SQRT2;
  const hd = ((H - 4 * g) / (2 * k + 1)) * k;
  const stacked: Rect[] = [
    { x: 0, y: hd + 2 * g, w: Math.max(0, W - PAUSE_STRIP), h: H - 2 * hd - 4 * g, rot: 90 },
    { x: 0, y: 0, w: W, h: hd, rot: -135 },
    { x: 0, y: H - hd, w: W, h: hd, rot: -45 },
  ];
  return minSide(stacked) > minSide(halves)
    ? { rects: stacked, center: { x: W - PAUSE_STRIP / 2, y: H / 2 } }
    : { rects: halves, center: { x: W / 2, y: H / 2 } };
}

/** Shorter side of the common content box. */
function minSide(rects: Rect[]): number {
  return Math.min(...rects.map((r) => {
    const c = contentSize(r.w, r.h, r.rot);
    return Math.min(c.cw, c.ch);
  }));
}

/** Position of the center overlay (pause button) in the portrait frame. */
function portraitCenter(W: number, H: number, players: PlayerCount, mode: LayoutMode): { x: number; y: number } {
  if (players === 3 && mode === 'A') return diagonal3(W, H).center;
  // Between players 2 and 3, so it covers neither their name nor their score
  if (players === 3) return { x: (W * 3) / 4, y: H / 2 };
  return { x: W / 2, y: H / 2 };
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
      // Players 2 and 3 leave a strip between them for the pause button
      const h = (H - PAUSE_STRIP) / 2;
      return [left, { x: W / 2 + g, y: 0, w: W / 2 - g, h, rot: -90 }, { x: W / 2 + g, y: H - h, w: W / 2 - g, h, rot: -90 }];
    }
    return diagonal3(W, H).rects;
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

/** Screen position of the center overlay (pause button); not always the middle of the screen. */
export function boardCenter(W: number, H: number, players: PlayerCount, mode: LayoutMode, pc: boolean): { x: number; y: number } {
  if (pc) return { x: W / 2, y: H / 2 };
  if (H >= W) return portraitCenter(W, H, players, mode);
  // Same mapping as the rects: canonical (x, y) in a frame of width H -> screen (y, H - x)
  const c = portraitCenter(H, W, players, mode);
  return { x: c.y, y: H - c.x };
}

/** Every straight face uses its whole area instead of the common content size. */
export function fullFaces(faces: FaceGeom[]): FaceGeom[] {
  return faces.map((f) => (f.rot % 90 === 0 ? { ...f, ...contentSize(f.w, f.h, f.rot) } : f));
}

/** Diagonal content smaller than this (px) is too small for the explanation text. */
const MIN_DIAGONAL_TEXT = 260;

/**
 * Faces for the explanation before a game. It is mostly text, so every player gets the largest box
 * their own area allows, and small diagonal faces show it upright (top faces upside down) instead.
 */
export function introLayout(faces: FaceGeom[]): FaceGeom[] {
  return fullFaces(faces).map((f) => {
    if (f.rot % 90 === 0 || f.cw >= MIN_DIAGONAL_TEXT) return f;
    // cos > 0: the player sits towards the bottom edge of the screen
    return { ...f, rot: Math.cos((f.rot * Math.PI) / 180) > 0 ? 0 : 180, cw: f.w, ch: f.h };
  });
}
