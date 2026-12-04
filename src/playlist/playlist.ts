import { useSyncExternalStore } from 'react';
import type { Episode } from '../api/types';
import { createPersistentStore } from '../lib/persistentStore';

export function isEpisode(value: unknown): value is Episode {
  if (!value || typeof value !== 'object') return false;
  const e = value as Episode;
  return (
    typeof e.key === 'string' &&
    typeof e.plannedFrom === 'number' &&
    typeof e.plannedTo === 'number' &&
    (typeof e.audioUrl === 'string' || e.audioUrl === null) &&
    (typeof e.title === 'string' || e.title === null) &&
    !!e.show &&
    typeof e.show.id === 'string' &&
    typeof e.show.name === 'string' &&
    typeof e.show.alias === 'string'
  );
}

export const playlistStore = createPersistentStore<Episode[]>('tilos.playlist.v1', [], (value) =>
  Array.isArray(value) ? value.filter(isEpisode) : [],
);

export function togglePlaylist(episode: Episode): void {
  const current = playlistStore.get();
  playlistStore.set(
    current.some((item) => item.key === episode.key)
      ? current.filter((item) => item.key !== episode.key)
      : [...current, episode],
  );
}

export function movePlaylistItem(key: string, targetKey: string): void {
  const items = playlistStore.get();
  const index = items.findIndex((item) => item.key === key);
  const target = items.findIndex((item) => item.key === targetKey);
  if (index < 0 || target < 0 || index === target) return;
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  playlistStore.set(next);
}

export function usePlaylist(): Episode[] {
  return useSyncExternalStore(playlistStore.subscribe, playlistStore.get);
}
