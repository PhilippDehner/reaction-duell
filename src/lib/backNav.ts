/**
 * Connects the in-app screens with the browser history, so the system back button
 * (Android, browser) goes back inside the app instead of leaving it (in the installed
 * app that showed an empty page).
 *
 * The home screen is the root entry. While another screen is shown there is exactly one
 * extra history entry on top; pressing back pops it and calls `onBack`.
 */
import { useEffect, useRef } from 'react';

export const APP_BACK_EVENT = 'app-back';

const openDialogs: (() => void)[] = [];

/** Registers an open dialog; returns the function that removes it again. */
export function registerDialog(close: () => void): () => void {
  openDialogs.push(close);
  return () => {
    openDialogs.splice(openDialogs.indexOf(close), 1);
  };
}

/** Closes the topmost dialog; false if none is open. */
export function closeTopDialog(): boolean {
  const close = openDialogs[openDialogs.length - 1];
  close?.();
  return !!close;
}

export function useBackNavigation(atHome: boolean, onBack: () => void) {
  const guard = useRef(false);
  const skip = useRef(false);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    const onPop = () => {
      if (skip.current) {
        skip.current = false;
        return;
      }
      guard.current = false;
      onBackRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!atHome && !guard.current) {
      history.pushState({ app: 'screen' }, '');
      guard.current = true;
    } else if (atHome && guard.current) {
      // Back to home via an in-app button: drop the extra entry again
      guard.current = false;
      skip.current = true;
      history.back();
    }
  });

  /** Keep the current screen after a back press (e.g. a running game opens the pause menu instead). */
  return () => {
    if (!guard.current) {
      history.pushState({ app: 'screen' }, '');
      guard.current = true;
    }
  };
}
