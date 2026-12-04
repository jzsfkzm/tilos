import { createContext, use, useSyncExternalStore } from 'react';
import type { Player, PlayerProgress, PlayerState } from './player';

export const PlayerContext = createContext<Player | null>(null);

/** The player's actions. Stable for the app's lifetime, so it never causes a re-render. */
export function usePlayer(): Player {
  const player = use(PlayerContext);
  if (!player) throw new Error('usePlayer needs a PlayerContext provider above it');
  return player;
}

/** What is loaded and whether it is playing. */
export function usePlayerState(): PlayerState {
  const player = usePlayer();
  return useSyncExternalStore(player.subscribeState, player.getState);
}

/** Position and length. Updates several times a second while playing. */
export function usePlayerProgress(): PlayerProgress {
  const player = usePlayer();
  return useSyncExternalStore(player.subscribeProgress, player.getProgress);
}
