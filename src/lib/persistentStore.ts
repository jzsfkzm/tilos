/**
 * A value kept in localStorage that React can read with useSyncExternalStore.
 * When storage cannot be read or written (private mode, quota), the value lives in memory
 * for the session instead of failing.
 */
export interface PersistentStore<T> {
  get: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * @param parse Turns whatever JSON was stored into a valid value. It may throw; the
 *   fallback is used then.
 */
export function createPersistentStore<T>(
  key: string,
  fallback: T,
  parse: (stored: unknown) => T,
): PersistentStore<T> {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : parse(JSON.parse(raw) as unknown);
    } catch {
      return fallback;
    }
  };

  let value = read();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  // Another tab wrote this key, or cleared storage (which arrives with a null key).
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== key) return;
    value = read();
    notify();
  });

  return {
    get: () => value,
    set: (next) => {
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Keep the in-memory value; it just will not survive a reload.
      }
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
