import { useSyncExternalStore } from 'react';

/** The two tabs. */
export type View = 'feed' | 'favorites' | 'playlist';

/**
 * Each tab has its own address, so it can be linked to and bookmarked, a reload stays on
 * it, and Back and Forward move between the two.
 */
export const VIEW_PATH: Record<View, string> = {
  feed: '/',
  favorites: '/favorites',
  playlist: '/playlist',
};

/** The tab an address shows. Anything unrecognised shows the feed. */
export function viewAt(pathname: string): View {
  const path = pathname.replace(/\/+$/, '');
  return path === VIEW_PATH.favorites
    ? 'favorites'
    : path === VIEW_PATH.playlist
      ? 'playlist'
      : 'feed';
}

// pushState tells nobody that the address changed, so the views listen here as well as
// to the popstate that Back and Forward cause.
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

/** Goes to a tab's address without loading the page again. */
export function navigateTo(view: View): void {
  if (viewAt(window.location.pathname) === view) return;
  window.history.pushState(null, '', VIEW_PATH[view]);
  listeners.forEach((listener) => listener());
}

/** The tab the current address shows. Re-renders when the address changes. */
export function useView(): View {
  return useSyncExternalStore(subscribe, () => viewAt(window.location.pathname));
}
