import { useEffect } from 'react';

/** Keeps the screen on while the component is mounted (where the browser supports it). */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const request = async () => {
      if (document.hidden || !('wakeLock' in navigator)) return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (active) lock = l;
        else await l.release();
      } catch {
        // e.g. battery saver: the game works without it
      }
    };
    request();
    // The browser releases the lock when the app goes to the background
    document.addEventListener('visibilitychange', request);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);
}
