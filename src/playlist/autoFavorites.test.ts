import { makeEpisode } from '../test/fixtures';
import { addFavoriteEpisodes, autoFavoritesStore, setAutoFavoritesEnabled } from './autoFavorites';
import { playlistStore } from './playlist';

beforeEach(() => {
  playlistStore.set([]);
  autoFavoritesStore.set({ enabled: true, cutoff: 100, processed: [] });
});

test('adds new recorded broadcasts in chronological order only once', () => {
  const old = makeEpisode({ show: 'Old', from: 100, to: 110 });
  const first = makeEpisode({ show: 'First', from: 120, to: 130 });
  const second = makeEpisode({ show: 'Second', from: 140, to: 150 });
  const live = makeEpisode({ show: 'Live', from: 160, to: 210, recorded: false });
  addFavoriteEpisodes([second, old, live, first], 200);
  expect(playlistStore.get()).toEqual([first, second]);
  playlistStore.set([]);
  addFavoriteEpisodes([first, second, live], 200);
  expect(playlistStore.get()).toEqual([]);
  addFavoriteEpisodes([{ ...live, audioUrl: 'recording' }], 220);
  expect(playlistStore.get()).toHaveLength(1);
});

test('does not duplicate queued episodes and resets the cutoff when reenabled', () => {
  const episode = makeEpisode({ show: 'Queued', from: 120, to: 130 });
  playlistStore.set([episode]);
  addFavoriteEpisodes([episode], 200);
  expect(playlistStore.get()).toEqual([episode]);
  playlistStore.set([]);
  addFavoriteEpisodes([episode], 200);
  expect(playlistStore.get()).toEqual([]);
  setAutoFavoritesEnabled(false);
  jest.spyOn(Date, 'now').mockReturnValue(200);
  setAutoFavoritesEnabled(true);
  addFavoriteEpisodes([episode], 300);
  expect(playlistStore.get()).toEqual([]);
  jest.restoreAllMocks();
});
