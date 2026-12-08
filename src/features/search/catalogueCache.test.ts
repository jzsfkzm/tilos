import { getShowContributors, getShows } from '../../api/client';
import { makeCatalogueShow } from '../../test/fixtures';
import { cachedContributors, cachedShows } from './catalogueCache';

jest.mock('../../api/client', () => ({ getShows: jest.fn(), getShowContributors: jest.fn() }));

const show = makeCatalogueShow('Mana Mana');
const fetchShows = jest.mocked(getShows);
const fetchContributors = jest.mocked(getShowContributors);

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  fetchShows.mockResolvedValue([show]);
  fetchContributors.mockResolvedValue({ [show.id]: ['Suefo'] });
});

test('reuses catalogue and contributors across calls, then refreshes after a week', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000_000);
  expect(await cachedShows()).toEqual([show]);
  expect(await cachedContributors([show])).toEqual({ [show.id]: ['Suefo'] });
  await cachedShows();
  await cachedContributors([show]);
  expect(fetchShows).toHaveBeenCalledTimes(1);
  expect(fetchContributors).toHaveBeenCalledTimes(1);
  now.mockReturnValue(1_000_000_000 + 7 * 24 * 60 * 60 * 1000);
  await cachedShows();
  await cachedContributors([show]);
  expect(fetchShows).toHaveBeenCalledTimes(2);
  expect(fetchContributors).toHaveBeenCalledTimes(2);
  now.mockRestore();
});

test('refreshes contributors when the catalogue changes', async () => {
  await cachedContributors([show]);
  await cachedContributors([show, makeCatalogueShow('Another')]);
  expect(fetchContributors).toHaveBeenCalledTimes(2);
});

test('works when storage is unavailable or malformed', async () => {
  localStorage.setItem('tilos.searchShows.v1', '{bad');
  expect(await cachedShows()).toEqual([show]);
  const read = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied');
  });
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('denied');
  });
  expect(await cachedShows()).toEqual([show]);
  expect(await cachedContributors([show])).toEqual({ [show.id]: ['Suefo'] });
  read.mockRestore();
  write.mockRestore();
});
