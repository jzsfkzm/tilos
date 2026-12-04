import {
  queryOptions,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { getEpisodes, MAX_EPISODE_WINDOW_MS } from '../../api/client';
import type { Episode } from '../../api/types';
import { findOnAir, mergeStarted } from '../../lib/episodes';

// The feed is cut into fixed 7-day windows (the most the API serves at once) counted from
// the epoch, so each window is its own cache entry and "one more week" is one more query.
const WINDOW_MS = MAX_EPISODE_WINDOW_MS;

/** A just-finished broadcast gets its recording a while after it ends. */
const SETTLE_MS = 6 * 60 * 60 * 1000;

const WINDOW_KEY = ['episodes', 'window'] as const;

/** How many windows the feed has to show for a broadcast that started at `timestamp` to be in it. */
export function windowsToReach(timestamp: number, now: number): number {
  return Math.max(1, Math.floor(now / WINDOW_MS) - Math.floor(timestamp / WINDOW_MS) + 1);
}

function windowQuery(index: number, now: number) {
  const start = index * WINDOW_MS;
  const end = start + WINDOW_MS;
  // A window well in the past never changes. The recent ones gain new broadcasts and
  // recordings as the day goes on, so they are polled.
  const settled = end + SETTLE_MS < now;
  return queryOptions({
    queryKey: [...WINDOW_KEY, index],
    queryFn: ({ signal }) => getEpisodes(start, end, signal),
    staleTime: settled ? Infinity : 60_000,
    refetchInterval: settled ? false : 5 * 60_000,
  });
}

function combineWindows(results: UseQueryResult<Episode[]>[]) {
  return {
    lists: results.flatMap((result) => (result.data ? [result.data] : [])),
    isBusy: results.some((result) => result.isPending || (result.isError && result.isFetching)),
    isError: results.some((result) => result.isError && !result.isFetching),
    // Whether going further back still turns up broadcasts.
    reachedEmptyWindow: results.at(-1)?.data?.length === 0,
  };
}

/**
 * Every broadcast that has started, newest first, covering the current window and
 * `windows - 1` before it.
 */
export function useEpisodeFeed(windows: number, now: number) {
  const queryClient = useQueryClient();
  const current = Math.floor(now / WINDOW_MS);
  const { lists, isBusy, isError, reachedEmptyWindow } = useQueries({
    queries: Array.from({ length: windows }, (_, i) => windowQuery(current - i, now)),
    combine: combineWindows,
  });
  const episodes = useMemo(() => mergeStarted(lists, now), [lists, now]);

  const retry = () =>
    queryClient.refetchQueries({
      queryKey: WINDOW_KEY,
      predicate: (query) => query.state.status === 'error',
    });

  return { episodes, isBusy, isError, reachedEmptyWindow, retry };
}

/** The episode on air at `now`, read from the same cache entry the feed's first window uses. */
export function useOnAirEpisode(now: number): Episode | undefined {
  const { data } = useQuery(windowQuery(Math.floor(now / WINDOW_MS), now));
  return data && findOnAir(data, now);
}
