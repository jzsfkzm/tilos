import type { Episode } from '../api/types';
import { formatShortDateTime } from '../lib/dates';
import type { PlayerState } from './player';

/** The page's title while nothing is loaded. The same as the one in index.html. */
export const SITE_TITLE = 'Tilos Rádió 90.3';

/**
 * The browser tab's title: what is loaded in the player and, for a recording, when it
 * aired. It comes before the station's name so that it is what survives in a narrow tab,
 * and "▶" leads it while it is actually playing.
 *
 * @param onAir The show being broadcast now, if known, to name the live stream by.
 */
export function pageTitle({ track, status }: PlayerState, onAir: Episode | undefined): string {
  if (!track) return SITE_TITLE;
  const what =
    track.kind === 'episode'
      ? `${track.episode.show.name} · ${formatShortDateTime(track.episode.plannedFrom)}`
      : onAir
        ? `Élő: ${onAir.show.name}`
        : 'Élő adás';
  const isPlaying = status === 'playing' || status === 'loading';
  return `${isPlaying ? '▶ ' : ''}${what} – ${SITE_TITLE}`;
}
