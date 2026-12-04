import type { Episode } from '../api/types';
import { createPersistentStore } from '../lib/persistentStore';
import type { Track } from './player';

/** What was loaded when the page was last open, so the next load can pick it up again. */
export interface LastPlayed {
  track: Track;
  /** Whether the listener had it playing, as opposed to paused. */
  playing: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isEpisode(value: unknown): value is Episode {
  if (!isRecord(value) || !isRecord(value.show)) return false;
  const { key, show, title, plannedFrom, plannedTo, audioUrl } = value;
  return (
    typeof key === 'string' &&
    typeof show.id === 'string' &&
    typeof show.alias === 'string' &&
    typeof show.name === 'string' &&
    (show.type === null || show.type === 'MUSIC' || show.type === 'SPEECH') &&
    (title === null || typeof title === 'string') &&
    typeof plannedFrom === 'number' &&
    typeof plannedTo === 'number' &&
    (audioUrl === null || typeof audioUrl === 'string')
  );
}

function isTrack(value: unknown): value is Track {
  if (!isRecord(value)) return false;
  if (value.kind === 'live') return true;
  return value.kind === 'episode' && typeof value.url === 'string' && isEpisode(value.episode);
}

/**
 * The whole episode is stored, not just its key: the player bar has to show it straight
 * away, before (or without) the feed happening to load the week it aired in.
 */
export const lastPlayedStore = createPersistentStore<LastPlayed | null>(
  'tilos.lastPlayed.v1',
  null,
  (stored) =>
    isRecord(stored) && isTrack(stored.track) && typeof stored.playing === 'boolean'
      ? { track: stored.track, playing: stored.playing }
      : null,
);
