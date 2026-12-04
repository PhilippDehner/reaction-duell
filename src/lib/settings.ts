import { useSyncExternalStore } from 'react';
import { readJson, writeJson } from './storage';

export type Difficulty = 1 | 2 | 3;
export type Tempo = 'slow' | 'normal' | 'fast';
export type PlayerCount = 2 | 3 | 4;
export type LayoutMode = 'A' | 'B';

export interface GameSetting {
  enabled: boolean;
  difficulty: Difficulty;
}

export interface Settings {
  /** Points needed to win */
  target: number;
  tempo: Tempo;
  /** Duration of the game explanation in seconds */
  introSeconds: number;
  /** Duration of the solution display in seconds */
  solutionSeconds: number;
  /** Short beep on correct/wrong */
  feedbackSound: boolean;
  vibration: boolean;
  playerCount: PlayerCount;
  /** Last chosen layout mode per player count */
  layoutModes: { 3: LayoutMode; 4: LayoutMode };
  /** Per-game settings; missing entries use the defaults */
  games: Record<string, GameSetting>;
}

export const DEFAULT_SETTINGS: Settings = {
  target: 7,
  tempo: 'normal',
  introSeconds: 6,
  solutionSeconds: 2,
  feedbackSound: true,
  vibration: true,
  playerCount: 2,
  layoutModes: { 3: 'A', 4: 'A' },
  games: {},
};

export const DEFAULT_GAME_SETTING: GameSetting = { enabled: true, difficulty: 2 };

/** Interval between combinations in ms */
export const TEMPO_MS: Record<Tempo, number> = { slow: 4000, normal: 3000, fast: 2000 };

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: 'leicht', 2: 'mittel', 3: 'schwer' };

const KEY = 'settings';

function load(): Settings {
  const stored = readJson<Partial<Settings>>(KEY, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    layoutModes: { ...DEFAULT_SETTINGS.layoutModes, ...(stored.layoutModes ?? {}) },
    games: { ...(stored.games ?? {}) },
  };
}

let current: Settings = load();
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  return current;
}

export function setSettings(update: Partial<Settings> | ((s: Settings) => Partial<Settings>)) {
  const patch = typeof update === 'function' ? update(current) : update;
  current = { ...current, ...patch };
  writeJson(KEY, current);
  listeners.forEach((l) => l());
}

export function resetSettings() {
  current = { ...DEFAULT_SETTINGS, games: {} };
  writeJson(KEY, current);
  listeners.forEach((l) => l());
}

/** Reload from storage (used by tests). */
export function reloadSettings() {
  current = load();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}

export function gameSetting(s: Settings, id: string): GameSetting {
  return { ...DEFAULT_GAME_SETTING, ...(s.games[id] ?? {}) };
}

export function updateGames(s: Settings, ids: string[], patch: Partial<GameSetting>): Partial<Settings> {
  const games = { ...s.games };
  for (const id of ids) games[id] = { ...gameSetting(s, id), ...patch };
  return { games };
}
