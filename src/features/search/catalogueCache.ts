import { getShowContributors, getShows } from '../../api/client';
import type { Show } from '../../api/types';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const SHOWS_KEY = 'tilos.searchShows.v1';
const CONTRIBUTORS_KEY = 'tilos.searchContributors.v1';

type CacheEntry = { savedAt: number; data: unknown; signature?: string };

function read(key: string): CacheEntry | null {
  try {
    const entry: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!entry || typeof entry !== 'object') return null;
    const value = entry as CacheEntry;
    if (
      typeof value.savedAt !== 'number' ||
      value.savedAt > Date.now() ||
      Date.now() - value.savedAt >= WEEK
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

function write(key: string, data: unknown, signature?: string): void {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data, signature }));
  } catch {
    // Search still works with the in-memory query cache.
  }
}

function isShow(value: unknown): value is Show {
  if (!value || typeof value !== 'object') return false;
  const show = value as Show;
  return (
    typeof show.id === 'string' &&
    typeof show.alias === 'string' &&
    typeof show.name === 'string' &&
    (show.type === null || show.type === 'MUSIC' || show.type === 'SPEECH') &&
    (show.status === null || ['ACTIVE', 'OLD', 'LEGEND', 'PLANNED'].includes(show.status)) &&
    (show.description === null || typeof show.description === 'string')
  );
}

export async function cachedShows(signal?: AbortSignal): Promise<Show[]> {
  const data = read(SHOWS_KEY)?.data;
  if (Array.isArray(data) && data.every(isShow)) return data;
  const shows = await getShows(signal);
  write(SHOWS_KEY, shows);
  return shows;
}

export async function cachedContributors(
  shows: Show[],
  signal?: AbortSignal,
): Promise<Record<string, string[]>> {
  const signature = JSON.stringify(shows.map(({ id, alias }) => [id, alias]));
  const entry = read(CONTRIBUTORS_KEY);
  const data = entry?.data;
  if (
    entry?.signature === signature &&
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    shows.every(
      ({ id }) =>
        Array.isArray((data as Record<string, unknown>)[id]) &&
        ((data as Record<string, unknown>)[id] as unknown[]).every(
          (name) => typeof name === 'string',
        ),
    )
  ) {
    return data as Record<string, string[]>;
  }
  const contributors = await getShowContributors(shows, signal);
  write(CONTRIBUTORS_KEY, contributors, signature);
  return contributors;
}
