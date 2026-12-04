import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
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
  return (
    // noSsr: there is no server render to match, so the chosen mode applies on the first paint.
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <PlayerContext value={player}>{children}</PlayerContext>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
