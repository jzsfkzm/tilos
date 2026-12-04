import { act, fireEvent, screen, within } from '@testing-library/react';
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

describe('the player bar', () => {
  const playerBar = () => screen.queryByRole('contentinfo', { name: 'Lejátszó' });

  test('appears once something is played and says what it is', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    expect(playerBar()).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Lejátszás: Mana Mana/ }));

    const bar = within(playerBar()!);
    expect(bar.getByText('Mana Mana')).toBeVisible();
    expect(bar.getByText('dec. 3. 15:00 · MANA MANA 1214 - Urban Vinyl')).toBeVisible();
  });

  test('pauses and resumes with its own button', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => audio.startPlaying());

    await user.click(screen.getByRole('button', { name: 'Szünet' }));
    expect(audio.pause).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Lejátszás' }));
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  test('shows the position and length, and seeks with the slider', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    const slider = screen.getByRole('slider', { name: 'Pozíció' });
    expect(slider).toBeDisabled();

    act(() => {
      audio.startPlaying();
      audio.reportDuration(5400);
      audio.advanceTo(60);
    });

    const bar = within(playerBar()!);
    expect(bar.getByText('1:00')).toBeVisible();
    expect(bar.getByText('1:30:00')).toBeVisible();

    fireEvent.change(slider, { target: { value: '3000' } });

    expect(audio.element.currentTime).toBe(3000);
    expect(bar.getByText('50:00')).toBeVisible();
  });

  test('skips back 10 and forward 30 seconds', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => {
      audio.startPlaying();
      audio.reportDuration(5400);
      audio.advanceTo(100);
    });

    await user.click(screen.getByRole('button', { name: 'Előre 30 másodpercet' }));
    expect(audio.element.currentTime).toBe(130);

    await user.click(screen.getByRole('button', { name: 'Vissza 10 másodpercet' }));
    expect(audio.element.currentTime).toBe(120);
  });

  test('says so when the recording is not in the archive', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));

    act(() => audio.fail());

    expect(within(playerBar()!).getByRole('alert')).toHaveTextContent(
      'Ez az adás nem érhető el az archívumban.',
    );
  });
});

describe('the live stream', () => {
  const LIVE_128 = 'https://stream.tilos.hu/tilos_128.mp3';
  const QUALITY_KEY = 'tilos.liveStream.v1';

  const qualityButton = () => screen.getByRole('button', { name: /^Élő adás hangminősége/ });

  test('plays at 256 kbps from the top bar, named after the show on air', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await screen.findByRole('button', { name: /^Élő adás hallgatása: Roadmovie/ });

    await user.click(screen.getByRole('button', { name: 'Élő adás' }));

    expect(audio.element.src).toBe(LIVE_256);
    const bar = within(screen.getByRole('contentinfo', { name: 'Lejátszó' }));
    expect(bar.getByText('Roadmovie')).toBeVisible();
    expect(bar.getByText('Élő adás · 256 kbps')).toBeVisible();
    expect(bar.queryByRole('slider')).not.toBeInTheDocument();
  });

  test('offers the other streams, with 256 kbps chosen to begin with', async () => {
    jest.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
    mockApi(EPISODES);
    const { user } = renderApp();

    await user.click(qualityButton());

    const options = within(screen.getByRole('menu')).getAllByRole('menuitemradio');
    expect(options.map((option) => option.textContent)).toEqual([
      'MP3 · 256 kbps',
      'MP3 · 128 kbps',
      'MP3 · 32 kbps (mobil)',
      'Opus',
    ]);
    expect(options.map((option) => option.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ]);
  });

  test('remembers a chosen quality in localStorage and plays live with it', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(qualityButton());
    await user.click(screen.getByRole('menuitemradio', { name: 'MP3 · 128 kbps' }));

    expect(localStorage.getItem(QUALITY_KEY)).toBe('"mp3-128"');
    expect(qualityButton()).toHaveAccessibleName('Élő adás hangminősége: MP3 · 128 kbps');

    await user.click(screen.getByRole('button', { name: 'Élő adás' }));

    expect(audio.element.src).toBe(LIVE_128);
  });

  test('switches stream at once when the quality changes while live plays', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Élő adás' }));
    act(() => audio.startPlaying());

    await user.click(qualityButton());
    await user.click(screen.getByRole('menuitemradio', { name: 'MP3 · 128 kbps' }));

    expect(audio.element.src).toBe(LIVE_128);
    expect(await screen.findByText('Élő adás · 128 kbps')).toBeVisible();
  });

  test('starts with the quality saved on an earlier visit', async () => {
    localStorage.setItem(QUALITY_KEY, '"mp3-32"');
    window.dispatchEvent(new StorageEvent('storage', { key: QUALITY_KEY }));
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Élő adás' }));

    expect(audio.element.src).toBe('https://stream.tilos.hu/tilos_32.mp3');
  });
});
