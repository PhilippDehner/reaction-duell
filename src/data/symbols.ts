/**
 * Symbol pools for "Gleiche Symbole", "Ausreißer" and "Bänder" (MDI icons).
 * Level 1: few, clearly different symbols; 2: more; 3: similar ones that
 * differ only in a detail.
 */
export const SYMBOLS_EASY = [
  'heart', 'star', 'circle', 'square', 'triangle', 'moon-waning-crescent', 'lightning-bolt', 'cloud',
];

export const SYMBOLS_MORE = [
  ...SYMBOLS_EASY,
  'cards-club', 'cards-spade', 'flower', 'anchor', 'hexagon', 'music-note', 'umbrella', 'key', 'bell',
  'snowflake', 'leaf', 'fish', 'home', 'puzzle',
];

/** Groups of similar symbols; on "schwer" the symbols come from the same group. */
export const SYMBOL_GROUPS: string[][] = [
  ['chess-pawn', 'chess-bishop', 'chess-king', 'chess-queen', 'chess-rook', 'chess-knight'],
  ['dice-1', 'dice-2', 'dice-3', 'dice-4', 'dice-5', 'dice-6'],
  ['circle-slice-1', 'circle-slice-2', 'circle-slice-3', 'circle-slice-4', 'circle-slice-5', 'circle-slice-6', 'circle-slice-7'],
  ['star', 'star-outline', 'star-half-full', 'star-four-points', 'star-three-points', 'star-david'],
  ['hexagon', 'pentagon', 'octagon', 'circle', 'hexagon-outline', 'pentagon-outline', 'octagon-outline'],
  ['cards-heart', 'cards-heart-outline', 'cards-spade', 'cards-spade-outline', 'cards-club', 'cards-club-outline', 'cards-diamond', 'cards-diamond-outline'],
  ['hexagon-slice-1', 'hexagon-slice-2', 'hexagon-slice-3', 'hexagon-slice-4', 'hexagon-slice-5', 'hexagon-slice-6'],
];

/** Colors for symbols (well visible in light and dark mode) */
export const SYMBOL_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1'];
