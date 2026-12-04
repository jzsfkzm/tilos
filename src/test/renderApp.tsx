import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { AppProviders } from '../AppProviders';
import { liveStreamStore } from '../player/liveStreams';
import { Player } from '../player/player';
import { positionsStore } from '../player/positions';
import { createFakeAudio } from './fakeAudio';

/** Renders the whole app around a fake audio element. Mock the API first (see mockApi). */
export function renderApp() {
  const audio = createFakeAudio();
  const player = new Player(audio.element, liveStreamStore, positionsStore);
  const queryClient = new QueryClient({
    // No retries, so a failure shows at once; no cache timers left running after the test.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const user = userEvent.setup();

  render(
    <AppProviders player={player} queryClient={queryClient}>
      <App />
    </AppProviders>,
  );

  return { audio, user };
}
