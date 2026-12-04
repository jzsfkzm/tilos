import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';
import { MESSAGES, type Language, type Messages } from './messages';

/** The interface language, Hungarian until the listener picks another. */
export const languageStore = createPersistentStore<Language>('tilos.language.v1', 'hu', (stored) =>
  stored === 'en' ? 'en' : 'hu',
);

export function useLanguage(): Language {
  return useSyncExternalStore(languageStore.subscribe, languageStore.get);
}

/** The interface's texts in the chosen language. Re-renders when the language changes. */
export function useMessages(): Messages {
  return MESSAGES[useLanguage()];
}

/** The same texts for code outside React, read at the moment of the call. */
export function currentMessages(): Messages {
  return MESSAGES[languageStore.get()];
}
