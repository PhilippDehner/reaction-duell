import type { LayoutMode, PlayerCount } from '../lib/settings';
import { readJson, removeKey, writeJson } from '../lib/storage';

/** A running game, saved so it can be continued after the app was closed. */
export interface SavedSession {
  players: PlayerCount;
  mode: LayoutMode;
  scores: number[];
  run: string[];
  runIndex: number;
  gameId: string | null;
}

const KEY = 'session';

export function loadSession(): SavedSession | null {
  const s = readJson<SavedSession | null>(KEY, null);
  if (!s || !Array.isArray(s.scores) || !Array.isArray(s.run)) return null;
  return s;
}

export function saveSession(s: SavedSession) {
  writeJson(KEY, s);
}

export function clearSession() {
  removeKey(KEY);
}
