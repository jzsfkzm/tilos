import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../../lib/persistentStore';

/** Chromium's "this page can be installed" event. It is not in TypeScript's DOM library. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How the app can get onto a home screen from this browser, if at all:
 * - `prompt`: the browser shows its install dialog when asked (Chrome, Edge, Samsung)
 * - `manual`: the listener has to do it from the share menu, which the app can only
 *   describe (Safari on iPhone and iPad, which never offers it by itself)
 * - null: it is installed already, or this browser has not offered to install it
 */
export type InstallOffer = 'prompt' | 'manual' | null;

// The browser announces installability once, early, and possibly before React has
// rendered anything, so the event is caught here at load and kept for later.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

window.addEventListener('beforeinstallprompt', (event) => {
  // Chrome on Android would show a small banner of its own here. The app shows one
  // instead, in the listener's language and with a way to say no for good.
  event.preventDefault();
  deferred = event as BeforeInstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  notify();
});

function isIos(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/** Opened from a home screen icon rather than in a browser tab. */
function isInstalled(): boolean {
  const asApp =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return asApp || (navigator as { standalone?: boolean }).standalone === true;
}

function currentOffer(): InstallOffer {
  if (isInstalled()) return null;
  if (deferred) return 'prompt';
  return isIos() ? 'manual' : null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallOffer(): InstallOffer {
  return useSyncExternalStore(subscribe, currentOffer);
}

/** Shows the browser's install dialog. Only does anything while the offer is `prompt`. */
export async function install(): Promise<void> {
  const event = deferred;
  if (!event) return;
  // The browser accepts one prompt per event, whatever the listener answers.
  deferred = null;
  notify();
  await event.prompt();
  await event.userChoice;
}

/** Whether the listener has waved the suggestion away. It is not made again after that. */
export const installDismissedStore = createPersistentStore<boolean>(
  'tilos.installDismissed.v1',
  false,
  (stored) => stored === true,
);

export function useInstallDismissed(): boolean {
  return useSyncExternalStore(installDismissedStore.subscribe, installDismissedStore.get);
}
