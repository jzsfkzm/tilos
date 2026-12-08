import type { Episode, Show } from '../api/types';

/** The episode as tilos.hu would send it. */
function toApiEpisode(episode: Episode) {
  return {
    id: episode.key,
    plannedFrom: episode.plannedFrom,
    plannedTo: episode.plannedTo,
    realFrom: episode.plannedFrom,
    realTo: episode.plannedTo,
    show: { ...episode.show, status: null },
    text: episode.title ? { title: episode.title, content: '<p>…</p>' } : null,
    m3uUrl: episode.audioUrl?.replace(/\.mp3$/, '.m3u') ?? null,
  };
}

/** The show as tilos.hu's catalogue would list it. */
function toApiShow(show: Show) {
  return {
    id: show.id,
    alias: show.alias,
    name: show.name,
    type: show.type,
    status: show.status,
    definition: show.description ?? '',
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

/**
 * Stands in for the tilos.hu API. Like the real one, it answers a request with the
 * episodes that overlap the requested window, oldest first, for every show or for the one
 * named in the path. Asked for the catalogue, it lists `shows`.
 */
export function mockApi(episodes: Episode[], shows: Show[] = []) {
  // The app only ever passes fetch a path string.
  const fetchMock = jest.fn((path: string): Promise<Response> => {
    const url = new URL(path, 'http://localhost');
    if (url.pathname === '/api/show') {
      return Promise.resolve(jsonResponse(shows.map(toApiShow)));
    }
    if (/^\/api\/show\/[^/]+$/.test(url.pathname)) {
      return Promise.resolve(jsonResponse({ contributors: [] }));
    }
    const start = Number(url.searchParams.get('start'));
    const end = Number(url.searchParams.get('end'));
    const alias = /^\/api\/show\/([^/]+)\/episodes$/.exec(url.pathname)?.[1];
    const matching = episodes
      .filter((episode) => episode.plannedFrom < end && episode.plannedTo > start)
      .filter((episode) => alias === undefined || episode.show.alias === alias)
      .sort((a, b) => a.plannedFrom - b.plannedFrom);
    return Promise.resolve(jsonResponse(matching.map(toApiEpisode)));
  });
  globalThis.fetch = fetchMock as typeof fetch;
  return fetchMock;
}

/** The paths requested so far, in order. */
export function requestedUrls(fetchMock: ReturnType<typeof mockApi>): string[] {
  return fetchMock.mock.calls.map(([path]) => path);
}

export const serverError = () => Promise.resolve(jsonResponse('Bad Gateway', 502));
