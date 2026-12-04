import { budapest, makeEpisode } from '../test/fixtures';
import { lastPlayedStore, type LastPlayed } from './lastPlayed';

const STORAGE_KEY = 'tilos.lastPlayed.v1';
const manaMana = makeEpisode({ show: 'Mana Mana', from: budapest(3, 15), to: budapest(3, 16, 30) });

/** What the store makes of a value found in localStorage, as on a page load. */
function readBack(stored: unknown): LastPlayed | null {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  return lastPlayedStore.get();
}

test('is empty to begin with', () => {
  expect(lastPlayedStore.get()).toBeNull();
});

test('keeps an episode with everything needed to show and play it', () => {
  const last: LastPlayed = {
    track: { kind: 'episode', episode: manaMana, url: manaMana.audioUrl! },
    playing: true,
  };

  lastPlayedStore.set(last);

  expect(readBack(JSON.parse(localStorage.getItem(STORAGE_KEY)!))).toEqual(last);
});

test('keeps the live stream', () => {
  expect(readBack({ track: { kind: 'live' }, playing: false })).toEqual({
    track: { kind: 'live' },
    playing: false,
  });
});

test.each([
  ['something that is not an object', 'x'],
  ['no track', { playing: true }],
  ['an unknown kind of track', { track: { kind: 'podcast' }, playing: true }],
  ['an episode with no recording address', { track: { kind: 'episode', episode: manaMana } }],
  [
    'an episode missing its show',
    { track: { kind: 'episode', url: 'u', episode: { ...manaMana, show: null } }, playing: true },
  ],
  ['no word on whether it was playing', { track: { kind: 'live' } }],
])('ignores %s in storage', (_description, stored) => {
  expect(readBack(stored)).toBeNull();
});
