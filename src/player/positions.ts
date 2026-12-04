import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

interface SavedPosition {
  /** How far into the recording the listener was. */
  seconds: number;
  /** Epoch milliseconds. The entries saved longest ago are the first to be dropped. */
  savedAt: number;
}

/** Where the listener stopped in each episode they have started, by episode key. */
export type Positions = Readonly<Record<string, SavedPosition>>;

/** Once this many episodes are remembered, saving another forgets the oldest. */
export const MAX_REMEMBERED = 200;

const NONE: Positions = {};

export function isSavedPosition(value: unknown): value is SavedPosition {
  if (typeof value !== 'object' || value === null) return false;
  const { seconds, savedAt } = value as Record<string, unknown>;
  return typeof seconds === 'number' && typeof savedAt === 'number';
}

/** The remembered positions, kept across visits. */
export const positionsStore = createPersistentStore<Positions>(
  'tilos.positions.v1',
  NONE,
  (stored) =>
    typeof stored === 'object' && stored !== null
      ? Object.fromEntries(Object.entries(stored).filter(([, value]) => isSavedPosition(value)))
      : NONE,
);

/** The positions with one episode's position set, dropping the oldest entry if over the limit. */
export function withPosition(
  positions: Positions,
  key: string,
  seconds: number,
  now: number,
): Positions {
  const next: Positions = { ...positions, [key]: { seconds: Math.floor(seconds), savedAt: now } };
  const keys = Object.keys(next);
  if (keys.length <= MAX_REMEMBERED) return next;
  const oldest = keys.reduce((a, b) => (next[a].savedAt <= next[b].savedAt ? a : b));
  return withoutPosition(next, oldest);
}

/** The positions with one episode forgotten. The same object if it was not remembered. */
export function withoutPosition(positions: Positions, key: string): Positions {
  if (!(key in positions)) return positions;
  return Object.fromEntries(Object.entries(positions).filter(([other]) => other !== key));
}

export function usePositions(): Positions {
  return useSyncExternalStore(positionsStore.subscribe, positionsStore.get);
}
