import type { Rng } from './rng';
import { readJson, removeKey, writeJson } from './storage';

/**
 * Remembers recently shown content (also across games and app starts) to
 * avoid repetitions. Each game has its own list of keys.
 */
const KEY = 'seen';
const MAX_PER_GAME = 60;

let memory: Record<string, string[]> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function mem(): Record<string, string[]> {
  if (!memory) memory = readJson<Record<string, string[]>>(KEY, {});
  return memory;
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeJson(KEY, mem());
  }, 500);
}

export function markSeen(game: string, key: string) {
  const m = mem();
  const list = (m[game] ?? []).filter((k) => k !== key);
  list.push(key);
  m[game] = list.slice(-MAX_PER_GAME);
  scheduleSave();
}

export function recentlySeen(game: string): string[] {
  return mem()[game] ?? [];
}

export function clearSeen() {
  memory = {};
  removeKey(KEY);
}

/**
 * Picks an element that was not shown recently. Avoids the most recent
 * `min(MAX, half of the candidates)` keys; falls back to any element.
 */
export function pickFresh<T>(game: string, rng: Rng, items: readonly T[], keyOf: (t: T) => string): T {
  const recent = recentlySeen(game);
  const avoid = new Set(recent.slice(-Math.max(1, Math.floor(items.length / 2))));
  const fresh = items.filter((t) => !avoid.has(keyOf(t)));
  const choice = rng.pick(fresh.length > 0 ? fresh : items);
  markSeen(game, keyOf(choice));
  return choice;
}

/** Tries `make` a few times to get content whose key was not shown recently. */
export function makeFresh<T>(game: string, make: () => T, keyOf: (t: T) => string, tries = 8): T {
  const recent = new Set(recentlySeen(game).slice(-30));
  let item = make();
  for (let i = 1; i < tries && recent.has(keyOf(item)); i++) item = make();
  markSeen(game, keyOf(item));
  return item;
}
