import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

/** A starred show. Alias and name are kept so the list works without asking the API. */
export interface FavoriteShow {
  id: string;
  alias: string;
  name: string;
}

export function isFavoriteShow(value: unknown): value is FavoriteShow {
  if (typeof value !== 'object' || value === null) return false;
  const { id, alias, name } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof alias === 'string' && typeof name === 'string';
}

export const favoritesStore = createPersistentStore<FavoriteShow[]>(
  'tilos.favorites.v1',
  [],
  (stored) => (Array.isArray(stored) ? stored.filter(isFavoriteShow) : []),
);

export function toggleFavorite({ id, alias, name }: FavoriteShow): void {
  const current = favoritesStore.get();
  favoritesStore.set(
    current.some((show) => show.id === id)
      ? current.filter((show) => show.id !== id)
      : [...current, { id, alias, name }],
  );
}

/** The starred shows, in the order they were added. Re-renders when the list changes. */
export function useFavorites(): FavoriteShow[] {
  return useSyncExternalStore(favoritesStore.subscribe, favoritesStore.get);
}
