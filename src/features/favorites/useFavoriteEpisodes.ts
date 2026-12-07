import {
  queryOptions,
  useQueries,
  useQueryClient,
  type UseQueryResult,
  type QueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { getShowEpisodes } from '../../api/client';
import type { Episode } from '../../api/types';
import type { FavoriteShow } from '../../favorites/favorites';
import { mergeStarted } from '../../lib/episodes';

const DAY_MS = 24 * 60 * 60 * 1000;

const SHOW_KEY = ['episodes', 'show'] as const;

/** How far back the list reaches at first, and how much each "load earlier" adds. */
export const DAYS_STEP = 90;

/**
 * How many days, in whole steps, the list has to cover for a broadcast that started at
 * `timestamp` to be in it.
 */
export function daysToReach(timestamp: number, now: number): number {
  return Math.max(1, Math.ceil((now - timestamp) / DAY_MS / DAYS_STEP)) * DAYS_STEP;
}

function showQuery(alias: string, days: number, queryClient: QueryClient) {
  return queryOptions({
    queryKey: [...SHOW_KEY, alias, days],
    // The window ends at the moment of each fetch, so a refetch picks up new broadcasts.
    queryFn: ({ signal }) => {
      const end = Date.now();
      return getShowEpisodes(alias, end - days * DAY_MS, end, signal);
    },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    // Going further back refetches a longer window; keep showing the shorter one meanwhile.
    // useQueries does not supply previous data to placeholderData when its queries change.
    placeholderData: queryClient.getQueryData<Episode[]>([...SHOW_KEY, alias, days - DAYS_STEP]),
  });
}

function combineShows(results: UseQueryResult<Episode[]>[]) {
  return {
    lists: results.flatMap((result) => (result.data ? [result.data] : [])),
    isBusy: results.some(
      (result) =>
        result.isPending || result.isPlaceholderData || (result.isError && result.isFetching),
    ),
    isError: results.some((result) => result.isError && !result.isFetching),
  };
}

/** The starred shows' broadcasts from the last `days` days, merged newest first. */
export function useFavoriteEpisodes(favorites: FavoriteShow[], days: number, now: number) {
  const queryClient = useQueryClient();
  const { lists, isBusy, isError } = useQueries({
    queries: favorites.map((show) => showQuery(show.alias, days, queryClient)),
    combine: combineShows,
  });
  const episodes = useMemo(() => mergeStarted(lists, now), [lists, now]);

  const retry = () =>
    queryClient.refetchQueries({
      queryKey: SHOW_KEY,
      predicate: (query) => query.state.status === 'error',
    });

  return { episodes, isBusy, isError, retry };
}
