import type { Difficulty } from '../lib/settings';
import type { CategoryId, GameDef } from './types';
import { collision, countdown, mash, signal, vibration } from './reaction';
import { bands, dice, double, fourRow, maze, outlier, plusMinus, symbols } from './shapes';
import { bigger, count, digitSumGame, mathStatements, order, roman } from './math';
import { alphabet, letters, opposite, synonym, wordImage } from './words';
import { area, capital, compass, flag, population } from './geo';
import { clockHand, clockMatch } from './time';
import { animalSound, interval, keySignature, morseSound, morseVibrate, noteReading } from './music';
import { calcChoice, capitalChoice, colorChoice, countChoice, noteChoice } from './choice';

/** All games, sorted by category (order within a category as in the settings list). */
export const GAMES: GameDef[] = [
  signal, mash, collision, countdown, vibration,
  symbols, double, fourRow, outlier, bands, maze, plusMinus, dice,
  mathStatements, count, bigger, digitSumGame, order, roman,
  wordImage, letters, alphabet, opposite, synonym,
  flag, capital, population, area, compass,
  clockMatch, clockHand,
  noteReading, interval, keySignature, animalSound, morseSound, morseVibrate,
  colorChoice, calcChoice, capitalChoice, countChoice, noteChoice,
];

export const GAME_BY_ID: Record<string, GameDef> = Object.fromEntries(GAMES.map((g) => [g.id, g]));

export function gamesIn(category: CategoryId): GameDef[] {
  return GAMES.filter((g) => g.category === category);
}

/** Whether the game gets the longer interval (reading-heavy). */
export function isReading(g: GameDef, d: Difficulty): boolean {
  return g.reading === true || (g.reading === 'hard' && d === 3);
}
