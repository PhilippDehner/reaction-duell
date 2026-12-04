/** Device capabilities. */

/** A "PC" is a device without a touchscreen; a PC with touchscreen counts as tablet. */
export function isPC(): boolean {
  if (typeof window === 'undefined') return false;
  const touch = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  return !touch;
}

/** Vibration works only on touch devices with the Vibration API (Android/Chrome). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !isPC();
}

export function vibrate(pattern: number | number[]) {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore
  }
}

export function stopVibration() {
  if (canVibrate()) navigator.vibrate(0);
}

/** Try to lock portrait orientation (works only in installed/fullscreen apps on some devices). */
export function lockPortrait() {
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o.lock?.('portrait').catch(() => {});
  } catch {
    // ignore
  }
}
