import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

/** Episode keys whose recordings have played to the end. */
export const finishedStore = createPersistentStore<string[]>('tilos.finished.v1', [], (stored) =>
  Array.isArray(stored) ? stored.filter((key): key is string => typeof key === 'string') : [],
);

export function markFinished(key: string): void {
  const finished = finishedStore.get();
  if (!finished.includes(key)) finishedStore.set([...finished, key]);
}

export function clearFinished(key: string): void {
  const finished = finishedStore.get();
  if (finished.includes(key)) finishedStore.set(finished.filter((item) => item !== key));
}

export function useFinished(): string[] {
  return useSyncExternalStore(finishedStore.subscribe, finishedStore.get);
}
