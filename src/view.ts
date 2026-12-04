import { createPersistentStore } from './lib/persistentStore';

/** The two tabs. */
export type View = 'feed' | 'favorites';

/** The tab the listener was last on, so the next page load opens on it. */
export const viewStore = createPersistentStore<View>('tilos.view.v1', 'feed', (stored) =>
  stored === 'favorites' ? 'favorites' : 'feed',
);
