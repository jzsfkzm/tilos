import type { View } from '../view';

/**
 * Where a list was scrolled to. Not as pixels from the top, which stop meaning the same
 * place as soon as a new broadcast is added above, but as the row at the top edge and
 * exactly where it sat. Putting that row back in that spot restores the view to the pixel.
 */
export interface ScrollAnchor {
  view: View;
  /** The episode of the first row in view. */
  key: string;
  /** When it started, which tells how far back the list has to load to contain it. */
  plannedFrom: number;
  /** Pixels from the top of the scrolling area to the row's top; negative if partly scrolled out. */
  offset: number;
}

const STORAGE_KEY = 'tilos.scroll.v1';

/** Episode rows carry these attributes (see EpisodeRow). */
const ROW = '[data-episode-key]';

function isScrollAnchor(value: unknown): value is ScrollAnchor {
  if (typeof value !== 'object' || value === null) return false;
  const { view, key, plannedFrom, offset } = value as Record<string, unknown>;
  return (
    (view === 'feed' || view === 'favorites' || view === 'playlist') &&
    typeof key === 'string' &&
    typeof plannedFrom === 'number' &&
    typeof offset === 'number'
  );
}

// Kept in sessionStorage, not localStorage: it lasts through a reload but belongs to the
// tab, so a tab opened afresh starts at the top of the list.

export function readScrollAnchor(): ScrollAnchor | null {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    return isScrollAnchor(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Saves the position, or with null forgets it: the list is at its top. */
export function writeScrollAnchor(anchor: ScrollAnchor | null): void {
  try {
    if (anchor) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(anchor));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Without storage the position is simply not remembered.
  }
}

/** The position of a scrolled list, or null when it is at its top or has no rows. */
export function findAnchor(area: HTMLElement, view: View): ScrollAnchor | null {
  if (area.scrollTop <= 0) return null;
  const rows = area.querySelectorAll<HTMLElement>(ROW);
  const areaTop = area.getBoundingClientRect().top;

  // Rows run top to bottom in document order, so the first one reaching below the top
  // edge can be found by halving rather than by measuring every row.
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (rows[middle].getBoundingClientRect().bottom > areaTop) high = middle;
    else low = middle + 1;
  }

  const row = rows.item(low);
  const key = row?.dataset.episodeKey;
  if (!key) return null;
  return {
    view,
    key,
    plannedFrom: Number(row.dataset.plannedFrom),
    offset: row.getBoundingClientRect().top - areaTop,
  };
}

/** Scrolls so the anchor's row sits where it was. False if that row is not in the list. */
export function restoreAnchor(area: HTMLElement, anchor: ScrollAnchor): boolean {
  const row = Array.from(area.querySelectorAll<HTMLElement>(ROW)).find(
    (candidate) => candidate.dataset.episodeKey === anchor.key,
  );
  if (!row) return false;
  const offsetNow = row.getBoundingClientRect().top - area.getBoundingClientRect().top;
  area.scrollTop += offsetNow - anchor.offset;
  return true;
}
