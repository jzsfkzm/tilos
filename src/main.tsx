import { playbackSpeedStore } from './player/playbackSpeed';
import { QueryClient } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { cachedContributors, cachedShows } from './features/search/catalogueCache';
import { initializeAnalytics } from './analytics/analytics';
import { AppProviders } from './AppProviders';
import { lastPlayedStore } from './player/lastPlayed';
import { liveStreamStore } from './player/liveStreams';
import { Player } from './player/player';
import { positionsStore } from './player/positions';

initializeAnalytics(import.meta.env.PROD, window.location.hostname);

const player = new Player(new Audio(), {
  liveStream: liveStreamStore,
  playbackSpeed: playbackSpeedStore,
  positions: positionsStore,
  lastPlayed: lastPlayedStore,
});

// Put back what was on. After a reload it also carries on playing; on a fresh visit it
// waits for a press, since sound starting unasked in a newly opened tab would be a surprise.
const reloaded = performance
  .getEntriesByType('navigation')
  .some((entry) => (entry as PerformanceNavigationTiming).type === 'reload');
player.restore({ resume: reloaded });

// Closing or reloading the tab gives no pause to save on, so save on the way out.
window.addEventListener('pagehide', player.rememberPosition);
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// Warm the search cache without holding up the player or the first render.
void queryClient
  .fetchQuery({
    queryKey: ['shows'],
    queryFn: ({ signal }) => cachedShows(signal),
    staleTime: 60 * 60 * 1000,
  })
  .then((shows) =>
    queryClient.prefetchQuery({
      queryKey: ['show-contributors'],
      queryFn: ({ signal }) => cachedContributors(shows, signal),
      staleTime: 60 * 60 * 1000,
      retry: false,
    }),
  )
  .catch(() => {
    // Search will offer a retry if the station is unavailable.
  });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders player={player} queryClient={queryClient}>
      <App />
    </AppProviders>
  </StrictMode>,
);
