import { useQueries } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getShowEpisodes } from '../api/client';
import { useFavorites } from '../favorites/favorites';
import { addFavoriteEpisodes, autoFavoritesStore, useAutoFavorites } from './autoFavorites';

export function useAutoFavoriteEpisodes() {
  const favorites = useFavorites();
  const state = useAutoFavorites();
  // Persist the first-visit cutoff even if there are no favorites yet.
  useEffect(() => {
    autoFavoritesStore.set(autoFavoritesStore.get());
  }, []);
  const results = useQueries({
    queries: favorites.map((show) => ({
      queryKey: ['autoFavorites', show.id, show.alias, state.cutoff],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getShowEpisodes(show.alias, state.cutoff, Date.now(), signal),
      enabled: state.enabled,
      refetchInterval: 5 * 60_000,
      staleTime: 60_000,
    })),
  });
  useEffect(() => {
    if (!state.enabled) return;
    addFavoriteEpisodes(
      results.flatMap((result) => result.data ?? []),
      Date.now(),
    );
  });
}
