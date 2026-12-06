import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

export const PLAYBACK_SPEEDS = [0.5, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.5, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
export const DEFAULT_PLAYBACK_SPEED: PlaybackSpeed = 1;

export function isPlaybackSpeed(value: unknown): value is PlaybackSpeed {
  return PLAYBACK_SPEEDS.some((speed) => speed === value);
}

export const playbackSpeedStore = createPersistentStore<PlaybackSpeed>(
  'tilos.playbackSpeed.v1',
  DEFAULT_PLAYBACK_SPEED,
  (stored) => (isPlaybackSpeed(stored) ? stored : DEFAULT_PLAYBACK_SPEED),
);

export function usePlaybackSpeed(): PlaybackSpeed {
  return useSyncExternalStore(playbackSpeedStore.subscribe, playbackSpeedStore.get);
}
