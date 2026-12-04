import { QueryClient } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppProviders } from './AppProviders';
import { liveStreamStore } from './player/liveStreams';
import { Player } from './player/player';

const player = new Player(new Audio(), liveStreamStore);
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders player={player} queryClient={queryClient}>
      <App />
    </AppProviders>
  </StrictMode>,
);
