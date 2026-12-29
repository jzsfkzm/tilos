import { useSyncExternalStore } from 'react';
import type { Episode } from '../api/types';
import { createPersistentStore } from '../lib/persistentStore';
import { playlistStore } from './playlist';

interface AutoFavoritesState {
  enabled: boolean;
  cutoff: number;
  processed: string[];
}

const initial = (): AutoFavoritesState => ({ enabled: true, cutoff: Date.now(), processed: [] });
export const autoFavoritesStore = createPersistentStore<AutoFavoritesState>(
  'tilos.autoFavorites.v1',
  initial(),
  (value) => {
    if (!value || typeof value !== 'object') return initial();
    const state = value as AutoFavoritesState;
    return typeof state.enabled === 'boolean' &&
      typeof state.cutoff === 'number' &&
      Number.isFinite(state.cutoff) &&
      Array.isArray(state.processed) &&
      state.processed.every((key) => typeof key === 'string')
      ? state
      : initial();
  },
);

export function useAutoFavorites() {
  return useSyncExternalStore(autoFavoritesStore.subscribe, autoFavoritesStore.get);
}

export function setAutoFavoritesEnabled(enabled: boolean) {
  const state = autoFavoritesStore.get();
  autoFavoritesStore.set({ ...state, enabled, cutoff: enabled ? Date.now() : state.cutoff });
}

export function addFavoriteEpisodes(episodes: Episode[], now: number) {
  const state = autoFavoritesStore.get();
  if (!state.enabled) return;
  const processed = new Set(state.processed);
  const playlist = playlistStore.get();
  const queued = new Set(playlist.map((episode) => episode.key));
  const additions: Episode[] = [];
  for (const episode of [...episodes].sort((a, b) => a.plannedFrom - b.plannedFrom)) {
    if (
      episode.plannedFrom <= state.cutoff ||
      episode.plannedTo > now ||
      !episode.audioUrl ||
      processed.has(episode.key)
    )
      continue;
    processed.add(episode.key);
    if (!queued.has(episode.key)) {
      additions.push(episode);
      queued.add(episode.key);
    }
  }
  if (processed.size === state.processed.length) return;
  if (additions.length) playlistStore.set([...playlist, ...additions]);
  autoFavoritesStore.set({ ...state, processed: [...processed] });
}
