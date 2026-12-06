import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

export const PLAYBACK_SPEEDS = Array.from({ length: 16 }, (_, index) => (index + 5) / 10);
export type PlaybackSpeed = number;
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
