import { act, screen, within } from '@testing-library/react';
import { budapest, makeEpisode, makeShow, NOW } from './test/fixtures';
import { mockApi, requestedUrls, serverError } from './test/mockApi';
import { renderApp } from './test/renderApp';

const LIVE_256 = 'https://stream.tilos.hu/tilos';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const manaManaShow = makeShow('Mana Mana');

// Friday 4 December 2026, 15:24. The API's 7-day windows turn over on Thursdays at 01:00
// Budapest time, so everything from 3 December on is in the first window.
const onAir = makeEpisode({
  show: makeShow('Roadmovie', 'SPEECH'),
  from: budapest(4, 15),
  to: budapest(4, 16, 30),
  recorded: false,
});
const justEnded = makeEpisode({
  show: makeShow('Mezítlábas Mesék', 'SPEECH'),
  from: budapest(4, 13),
  to: budapest(4, 15),
  recorded: false,
});
const optimal = makeEpisode({ show: 'Optimal', from: budapest(4, 0), to: budapest(4, 3) });
const manaMana = makeEpisode({
  show: manaManaShow,
  from: budapest(3, 15),
  to: budapest(3, 16, 30),
  title: 'MANA MANA 1214 - Urban Vinyl',
});
const upcoming = makeEpisode({ show: 'Later Tonight', from: budapest(4, 18), to: budapest(4, 20) });
const lastWeek = makeEpisode({
  show: manaManaShow,
  from: budapest(3, 15) - WEEK_MS,
  to: budapest(3, 16, 30) - WEEK_MS,
  title: 'MANA MANA 1213 - Pitebeat',
});

const EPISODES = [onAir, justEnded, optimal, manaMana, upcoming, lastWeek];

/** The rows' play buttons, top to bottom, by accessible name. */
function rowNames(): (string | null)[] {
  return screen
    .getAllByRole('button', { name: /^(Lejátszás|Élő adás hallgatása|Szünet): / })
    .map((row) => row.getAttribute('aria-label'));
}

beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

test('shows the station name', () => {
  mockApi([]);
  renderApp();

  expect(screen.getByRole('heading', { name: 'Tilos Rádió' })).toBeInTheDocument();
});

describe('the episode feed', () => {
  test('lists the broadcasts that have started, newest first, under a heading per day', async () => {
    mockApi(EPISODES);
    renderApp();

    expect(await screen.findByText('Ma · december 4., péntek')).toBeInTheDocument();
    expect(screen.getByText('Tegnap · december 3., csütörtök')).toBeInTheDocument();
    expect(rowNames()).toEqual([
      'Élő adás hallgatása: Roadmovie, 15:00–16:30',
      'Lejátszás: Mezítlábas Mesék, 13:00–15:00, a felvétel még nem érhető el',
      'Lejátszás: Optimal, 00:00–03:00',
      'Lejátszás: Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl',
    ]);
  });

  test('plays an archived episode when its row is clicked, and pauses it on a second click', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.play).toHaveBeenCalledTimes(1);

    act(() => audio.startPlaying());
    await user.click(screen.getByRole('button', { name: /^Szünet: Mana Mana/ }));

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /^Lejátszás: Mana Mana/ })).toBeInTheDocument();
  });

  test('tunes in to the live stream from the row that is on air', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(
      await screen.findByRole('button', { name: /^Élő adás hallgatása: Roadmovie/ }),
    );

    expect(audio.element.src).toBe(LIVE_256);
  });

  test('a broadcast whose recording is not published yet cannot be played', async () => {
    mockApi(EPISODES);
    renderApp();

    const row = await screen.findByRole('button', { name: /^Lejátszás: Mezítlábas Mesék/ });

    expect(row).toHaveAttribute('aria-disabled', 'true');
  });

  test('loads the week before on request', async () => {
    const fetchMock = mockApi(EPISODES);
    const { user } = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1214/ });
    expect(screen.queryByRole('button', { name: /1213/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Korábbiak betöltése' }));

    expect(
      await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ }),
    ).toBeVisible();
    const thisWindow = Math.floor(NOW / WEEK_MS) * WEEK_MS;
    expect(requestedUrls(fetchMock)).toEqual([
      `/api/episode?start=${thisWindow}&end=${thisWindow + WEEK_MS}`,
      `/api/episode?start=${thisWindow - WEEK_MS}&end=${thisWindow}`,
    ]);
  });

  test('says so when the API fails, and loads on retry', async () => {
    const fetchMock = mockApi(EPISODES);
    fetchMock.mockImplementationOnce(serverError);
    const { user } = renderApp();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Nem sikerült betölteni az adásokat.');

    await user.click(within(alert).getByRole('button', { name: 'Újra' }));

    expect(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('favorites', () => {
  test('starring a show marks it on every one of its rows and saves it', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await user.click(await screen.findByRole('button', { name: 'Korábbiak betöltése' }));
    await screen.findByRole('button', { name: /1213/ });
    const stars = () => screen.getAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' });
    expect(stars()).toHaveLength(2);

    await user.click(stars()[0]);

    for (const star of stars()) expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Kedvenc műsor: Optimal' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(JSON.parse(localStorage.getItem('tilos.favorites.v1') ?? '[]')).toEqual([
      { id: 'id-mana-mana', alias: 'mana-mana', name: 'Mana Mana' },
    ]);
  });

  test('starring a favorite again removes it', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    const star = await screen.findByRole('button', { name: 'Kedvenc műsor: Optimal' });

    await user.click(star);
    await user.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('tilos.favorites.v1')).toBe('[]');
  });
});
