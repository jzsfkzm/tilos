import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { getEpisodes } from './api/client';
import { playlistStore } from './playlist/playlist';
import type { Player } from './player/player';
import { PlayerContext } from './player/usePlayer';
import { theme } from './theme';

interface AppProvidersProps {
  player: Player;
  queryClient: QueryClient;
  children: ReactNode;
}

/** Everything the app's components expect above them. Tests pass in their own player and client. */
export function AppProviders({ player, queryClient, children }: AppProvidersProps) {
  useEffect(
    () =>
      player.subscribeEnded((episode) => {
        const items = playlistStore.get();
        const index = items.findIndex((item) => item.key === episode.key);
        if (index < 0) return;
        // Continue through the remaining queue even if playback began on its last row.
        const next = items[index + 1] ?? items[0];
        playlistStore.set(items.filter((item) => item.key !== episode.key));
        if (next?.key === episode.key) return;
        if (next?.audioUrl) player.playEpisode(next);
        else if (next) {
          // A broadcast queued before its recording was published may have one now.
          void getEpisodes(next.plannedFrom, next.plannedTo)
            .then((episodes) => {
              const refreshed = episodes.find((item) => item.key === next.key);
              const track = player.getState().track;
              if (
                !refreshed?.audioUrl ||
                track?.kind !== 'episode' ||
                track.episode.key !== episode.key ||
                player.getState().status !== 'paused' ||
                !playlistStore.get().some((item) => item.key === next.key)
              )
                return;
              playlistStore.set(
                playlistStore.get().map((item) => (item.key === next.key ? refreshed : item)),
              );
              player.playEpisode(refreshed);
            })
            .catch(() => {
              /* Keep the item queued if its recording is still unavailable. */
            });
        }
      }),
    [player],
  );
  return (
    // Light or dark follows the system until the listener picks one in the settings.
    // noSsr: there is no server render to match, so the mode applies on the first paint.
    <ThemeProvider theme={theme} defaultMode="system" noSsr>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <PlayerContext value={player}>{children}</PlayerContext>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
