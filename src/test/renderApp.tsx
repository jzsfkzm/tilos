import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { AppProviders } from '../AppProviders';
import { createTestPlayer } from './testPlayer';

interface RenderAppOptions {
  /** Start as the page does after a reload rather than on a fresh visit. */
  reloaded?: boolean;
  /** Have the browser refuse to start sound until the listener clicks or presses a key. */
  autoplayBlocked?: boolean;
}

/**
 * Starts the whole app, as main.tsx does, around a fake audio element. Each call is a new
 * page load: what earlier ones left in localStorage is still there. Mock the API first
 * (see mockApi).
 */
export function renderApp({ reloaded = false, autoplayBlocked = false }: RenderAppOptions = {}) {
  const { audio, player } = createTestPlayer();
  if (autoplayBlocked) {
    audio.play.mockRejectedValueOnce(new DOMException('needs a user gesture', 'NotAllowedError'));
  }
  player.restore({ resume: reloaded });
  const queryClient = new QueryClient({
    // No retries, so a failure shows at once; no cache timers left running after the test.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const user = userEvent.setup();

  const { unmount } = render(
    <AppProviders player={player} queryClient={queryClient}>
      <App />
    </AppProviders>,
  );

  return { audio, user, closePage: unmount };
}
