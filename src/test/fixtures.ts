import type { Episode, Show, ShowRef, ShowStatus, ShowType } from '../api/types';

/** Budapest wall-clock time in December 2026, when the zone is UTC+1. */
export function budapest(day: number, hour: number, minute = 0): number {
  return Date.UTC(2026, 11, day, hour - 1, minute);
}

/** "Now" for tests: Friday 4 December 2026, 15:24 in Budapest. */
export const NOW = budapest(4, 15, 24);

export function makeShow(name: string, type: ShowType = 'MUSIC'): ShowRef {
  const alias = name.toLowerCase().replaceAll(' ', '-');
  return { id: `id-${alias}`, alias, name, type };
}

/** A catalogue entry for a show, running unless said otherwise. */
export function makeCatalogueShow(
  name: string,
  details: { status?: ShowStatus; description?: string; type?: ShowType } = {},
): Show {
  return {
    ...makeShow(name, details.type),
    status: details.status ?? 'ACTIVE',
    description: details.description ?? null,
  };
}

interface EpisodeSpec {
  show: ShowRef | string;
  from: number;
  to: number;
  title?: string;
  /** Whether the archive has the recording yet. */
  recorded?: boolean;
}

export function makeEpisode({ show, from, to, title, recorded = true }: EpisodeSpec): Episode {
  const ref = typeof show === 'string' ? makeShow(show) : show;
  return {
    key: `${ref.id}:${from}`,
    show: ref,
    title: title ?? null,
    plannedFrom: from,
    plannedTo: to,
    audioUrl: recorded ? `https://archive.tilos.hu/mp3/tilos-${ref.alias}-${from}.mp3` : null,
  };
}
