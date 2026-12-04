import type { Episode, ShowType } from './types';

/** Proxied to https://tilos.hu/api by the Vite dev server (see vite.config.ts). */
const API_BASE = '/api';

/** The episode endpoint answers "Period is too big" for anything longer. */
export const MAX_EPISODE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export class ApiError extends Error {
  override name = 'ApiError';
}

/** Every broadcast overlapping the window, newest first. The window may span 7 days at most. */
export async function getEpisodes(
  start: number,
  end: number,
  signal?: AbortSignal,
): Promise<Episode[]> {
  return parseEpisodes(await fetchJson(`episode?start=${start}&end=${end}`, signal));
}

/** One show's broadcasts overlapping the window, newest first. No limit on the window. */
export async function getShowEpisodes(
  alias: string,
  start: number,
  end: number,
  signal?: AbortSignal,
): Promise<Episode[]> {
  const path = `show/${encodeURIComponent(alias)}/episodes?start=${start}&end=${end}`;
  return parseEpisodes(await fetchJson(path, signal));
}

export function newestFirst(episodes: Episode[]): Episode[] {
  return [...episodes].sort((a, b) => b.plannedFrom - a.plannedFrom);
}

async function fetchJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${API_BASE}/${path}`, { signal });
  if (!response.ok) throw new ApiError(`tilos.hu API responded ${response.status}`);
  return (await response.json()) as unknown;
}

function parseEpisodes(data: unknown): Episode[] {
  // Some failures come back as HTTP 200 with an error object where the list should be.
  if (!Array.isArray(data)) {
    const message = isRecord(data) && typeof data.message === 'string' ? data.message : null;
    throw new ApiError(`tilos.hu API returned no episode list${message ? `: ${message}` : ''}`);
  }
  return newestFirst(data.flatMap((raw) => parseEpisode(raw) ?? []));
}

/**
 * Episodes nobody titled get "2026.12.04. - Tracklistával" from tilos.hu: the date, which
 * the feed already shows, and a note that a tracklist exists, which the app does not show.
 */
const PLACEHOLDER_TITLE = /^\d{4}\.\d{2}\.\d{2}\.\s*-\s*Tracklistával$/;

/** Null for rows the app cannot show: the API has a few with no show or no times. */
function parseEpisode(raw: unknown): Episode | null {
  if (!isRecord(raw) || !isRecord(raw.show)) return null;
  const { show, plannedFrom, plannedTo, m3uUrl, text } = raw;
  const { id, alias, name, type } = show;
  if (!isNonEmptyString(id) || !isNonEmptyString(alias) || !isNonEmptyString(name)) return null;
  if (typeof plannedFrom !== 'number' || typeof plannedTo !== 'number') return null;

  const title = isRecord(text) && typeof text.title === 'string' ? text.title.trim() : '';
  return {
    key: `${id}:${plannedFrom}`,
    show: { id, alias, name: name.trim(), type: isShowType(type) ? type : null },
    title: title && !PLACEHOLDER_TITLE.test(title) ? title : null,
    plannedFrom,
    plannedTo,
    audioUrl: isNonEmptyString(m3uUrl) ? archiveMp3Url(m3uUrl) : null,
  };
}

/**
 * The API links an .m3u playlist. tilos.hu itself plays the same path with .mp3, which is
 * the full recording and supports byte ranges, so it can be seeked.
 */
function archiveMp3Url(m3uUrl: string): string {
  return m3uUrl.replace(/\.m3u$/, '.mp3');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function isShowType(value: unknown): value is ShowType {
  return value === 'MUSIC' || value === 'SPEECH';
}
