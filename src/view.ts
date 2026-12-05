import { useSyncExternalStore } from 'react';

/** The three tabs. */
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

function backgroundView(): View | null {
  const state: unknown = window.history.state;
  if (!state || typeof state !== 'object') return null;
  const background = (state as Record<string, unknown>).tilosBackground;
  return background === 'feed' || background === 'favorites' || background === 'playlist'
    ? background
    : null;
}

function activeView(): View {
  const path = window.location.pathname;
  return (showAliasAt(path) && backgroundView()) || viewAt(path);
}

export function showAliasAt(path: string): string | null {
  const match = /^\/show\/([^/]+)\/?$/.exec(path);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]) || null;
  } catch {
    return null;
  }
}

export function navigateToShow(alias: string): void {
  if (showAliasAt(window.location.pathname) === alias) return;
  const background = activeView();
  window.history.pushState(
    { tilosBackground: background },
    '',
    `/show/${encodeURIComponent(alias)}`,
  );
  listeners.forEach((listener) => listener());
}

export function closeShow(): void {
  if (!showAliasAt(window.location.pathname)) return;
  if (backgroundView()) window.history.back();
  else {
    window.history.replaceState(null, '', VIEW_PATH.feed);
    listeners.forEach((listener) => listener());
  }
}

export function useShowAlias(): string | null {
  return useSyncExternalStore(subscribe, () => showAliasAt(window.location.pathname));
}

/** Goes to a tab's address without loading the page again. */
export function navigateTo(view: View): void {
  if (!showAliasAt(window.location.pathname) && activeView() === view) return;
  window.history.pushState(null, '', VIEW_PATH[view]);
  listeners.forEach((listener) => listener());
}

/** The tab the current address shows. Re-renders when the address changes. */
export function useView(): View {
  return useSyncExternalStore(subscribe, activeView);
}
