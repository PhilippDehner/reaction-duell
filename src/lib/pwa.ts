/** PWA helpers: installed-state detection, install prompt, sharing. */
import { useSyncExternalStore } from 'react';
import { APP_NAME } from '../config';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/**
 * Call once at startup: the browser fires `beforeinstallprompt` early (Chrome, Edge, Samsung Internet),
 * it must be caught before React renders.
 */
export function initPwa() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep the event for our own button instead of the browser mini-infobar
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    justInstalled = true;
    notify();
  });
  const mq = window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
  mq?.addEventListener?.('change', notify);
}

/** True when the app runs as installed app (started from the home screen), not in a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone) return true; // iOS Safari
  // Browser fullscreen (F11, Fullscreen API) also matches display-mode: fullscreen – exclude it
  if (document.fullscreenElement) return false;
  return !!window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)')
    .matches;
}

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export interface InstallState {
  /** Running as installed app. */
  standalone: boolean;
  /** Browser offers a native install dialog (Chromium). */
  canPrompt: boolean;
  /** Installed during this visit (app still open in the browser tab). */
  justInstalled: boolean;
}

let snapshot: InstallState = { standalone: false, canPrompt: false, justInstalled: false };
function getSnapshot(): InstallState {
  const next = { standalone: isStandalone(), canPrompt: deferredPrompt !== null, justInstalled };
  if (
    next.standalone !== snapshot.standalone ||
    next.canPrompt !== snapshot.canPrompt ||
    next.justInstalled !== snapshot.justInstalled
  ) {
    snapshot = next;
  }
  return snapshot;
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Opens the browser's install dialog. Returns true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const e = deferredPrompt;
  if (!e) return false;
  deferredPrompt = null; // can be used only once
  notify();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** Public URL of the app (without query such as ?seed=). */
export function appUrl(): string {
  return location.origin + location.pathname;
}

/** Shares the app via the system share sheet, or copies the link. */
export async function shareApp(): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const data = {
    title: APP_NAME,
    text: `${APP_NAME} – Reaktionsspiele für 2 bis 4 Spieler an einem Gerät`,
    url: appUrl(),
  };
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled';
      // fall through to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
