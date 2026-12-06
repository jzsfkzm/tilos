import { favoritesStore } from '../../favorites/favorites';
import { languageStore } from '../../i18n/language';
import { liveStreamStore } from '../../player/liveStreams';
import { playbackSpeedStore } from '../../player/playbackSpeed';
import { positionsStore } from '../../player/positions';
import { playlistStore } from '../../playlist/playlist';
import { makeEpisode } from '../../test/fixtures';
import { applySettings, decodeSettings, exportSettings } from './portableSettings';

test('round trips every setting, including Hungarian text and playlist order', () => {
  const first = makeEpisode({ show: 'Árvíztűrő tükörfúrógép', from: 100, to: 200 });
  const second = makeEpisode({ show: 'Másik műsor', from: 300, to: 400 });
  languageStore.set('en');
  liveStreamStore.set('mp3-256');
  playbackSpeedStore.set(1.1);
  favoritesStore.set([{ id: 'egy', alias: 'egy', name: 'Kedvenc műsor' }]);
  playlistStore.set([second, first]);
  positionsStore.set({ [first.key]: { seconds: 123, savedAt: 456 } });
  const encoded = exportSettings('dark');
  languageStore.set('hu');
  liveStreamStore.set('mp3-128');
  playbackSpeedStore.set(1);
  favoritesStore.set([]);
  playlistStore.set([]);
  positionsStore.set({});
  const decoded = decodeSettings(encoded);
  expect(decoded?.mode).toBe('dark');
  applySettings(decoded!);
  expect(languageStore.get()).toBe('en');
  expect(liveStreamStore.get()).toBe('mp3-256');
  expect(playbackSpeedStore.get()).toBe(1.1);
  expect(favoritesStore.get()[0].name).toBe('Kedvenc műsor');
  expect(playlistStore.get()).toEqual([second, first]);
  expect(positionsStore.get()[first.key].seconds).toBe(123);
});

test('rejects invalid and incomplete snapshots', () => {
  expect(decodeSettings('not base64')).toBeNull();
  expect(decodeSettings(btoa(JSON.stringify({ version: 1, language: 'en' })))).toBeNull();
  expect(decodeSettings(btoa(JSON.stringify({ version: 2 })))).toBeNull();
});

test('imports older settings without a speed at normal speed and rejects invalid speeds', () => {
  const legacy = {
    version: 1,
    language: 'en',
    mode: 'system',
    liveStream: 'mp3-128',
    favorites: [],
    playlist: [],
    positions: {},
  };
  expect(decodeSettings(btoa(JSON.stringify(legacy)))?.playbackSpeed).toBe(1);
  expect(decodeSettings(btoa(JSON.stringify({ ...legacy, playbackSpeed: 1.35 })))).toBeNull();
});
