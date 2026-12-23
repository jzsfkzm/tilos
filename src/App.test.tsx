import { exportSettings } from './features/settings/portableSettings';
import { favoritesStore } from './favorites/favorites';
import { lastPlayedStore } from './player/lastPlayed';
import { positionsStore } from './player/positions';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { page } from './lib/page';
import { budapest, makeCatalogueShow, makeEpisode, makeShow, NOW } from './test/fixtures';
import { mockListLayout, ROW_HEIGHT } from './test/layout';
import { mockApi, requestedUrls, serverError } from './test/mockApi';
import { renderApp } from './test/renderApp';

const LIVE_256 = 'https://stream.tilos.hu/tilos';
const LIVE_128 = 'https://stream.tilos.hu/tilos_128.mp3';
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

test('shows the station name beside its logo', () => {
  mockApi([]);
  renderApp();

  const topBar = within(screen.getByRole('banner'));
  expect(topBar.getByRole('heading', { name: 'Tilos Rádió 90.3' })).toBeInTheDocument();
  // The logo has no text of its own, so it does not repeat the heading to screen readers.
  expect(topBar.getByRole('presentation')).toHaveAttribute(
    'src',
    'https://tilos.hu/tilos_radio_logo_round.svg',
  );
});

describe('the episode feed', () => {
  test('lists the broadcasts that have started, newest first, under a heading per day', async () => {
    mockApi(EPISODES);
    renderApp();

    expect(await screen.findByText('Ma · december 4., péntek')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Hozzáadás a lejátszási listához: Roadmovie' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kedvenc műsor: Roadmovie' })).toBeInTheDocument();
    expect(screen.getByText('Tegnap · december 3., csütörtök')).toBeInTheDocument();
    expect(rowNames()).toEqual([
      'Élő adás hallgatása: Roadmovie, 15:00–16:30',
      'Lejátszás: Mezítlábas Mesék, 13:00–15:00, a felvétel még nem érhető el',
      'Lejátszás: Optimal, 00:00–03:00',
      'Lejátszás: Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl',
    ]);
  });

  test('plays and pauses an archived episode with its button', async () => {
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

    expect(audio.element.src).toBe(LIVE_128);
  });

  test('a broadcast whose recording is not published yet cannot be played', async () => {
    mockApi(EPISODES);
    renderApp();

    const row = await screen.findByRole('button', { name: /^Lejátszás: Mezítlábas Mesék/ });

    expect(row).toBeDisabled();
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
    const healthyApi = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(serverError);
    const { user } = renderApp();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Nem sikerült betölteni az adásokat.');

    fetchMock.mockImplementation(healthyApi);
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

  test('shows the saved resume point on the slider before the recording loads', () => {
    mockApi(EPISODES);
    positionsStore.set({ [manaMana.key]: { seconds: 1800, savedAt: 1 } });
    lastPlayedStore.set({
      track: { kind: 'episode', episode: manaMana, url: manaMana.audioUrl! },
      playing: false,
    });

    const { audio } = renderApp();
    const slider = screen.getByRole('slider', { name: 'Pozíció' });
    expect(slider).toBeDisabled();
    expect(slider).toHaveValue('1800');
    expect(slider).toHaveAttribute('max', '5400');
    expect(within(playerBar()!).getByText('30:00')).toBeVisible();

    act(() => {
      audio.reportDuration(5000);
    });
    expect(slider).toHaveAttribute('max', '5000');
    expect(slider).toHaveValue('1800');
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
  const QUALITY_KEY = 'tilos.liveStream.v1';

  const qualityButton = () => screen.getByRole('button', { name: /^Élő adás hangminősége/ });

  test('plays at 128 kbps from the top bar, named after the show on air', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await screen.findByRole('button', { name: /^Élő adás hallgatása: Roadmovie/ });

    await user.click(screen.getByRole('button', { name: 'Élő' }));

    expect(audio.element.src).toBe(LIVE_128);
    const bar = within(screen.getByRole('contentinfo', { name: 'Lejátszó' }));
    expect(bar.getByText('Roadmovie')).toBeVisible();
    expect(bar.getByText('Élő adás · 128 kbps')).toBeVisible();
    expect(bar.queryByRole('slider')).not.toBeInTheDocument();
  });

  test('offers the other streams, with 128 kbps chosen to begin with', async () => {
    jest.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
    mockApi(EPISODES);
    const { user } = renderApp();

    await user.click(qualityButton());

    const options = within(screen.getByRole('menu')).getAllByRole('menuitemradio');
    expect(options.map((option) => option.textContent)).toEqual([
      'MP3 · 256 kbps',
      'MP3 · 128 kbps',
      'MP3 · 32 kbps',
      'Opus',
    ]);
    expect(options.map((option) => option.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
      'false',
    ]);
  });

  test('remembers a chosen quality in localStorage and plays live with it', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(qualityButton());
    await user.click(screen.getByRole('menuitemradio', { name: 'MP3 · 256 kbps' }));

    expect(localStorage.getItem(QUALITY_KEY)).toBe('"mp3-256"');
    expect(qualityButton()).toHaveAccessibleName('Élő adás hangminősége: MP3 · 256 kbps');

    await user.click(screen.getByRole('button', { name: 'Élő' }));

    expect(audio.element.src).toBe(LIVE_256);
  });

  test('switches stream at once when the quality changes while live plays', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Élő' }));
    act(() => audio.startPlaying());

    await user.click(qualityButton());
    await user.click(screen.getByRole('menuitemradio', { name: 'MP3 · 256 kbps' }));

    expect(audio.element.src).toBe(LIVE_256);
    expect(await screen.findByText('Élő adás · 256 kbps')).toBeVisible();
  });

  test('starts with the quality saved on an earlier visit', async () => {
    localStorage.setItem(QUALITY_KEY, '"mp3-32"');
    window.dispatchEvent(new StorageEvent('storage', { key: QUALITY_KEY }));
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Élő' }));

    expect(audio.element.src).toBe('https://stream.tilos.hu/tilos_32.mp3');
  });
});

describe('the favorites tab', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const longAgo = makeEpisode({
    show: manaManaShow,
    from: budapest(3, 15) - 100 * DAY_MS,
    to: budapest(3, 16, 30) - 100 * DAY_MS,
    title: 'MANA MANA 1200 - Suefo',
  });

  /** Opens the app with Mana Mana already starred, on the favorites tab. */
  async function openFavoritesWithManaMana(episodes = EPISODES) {
    const fetchMock = mockApi(episodes);
    const rendered = renderApp();
    await rendered.user.click(
      (await screen.findAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' }))[0],
    );
    await rendered.user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
    return { ...rendered, fetchMock };
  }

  test('explains how to add favorites while there are none', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();

    await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));

    expect(screen.getByText(/Még nincs kedvenc műsorod/)).toBeVisible();
  });

  test('lists only the starred shows’ episodes, newest first', async () => {
    await openFavoritesWithManaMana();

    await screen.findByRole('button', { name: /1213/ });
    expect(rowNames()).toEqual([
      'Lejátszás: Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl',
      'Lejátszás: Mana Mana, 15:00–16:30, MANA MANA 1213 - Pitebeat',
    ]);
  });

  test("asks the API for each starred show's last 90 days", async () => {
    const { fetchMock } = await openFavoritesWithManaMana();
    await screen.findByRole('button', { name: /1213/ });

    expect(requestedUrls(fetchMock)).toContain(
      `/api/show/mana-mana/episodes?start=${NOW - 90 * DAY_MS}&end=${NOW}`,
    );
  });

  test('plays an episode from the list', async () => {
    const { audio, user } = await openFavoritesWithManaMana();

    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ }));

    expect(audio.element.src).toBe(lastWeek.audioUrl);
  });

  test('reaches 90 days further back on request', async () => {
    const { user } = await openFavoritesWithManaMana([...EPISODES, longAgo]);
    await screen.findByRole('button', { name: /1213/ });
    expect(screen.queryByRole('button', { name: /1200/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Korábbiak betöltése' }));

    expect(
      await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1200/ }),
    ).toBeVisible();
  });

  test('keeps existing rows mounted while older favorites load', async () => {
    const { user, fetchMock } = await openFavoritesWithManaMana([...EPISODES, longAgo]);
    const row = await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ });
    const originalFetch = fetchMock.getMockImplementation()!;
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchMock.mockImplementation((path) => pending.then(() => originalFetch(path)));

    await user.click(screen.getByRole('button', { name: 'Korábbiak betöltése' }));
    expect(screen.getByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ })).toBe(row);

    await act(async () => {
      release();
      await pending;
    });
    expect(
      await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1200/ }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ })).toBe(row);
  });

  test('removing the last show brings back the explanation and clears storage', async () => {
    const { user } = await openFavoritesWithManaMana();

    await user.click(
      (await screen.findAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' }))[0],
    );

    expect(screen.getByText(/Még nincs kedvenc műsorod/)).toBeVisible();
    expect(localStorage.getItem('tilos.favorites.v1')).toBe('[]');
  });

  test('says so when the starred shows have not aired in the period', async () => {
    mockApi([]);
    localStorage.setItem(
      'tilos.favorites.v1',
      JSON.stringify([{ id: 'id-optimal', alias: 'optimal', name: 'Optimal' }]),
    );
    window.dispatchEvent(new StorageEvent('storage', { key: 'tilos.favorites.v1' }));
    const { user } = renderApp();

    await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));

    expect(
      await screen.findByText('A kedvenc műsoraidnak nem volt adása az elmúlt 90 napban.'),
    ).toBeVisible();
  });

  test('going back to the feed keeps the weeks already loaded', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await user.click(await screen.findByRole('button', { name: 'Korábbiak betöltése' }));
    await screen.findByRole('button', { name: /1213/ });

    await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
    await user.click(screen.getByRole('tab', { name: 'Adások' }));

    expect(screen.getByRole('button', { name: /1213/ })).toBeVisible();
  });
});

describe('keyboard shortcuts', () => {
  /** Starts Mana Mana and puts it 100 seconds into its 90 minutes. */
  async function playManaMana() {
    mockApi(EPISODES);
    const rendered = renderApp();
    await rendered.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => {
      rendered.audio.startPlaying();
      rendered.audio.reportDuration(5400);
      rendered.audio.advanceTo(100);
    });
    return rendered;
  }

  test('Space pauses, and Space again resumes', async () => {
    const { audio, user } = await playManaMana();

    await user.keyboard(' ');

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Lejátszás' })).toBeVisible();

    await user.keyboard(' ');

    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  test('Space controls playback whichever button has focus, without pressing that button', async () => {
    const { audio, user } = await playManaMana();
    const star = screen.getByRole('button', { name: 'Kedvenc műsor: Optimal' });
    act(() => star.focus());

    await user.keyboard(' ');

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(star).toHaveAttribute('aria-pressed', 'false');
  });

  test('Enter still presses the focused button', async () => {
    const { audio, user } = await playManaMana();
    const star = screen.getByRole('button', { name: 'Kedvenc műsor: Optimal' });
    act(() => star.focus());

    await user.keyboard('{Enter}');

    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('Space is left to the focused button while nothing is loaded', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    const star = await screen.findByRole('button', { name: 'Kedvenc műsor: Optimal' });
    act(() => star.focus());

    await user.keyboard(' ');

    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(audio.play).not.toHaveBeenCalled();
  });

  test('Right skips ahead 30 seconds and Left skips back 10', async () => {
    const { audio, user } = await playManaMana();

    await user.keyboard('{ArrowRight}');
    expect(audio.element.currentTime).toBe(130);

    await user.keyboard('{ArrowLeft}');
    expect(audio.element.currentTime).toBe(120);
  });

  test('the arrows skip the same way when the seek slider has focus', async () => {
    const { audio, user } = await playManaMana();
    act(() => screen.getByRole('slider', { name: 'Pozíció' }).focus());

    await user.keyboard('{ArrowRight}');
    expect(audio.element.currentTime).toBe(130);

    await user.keyboard('{ArrowLeft}');
    expect(audio.element.currentTime).toBe(120);
  });

  test('the arrows still move between the tabs when a tab has focus', async () => {
    const { audio, user } = await playManaMana();
    act(() => screen.getByRole('tab', { name: 'Adások' }).focus());

    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Lista' })).toHaveFocus();
    expect(audio.element.currentTime).toBe(100);
  });

  test('the arrows do nothing during the live stream, which cannot be seeked', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Élő' }));
    act(() => {
      audio.startPlaying();
      audio.advanceTo(100);
    });

    await user.keyboard('{ArrowRight}{ArrowLeft}');

    expect(audio.element.currentTime).toBe(100);
  });

  test('Space pauses the live stream too', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Élő' }));
    act(() => audio.startPlaying());

    await user.keyboard(' ');

    expect(audio.pause).toHaveBeenCalledTimes(1);
  });

  test('a key held with a modifier is left to the browser', async () => {
    const { audio, user } = await playManaMana();
    // Off the row that was clicked, which would itself react to Space.
    act(() => (document.activeElement as HTMLElement).blur());

    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}{Meta>}{ArrowRight}{/Meta}{Control>} {/Control}');

    expect(audio.element.currentTime).toBe(100);
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('the keys go to the quality menu while it is open', async () => {
    const { audio, user } = await playManaMana();
    await user.click(screen.getByRole('button', { name: /^Élő adás hangminősége/ }));
    expect(screen.getByRole('menuitemradio', { name: 'MP3 · 128 kbps' })).toHaveFocus();

    await user.keyboard('{ArrowRight} ');

    expect(audio.element.currentTime).toBe(100);
    expect(audio.pause).not.toHaveBeenCalled();
  });
});

describe('resuming episodes', () => {
  const MANA_MANA_ROW = 'Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl';

  test('marks an episode left part-way and carries on there when it is played again', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => {
      audio.startPlaying();
      audio.advanceTo(754);
    });

    await user.click(screen.getByRole('button', { name: /^Lejátszás: Optimal/ }));

    const row = screen.getByRole('button', {
      name: `Lejátszás: ${MANA_MANA_ROW}, folytatás: 12:34`,
    });
    expect(within(row.closest('li')!).getByText('12:34')).toBeVisible();

    await user.click(row);

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(754);
    const bar = within(screen.getByRole('contentinfo', { name: 'Lejátszó' }));
    expect(bar.getByText('12:34')).toBeVisible();
  });

  test('does not mark the episode that is loaded, whose position is in the player bar', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));

    act(() => {
      audio.startPlaying();
      audio.advanceTo(754);
    });

    expect(screen.getByRole('button', { name: `Szünet: ${MANA_MANA_ROW}` })).toBeVisible();
  });

  test('marks and resumes episodes left on an earlier visit', async () => {
    localStorage.setItem(
      'tilos.positions.v1',
      JSON.stringify({ [manaMana.key]: { seconds: 3723, savedAt: NOW - 1000 } }),
    );
    window.dispatchEvent(new StorageEvent('storage', { key: 'tilos.positions.v1' }));
    mockApi(EPISODES);
    const { audio, user } = renderApp();

    await user.click(
      await screen.findByRole('button', {
        name: `Lejátszás: ${MANA_MANA_ROW}, folytatás: 1:02:03`,
      }),
    );

    expect(audio.element.currentTime).toBe(3723);
  });
});

describe('loading the page again', () => {
  /** A page load that plays Mana Mana to 12:34 and is then closed while still playing. */
  async function playManaManaThenClose() {
    const page = renderApp();
    await page.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => {
      page.audio.startPlaying();
      page.audio.advanceTo(754);
    });
    page.closePage();
  }

  const playerBar = () => within(screen.getByRole('contentinfo', { name: 'Lejátszó' }));

  test('a reload carries on with the same broadcast where it was', async () => {
    mockApi(EPISODES);
    await playManaManaThenClose();

    const { audio } = renderApp({ reloaded: true });

    expect(playerBar().getByText('Mana Mana')).toBeVisible();
    expect(playerBar().getByText('12:34')).toBeVisible();
    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(754);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test('a fresh visit shows the last broadcast paused, and one press continues it', async () => {
    mockApi(EPISODES);
    await playManaManaThenClose();

    const { audio, user } = renderApp();

    expect(playerBar().getByText('Mana Mana')).toBeVisible();
    expect(playerBar().getByText('12:34')).toBeVisible();
    expect(audio.play).not.toHaveBeenCalled();

    await user.click(playerBar().getByRole('button', { name: 'Lejátszás' }));

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(754);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test('the restored broadcast is the highlighted row in the list', async () => {
    mockApi(EPISODES);
    await playManaManaThenClose();

    renderApp();

    // The loaded row carries no "folytatás" mark: its position is in the player bar.
    expect(
      await screen.findByRole('link', {
        name: 'Műsor adásai: Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl',
      }),
    ).toHaveClass('Mui-selected');
  });

  test('a reload carries on with the live stream', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(screen.getByRole('button', { name: 'Élő' }));
    act(() => page.audio.startPlaying());
    page.closePage();

    const { audio } = renderApp({ reloaded: true });

    expect(audio.element.src).toBe(LIVE_128);
    expect(playerBar().getByText('Élő adás · 128 kbps')).toBeVisible();
  });
});

describe('the tabs', () => {
  const tab = (name: string) => screen.getByRole('tab', { name });
  const isSelected = (name: string) => tab(name).getAttribute('aria-selected') === 'true';

  test('are links to / and /favorites', () => {
    mockApi(EPISODES);
    renderApp();

    expect(tab('Adások')).toHaveAttribute('href', '/');
    expect(tab('Kedvencek')).toHaveAttribute('href', '/favorites');
  });

  test('Adások is what / shows', () => {
    mockApi(EPISODES);
    renderApp();

    expect(isSelected('Adások')).toBe(true);
  });

  test('Kedvencek is what /favorites shows, opened directly', () => {
    window.history.replaceState(null, '', '/favorites');
    mockApi(EPISODES);

    renderApp();

    expect(isSelected('Kedvencek')).toBe(true);
    expect(screen.getByText(/Még nincs kedvenc műsorod/)).toBeVisible();
  });

  test('clicking a tab goes to its address without loading the page again', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();

    await user.click(tab('Kedvencek'));

    expect(window.location.pathname).toBe('/favorites');
    expect(isSelected('Kedvencek')).toBe(true);

    await user.click(tab('Adások'));

    expect(window.location.pathname).toBe('/');
    expect(isSelected('Adások')).toBe(true);
  });

  test('a reload stays on the tab, which is no longer kept in storage', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(tab('Kedvencek'));
    page.closePage();

    renderApp({ reloaded: true });

    expect(isSelected('Kedvencek')).toBe(true);
    expect(localStorage.getItem('tilos.view.v1')).toBeNull();
  });

  test('Back returns to the tab before', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await user.click(tab('Kedvencek'));

    act(() => window.history.back());

    await waitFor(() => expect(isSelected('Adások')).toBe(true));
    expect(window.location.pathname).toBe('/');
  });

  test('a click with Cmd or Ctrl held is left to the browser, to open a new tab', () => {
    mockApi(EPISODES);
    renderApp();

    // Not prevented, so the browser follows the link its own way; this page stays put.
    const untouched = fireEvent.click(tab('Kedvencek'), { metaKey: true });

    expect(untouched).toBe(true);
    expect(window.location.pathname).toBe('/');
  });

  test('clicking the tab already showing does not load the page again', () => {
    mockApi(EPISODES);
    renderApp();

    const untouched = fireEvent.click(tab('Adások'));

    expect(untouched).toBe(false);
    expect(window.location.pathname).toBe('/');
  });

  test('an address that is neither shows Adások', () => {
    window.history.replaceState(null, '', '/somewhere/else');
    mockApi(EPISODES);

    renderApp();

    expect(isSelected('Adások')).toBe(true);
  });
});

describe('a reload the browser will not let start playing', () => {
  const HINT = 'Kattints bárhová a folytatáshoz';

  /** Plays Mana Mana to 12:34, then reloads into a browser that refuses to start sound. */
  async function reloadBlocked() {
    mockApi(EPISODES);
    const before = renderApp();
    await before.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => {
      before.audio.startPlaying();
      before.audio.advanceTo(754);
    });
    before.closePage();

    const page = renderApp({ reloaded: true, autoplayBlocked: true });
    await screen.findByText(HINT);
    return page;
  }

  test('shows the broadcast at its position and says how to continue', async () => {
    await reloadBlocked();

    const bar = within(screen.getByRole('contentinfo', { name: 'Lejátszó' }));
    expect(bar.getByText('Mana Mana')).toBeVisible();
    expect(bar.getByText('12:34')).toBeVisible();
    expect(bar.getByRole('status')).toHaveTextContent(HINT);
    expect(bar.getByRole('button', { name: 'Lejátszás' })).toBeVisible();
  });

  test('carries on from the first click anywhere on the page', async () => {
    const { audio, user } = await reloadBlocked();

    await user.click(screen.getByRole('heading', { name: 'Tilos Rádió 90.3' }));

    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.element.currentTime).toBe(754);
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  test('carries on when the play button is pressed, without pausing straight after', async () => {
    const { audio, user } = await reloadBlocked();

    await user.click(screen.getByRole('button', { name: 'Lejátszás' }));

    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('carries on when Space is pressed', async () => {
    const { audio, user } = await reloadBlocked();

    await user.keyboard(' ');

    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('a click on another broadcast plays that one instead', async () => {
    const { audio, user } = await reloadBlocked();

    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Optimal/ }));

    expect(audio.element.src).toBe(optimal.audioUrl);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });
});

describe('the reload key', () => {
  async function playManaMana() {
    mockApi(EPISODES);
    const rendered = renderApp();
    await rendered.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => rendered.audio.startPlaying());
    return rendered;
  }

  /** Stands in for the reload, and tells whether the key was kept from the browser. */
  function watchReload() {
    const reload = jest.spyOn(page, 'reload').mockImplementation(() => {});
    const preventDefault = jest.spyOn(KeyboardEvent.prototype, 'preventDefault');
    return { reload, keptFromBrowser: () => preventDefault.mock.calls.length > 0 };
  }

  const onAMac = () => jest.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');

  test('while something plays, Ctrl+R reloads from the page itself', async () => {
    const { user } = await playManaMana();
    const { reload, keptFromBrowser } = watchReload();

    await user.keyboard('{Control>}r{/Control}');

    expect(reload).toHaveBeenCalledTimes(1);
    expect(keptFromBrowser()).toBe(true);
  });

  test('so does F5', async () => {
    const { user } = await playManaMana();
    const { reload } = watchReload();

    await user.keyboard('{F5}');

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('on a Mac it is Cmd+R, and Ctrl+R means nothing', async () => {
    onAMac();
    const { user } = await playManaMana();
    const { reload } = watchReload();

    await user.keyboard('{Control>}r{/Control}');
    expect(reload).not.toHaveBeenCalled();

    await user.keyboard('{Meta>}r{/Meta}');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('is left to the browser while playback is paused', async () => {
    const { user } = await playManaMana();
    await user.keyboard(' ');
    const { reload, keptFromBrowser } = watchReload();

    await user.keyboard('{Control>}r{/Control}');

    expect(reload).not.toHaveBeenCalled();
    expect(keptFromBrowser()).toBe(false);
  });

  test('is left to the browser while nothing is loaded', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    const { reload } = watchReload();

    await user.keyboard('{Control>}r{/Control}{F5}');

    expect(reload).not.toHaveBeenCalled();
  });

  test('the cache-clearing reload with Shift is left to the browser', async () => {
    const { user } = await playManaMana();
    const { reload } = watchReload();

    await user.keyboard('{Control>}{Shift>}r{/Shift}{/Control}');

    expect(reload).not.toHaveBeenCalled();
  });

  test('a plain "r" is just a letter', async () => {
    const { user } = await playManaMana();
    const { reload } = watchReload();

    await user.keyboard('r');

    expect(reload).not.toHaveBeenCalled();
  });
});

describe('the scroll position', () => {
  const area = () => screen.getByRole('main');
  const savedPosition = () => sessionStorage.getItem('tilos.scroll.v1');

  /** Scrolls the list and waits for the position to be saved, as it is once scrolling stops. */
  async function scrollTo(top: number) {
    const before = savedPosition();
    area().scrollTop = top;
    fireEvent.scroll(area());
    await waitFor(() => expect(savedPosition()).not.toBe(before));
  }

  beforeEach(mockListLayout);

  test('is where it was after a reload', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    await scrollTo(100);
    page.closePage();

    renderApp({ reloaded: true });
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });

    expect(area().scrollTop).toBe(100);
  });

  test('shows the same broadcasts in the same place when new ones have aired since', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    await scrollTo(100);
    page.closePage();

    const sinceThen = makeEpisode({ show: 'Brand New', from: NOW - 60_000, to: NOW + 60_000 });
    mockApi([...EPISODES, sinceThen]);
    renderApp({ reloaded: true });
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });

    expect(area().scrollTop).toBe(100 + ROW_HEIGHT);
  });

  test('loads the earlier weeks again to get back to a position further down', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(await screen.findByRole('button', { name: 'Korábbiak betöltése' }));
    await screen.findByRole('button', { name: /1213/ });
    // Down to last week's episode, the fifth row.
    await scrollTo(4 * ROW_HEIGHT + 10);
    page.closePage();

    const fetchMock = mockApi(EPISODES);
    renderApp({ reloaded: true });

    expect(await screen.findByRole('button', { name: /1213/ })).toBeVisible();
    expect(requestedUrls(fetchMock)).toHaveLength(2);
    expect(area().scrollTop).toBe(4 * ROW_HEIGHT + 10);
  });

  test('does not depend on what is playing', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    await scrollTo(30);
    page.closePage();

    renderApp({ reloaded: true });
    await screen.findByRole('button', { name: /Mana Mana.*1214/ });

    expect(area().scrollTop).toBe(30);
  });

  test('is forgotten once the list is scrolled back to its top', async () => {
    mockApi(EPISODES);
    renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    await scrollTo(100);

    await scrollTo(0);

    expect(savedPosition()).toBeNull();
  });

  test('starts at the top in a tab opened afresh', async () => {
    mockApi(EPISODES);
    renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });

    expect(area().scrollTop).toBe(0);
  });

  test('is the top of the other tab after switching to it', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    await scrollTo(100);
    await page.user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
    expect(savedPosition()).toBeNull();
    page.closePage();

    renderApp({ reloaded: true });

    expect(screen.getByRole('tab', { name: 'Kedvencek' })).toHaveAttribute('aria-selected', 'true');
    expect(area().scrollTop).toBe(0);
  });

  test('is restored in the favorites list as well', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(
      (await screen.findAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' }))[0],
    );
    await page.user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
    await screen.findByRole('button', { name: /1213/ });
    await scrollTo(ROW_HEIGHT + 8);
    page.closePage();

    renderApp({ reloaded: true });
    await screen.findByRole('button', { name: /1213/ });

    expect(area().scrollTop).toBe(ROW_HEIGHT + 8);
  });
});

describe('the browser tab title', () => {
  test('is the station name while nothing is loaded', () => {
    mockApi(EPISODES);
    renderApp();

    expect(document.title).toBe('Tilos Rádió 90.3');
  });

  test('names the broadcast and when it aired, with a play mark while it plays', async () => {
    mockApi(EPISODES);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => audio.startPlaying());

    expect(document.title).toBe('▶ Mana Mana · dec. 3. 15:00 – Tilos Rádió 90.3');

    await user.keyboard(' ');

    expect(document.title).toBe('Mana Mana · dec. 3. 15:00 – Tilos Rádió 90.3');
  });

  test('follows a change of broadcast', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));

    await user.click(screen.getByRole('button', { name: /^Lejátszás: Optimal/ }));

    expect(document.title).toBe('▶ Optimal · dec. 4. 00:00 – Tilos Rádió 90.3');
  });

  test('names the show on air while the live stream plays', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await screen.findByRole('button', { name: /^Élő adás hallgatása: Roadmovie/ });

    await user.click(screen.getByRole('button', { name: 'Élő' }));

    expect(document.title).toBe('▶ Élő: Roadmovie – Tilos Rádió 90.3');
  });

  test('says just that it is live until the schedule has loaded', async () => {
    mockApi([]);
    const { user } = renderApp();

    await user.click(screen.getByRole('button', { name: 'Élő' }));

    expect(document.title).toBe('▶ Élő adás – Tilos Rádió 90.3');
  });

  test('names the broadcast put back after the page is loaded again', async () => {
    mockApi(EPISODES);
    const page = renderApp();
    await page.user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => page.audio.startPlaying());
    page.closePage();

    renderApp();

    expect(document.title).toBe('Mana Mana · dec. 3. 15:00 – Tilos Rádió 90.3');
  });
});

describe('searching for a show', () => {
  const CATALOGUE = [
    makeCatalogueShow('Mana Mana', { description: 'Eklektikus zenei mixek.' }),
    makeCatalogueShow('Banditarádió', { type: 'SPEECH' }),
    makeCatalogueShow('Radio Africa'),
    makeCatalogueShow('Rádió Kabaré', { status: 'OLD', type: 'SPEECH' }),
    makeCatalogueShow('Optimal'),
  ];

  /** Opens the search modal on a page that has the episodes and the catalogue above. */
  async function openSearch() {
    mockApi(EPISODES, CATALOGUE);
    const rendered = renderApp();
    await rendered.user.click(screen.getByRole('button', { name: 'Keresés' }));
    const modal = within(await screen.findByRole('dialog', { name: 'Műsorok keresése' }));
    return { ...rendered, modal, field: modal.getByPlaceholderText('Műsor vagy alkotó keresése') };
  }

  const hitNames = () =>
    within(screen.getByRole('list', { name: 'Találatok' }))
      .getAllByRole('listitem')
      .map((hit) =>
        hit
          .querySelector('.MuiListItemText-primary')
          ?.textContent?.replace(/(zene|beszéd|szöveg)$/, ''),
      );

  test('the magnifier in the top bar opens a modal with a focused search field', async () => {
    const { field } = await openSearch();

    expect(field).toHaveFocus();
    expect(field).toHaveValue('');
    expect(await screen.findByText('Írj be legalább két karaktert!')).toBeVisible();
  });

  test('the X closes the modal', async () => {
    const { modal, user } = await openSearch();

    await user.click(modal.getByRole('button', { name: 'Bezárás' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  test('typing lists the shows whose name matches, whatever the case or accents', async () => {
    const { field, user } = await openSearch();

    await user.type(field, 'radio');

    await screen.findByRole('list', { name: 'Találatok' });
    expect(hitNames()).toEqual(['Radio Africa', 'Rádió Kabaré', 'Banditarádió']);
  });

  test('waits for two characters before showing search results', async () => {
    const { field, user } = await openSearch();
    await user.type(field, 'r');
    expect(screen.getByText('Írj be legalább két karaktert!')).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Találatok' })).not.toBeInTheDocument();
    await user.type(field, 'a');
    expect(await screen.findByRole('list', { name: 'Találatok' })).toBeVisible();
  });

  test('narrows the hits as more is typed, and says when there are none', async () => {
    const { field, user } = await openSearch();

    await user.type(field, 'mana');
    await screen.findByRole('list', { name: 'Találatok' });
    expect(hitNames()).toEqual(['Mana Mana']);

    await user.type(field, 'x');
    expect(screen.getByText('Nincs találat.')).toBeVisible();
  });

  test('the latest broadcast offers playback and playlist controls without navigating', async () => {
    const { field, modal, user, audio } = await openSearch();
    await user.type(field, 'mana');
    const play = await modal.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    expect(play).toHaveAccessibleName(/Tegnap/i);
    await user.click(
      modal.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
    );
    expect(
      modal.getByRole('button', { name: 'Eltávolítás a lejátszási listáról: Mana Mana' }),
    ).toBeVisible();
    await user.click(play);
    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(screen.getByRole('contentinfo', { name: 'Lejátszó' })).toBeVisible();
    expect(screen.getByRole('dialog', { name: 'Műsorok keresése' })).toBeVisible();
    act(() => audio.startPlaying());
    await user.click(modal.getByRole('button', { name: /^Szünet: Mana Mana/ }));
    expect(audio.pause).toHaveBeenCalled();
  });

  test('a result row opens its show archive', async () => {
    const { field, modal, user } = await openSearch();
    await user.type(field, 'mana');
    const link = await modal.findByRole('link', { name: /^Műsor adásai: Mana Mana/ });
    expect(link).toHaveAttribute('href', '/show/mana-mana');
    await user.click(link);
    expect(window.location.pathname).toBe('/show/mana-mana');
    expect(await screen.findByRole('dialog', { name: /Mana Mana/ })).toBeVisible();
  });

  test('a hit can be starred and unstarred', async () => {
    const { field, modal, user } = await openSearch();
    await user.type(field, 'africa');
    const star = await modal.findByRole('button', { name: 'Kedvenc műsor: Radio Africa' });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    await user.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('tilos.favorites.v1') ?? '[]')).toEqual([
      { id: 'id-radio-africa', alias: 'radio-africa', name: 'Radio Africa' },
    ]);

    await user.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('tilos.favorites.v1')).toBe('[]');
  });

  test('a hit already among the favorites shows its star lit', async () => {
    mockApi(EPISODES, CATALOGUE);
    const { user } = renderApp();
    await user.click(await screen.findByRole('button', { name: 'Kedvenc műsor: Optimal' }));

    await user.click(screen.getByRole('button', { name: 'Keresés' }));
    await user.type(await screen.findByPlaceholderText('Műsor vagy alkotó keresése'), 'opti');

    const modal = within(screen.getByRole('dialog'));
    expect(await modal.findByRole('button', { name: 'Kedvenc műsor: Optimal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('a show starred in the search turns up on the favorites tab', async () => {
    const { field, modal, user } = await openSearch();
    await user.type(field, 'mana');
    await user.click(await modal.findByRole('button', { name: 'Kedvenc műsor: Mana Mana' }));
    await user.click(modal.getByRole('button', { name: 'Bezárás' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));

    expect(
      await screen.findByRole('button', { name: /^Lejátszás: Mana Mana.*1214/ }),
    ).toBeVisible();
  });

  test('starts from an empty phrase each time it is opened', async () => {
    const { field, modal, user } = await openSearch();
    await user.type(field, 'mana');
    await user.click(modal.getByRole('button', { name: 'Bezárás' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Keresés' }));

    expect(await screen.findByPlaceholderText('Műsor vagy alkotó keresése')).toHaveValue('');
  });

  test('a space typed in the phrase is a space, not play or pause', async () => {
    mockApi(EPISODES, CATALOGUE);
    const { audio, user } = renderApp();
    await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => audio.startPlaying());
    await user.click(screen.getByRole('button', { name: 'Keresés' }));

    await user.type(
      await screen.findByPlaceholderText('Műsor vagy alkotó keresése'),
      'radio africa',
    );

    expect(screen.getByPlaceholderText('Műsor vagy alkotó keresése')).toHaveValue('radio africa');
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('says so when the catalogue cannot be loaded, and loads on retry', async () => {
    const fetchMock = mockApi(EPISODES, CATALOGUE);
    const { user } = renderApp();
    await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
    fetchMock.mockImplementationOnce(serverError);

    await user.click(screen.getByRole('button', { name: 'Keresés' }));
    const modal = within(await screen.findByRole('dialog'));
    const alert = await modal.findByRole('alert');
    expect(alert).toHaveTextContent('Nem sikerült betölteni a műsorokat.');

    await user.click(within(alert).getByRole('button', { name: 'Újra' }));
    await user.type(modal.getByPlaceholderText('Műsor vagy alkotó keresése'), 'mana');

    expect(await modal.findByRole('button', { name: 'Kedvenc műsor: Mana Mana' })).toBeVisible();
  });
});

describe('the settings drawer', () => {
  /** Opens the settings from the logo. `name` is what the drawer is called in the current language. */
  async function openSettings(name = 'Beállítások') {
    mockApi(EPISODES, [makeCatalogueShow('Mana Mana')]);
    const rendered = renderApp();
    await screen.findByRole('button', { name: /Mana Mana.*1214/ });
    await rendered.user.click(screen.getByRole('button', { name }));
    return { ...rendered, drawer: within(await screen.findByRole('dialog', { name })) };
  }

  const labels = (group: HTMLElement) =>
    within(group)
      .getAllByRole('button')
      .map((button) => button.textContent);
  const pressed = (group: HTMLElement) =>
    within(group)
      .getAllByRole('button', { pressed: true })
      .map((button) => button.textContent);

  test('opens from the logo, with toggle buttons for the language and the mode', async () => {
    const { drawer } = await openSettings();

    const language = drawer.getByRole('group', { name: 'Nyelv' });
    expect(labels(language)).toEqual(['magyar', 'English']);
    expect(pressed(language)).toEqual(['magyar']);

    const mode = drawer.getByRole('group', { name: 'Megjelenés' });
    expect(labels(mode)).toEqual(['Nappali', 'Éjszakai', 'Automata']);
    expect(pressed(mode)).toEqual(['Automata']);
  });

  test('pressing the option already chosen leaves it chosen', async () => {
    const { drawer, user } = await openSettings();

    await user.click(drawer.getByRole('button', { name: 'magyar' }));
    await user.click(drawer.getByRole('button', { name: 'Automata' }));

    expect(pressed(drawer.getByRole('group', { name: 'Nyelv' }))).toEqual(['magyar']);
    expect(pressed(drawer.getByRole('group', { name: 'Megjelenés' }))).toEqual(['Automata']);
  });

  test('Space presses a focused option even while something is playing', async () => {
    const { audio, drawer, user } = await openSettings();
    await user.click(drawer.getByRole('button', { name: 'Bezárás' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /^Lejátszás: Mana Mana/ }));
    act(() => audio.startPlaying());
    await user.click(screen.getByRole('button', { name: 'Beállítások' }));
    const night = await screen.findByRole('button', { name: 'Éjszakai' });
    act(() => night.focus());

    await user.keyboard(' ');

    expect(night).toHaveAttribute('aria-pressed', 'true');
    expect(audio.pause).not.toHaveBeenCalled();
  });

  test('its X closes it', async () => {
    const { drawer, user } = await openSettings();

    await user.click(drawer.getByRole('button', { name: 'Bezárás' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  describe('choosing English', () => {
    async function switchToEnglish() {
      const context = await openSettings();
      await context.user.click(context.drawer.getByRole('button', { name: 'English' }));
      return context;
    }

    test('rewords the drawer itself, keeping each language named in its own', async () => {
      await switchToEnglish();

      const drawer = within(screen.getByRole('dialog', { name: 'Settings' }));
      const language = drawer.getByRole('group', { name: 'Language' });
      expect(labels(language)).toEqual(['magyar', 'English']);
      expect(pressed(language)).toEqual(['English']);
      expect(labels(drawer.getByRole('group', { name: 'Mode' }))).toEqual([
        'Day',
        'Night',
        'Automatic',
      ]);
    });

    test('rewords the rest of the interface at once', async () => {
      const { user } = await switchToEnglish();
      await user.click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      expect(screen.getByRole('tab', { name: 'Broadcasts' })).toBeVisible();
      expect(screen.getByRole('tab', { name: 'Favorites' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Live' })).toBeVisible();
      expect(screen.getByText('Today · Friday 4 December')).toBeVisible();
      expect(screen.queryAllByRole('button', { name: /^Lejátszás: / })).toHaveLength(0);
      expect(
        screen.getByRole('button', {
          name: 'Play: Mana Mana, 15:00–16:30, MANA MANA 1214 - Urban Vinyl',
        }),
      ).toBeVisible();
      expect(
        screen.getByRole('button', { name: 'Listen live: Roadmovie, 15:00–16:30' }),
      ).toBeVisible();
      expect(screen.getAllByRole('button', { name: 'Favorite show: Mana Mana' })).not.toHaveLength(
        0,
      );
      expect(screen.getByRole('button', { name: 'Load earlier' })).toBeVisible();
    });

    test('marks the page as English and remembers the choice', async () => {
      const page = await switchToEnglish();

      expect(document.documentElement.lang).toBe('en');
      expect(localStorage.getItem('tilos.language.v1')).toBe('"en"');
      page.closePage();

      renderApp({ reloaded: true });

      expect(screen.getByRole('tab', { name: 'Broadcasts' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Settings' })).toBeVisible();
    });

    test('rewords the player and the tab title', async () => {
      const { audio, user } = await switchToEnglish();
      await user.click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      await user.click(screen.getByRole('button', { name: /^Play: Mana Mana/ }));
      act(() => audio.startPlaying());

      const bar = within(screen.getByRole('contentinfo', { name: 'Player' }));
      expect(bar.getByText('3 Dec, 15:00 · MANA MANA 1214 - Urban Vinyl')).toBeVisible();
      expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
      expect(bar.getByRole('button', { name: 'Back 10 seconds' })).toBeVisible();
      expect(bar.getByRole('button', { name: 'Forward 30 seconds' })).toBeVisible();
      expect(document.title).toBe('▶ Mana Mana · 3 Dec, 15:00 – Tilos Rádió 90.3');
    });

    test('gives the search its English placeholder', async () => {
      const { user } = await switchToEnglish();
      await user.click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      await user.click(screen.getByRole('button', { name: 'Search' }));

      const modal = within(await screen.findByRole('dialog', { name: 'Search shows' }));
      expect(modal.getByPlaceholderText('Search shows or creators')).toHaveFocus();
      expect(await modal.findByText('Enter at least two characters.')).toBeVisible();
    });

    test('and magyar switches it back', async () => {
      const { user } = await switchToEnglish();

      await user.click(screen.getByRole('button', { name: 'magyar' }));

      expect(screen.getByRole('dialog', { name: 'Beállítások' })).toBeVisible();
      expect(document.documentElement.lang).toBe('hu');
      expect(localStorage.getItem('tilos.language.v1')).toBe('"hu"');
    });
  });

  describe('choosing the mode', () => {
    const scheme = () =>
      ['light', 'dark'].filter((name) => document.documentElement.classList.contains(name));

    test('Night makes the page dark and Day makes it light', async () => {
      const { drawer, user } = await openSettings();

      await user.click(drawer.getByRole('button', { name: 'Éjszakai' }));
      expect(scheme()).toEqual(['dark']);
      expect(localStorage.getItem('mui-mode')).toBe('dark');

      await user.click(drawer.getByRole('button', { name: 'Nappali' }));
      expect(scheme()).toEqual(['light']);
      expect(localStorage.getItem('mui-mode')).toBe('light');
    });

    test('Automatic goes back to following the system', async () => {
      const { drawer, user } = await openSettings();
      await user.click(drawer.getByRole('button', { name: 'Éjszakai' }));

      await user.click(drawer.getByRole('button', { name: 'Automata' }));

      expect(localStorage.getItem('mui-mode')).toBe('system');
      expect(drawer.getByRole('button', { name: 'Automata' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('is still chosen when the page is loaded again', async () => {
      const page = await openSettings();
      await page.user.click(page.drawer.getByRole('button', { name: 'Éjszakai' }));
      page.closePage();

      const { user } = renderApp({ reloaded: true });
      await user.click(screen.getByRole('button', { name: 'Beállítások' }));

      expect(await screen.findByRole('button', { name: 'Éjszakai' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(scheme()).toEqual(['dark']);
    });

    test("colours the browser's own chrome to match", async () => {
      const themeColor = document.createElement('meta');
      themeColor.name = 'theme-color';
      themeColor.content = '#f5f5f5';
      document.head.append(themeColor);
      const { drawer, user } = await openSettings();

      await user.click(drawer.getByRole('button', { name: 'Éjszakai' }));

      expect(themeColor).toHaveAttribute('content', '#1e1e1e');
      themeColor.remove();
    });
  });
});

test("leaves the browser's own offer to install the app alone", () => {
  mockApi(EPISODES);
  renderApp();
  // What Chrome sends once the page qualifies. Cancelling it would suppress Chrome's own
  // prompt, and the app has none of its own to put in its place.
  const offer = new Event('beforeinstallprompt', { cancelable: true });

  window.dispatchEvent(offer);

  expect(offer.defaultPrevented).toBe(false);
});

test('queues broadcasts in order and advances when one finishes', async () => {
  mockApi(EPISODES);
  const { audio, user } = renderApp();
  await user.click(
    await screen.findByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Optimal' }),
  );
  await user.click(screen.getByRole('tab', { name: 'Lista' }));
  expect(rowNames().map((name) => name?.split(',')[0])).toEqual([
    'Lejátszás: Mana Mana',
    'Lejátszás: Optimal',
  ]);
  screen.getByRole('button', { name: /Átrendezés: Optimal/ }).focus();
  await user.keyboard('{ArrowUp}');
  expect(rowNames().map((name) => name?.split(',')[0])).toEqual([
    'Lejátszás: Optimal',
    'Lejátszás: Mana Mana',
  ]);
  await user.click(screen.getByRole('button', { name: /^Lejátszás: Optimal/ }));
  act(() => {
    audio.startPlaying();
    audio.finish();
  });
  expect(audio.element.src).toBe(manaMana.audioUrl);
  expect(rowNames().some((name) => name?.includes('Optimal'))).toBe(false);
  act(() => {
    audio.startPlaying();
    audio.finish();
  });
  expect(screen.getByText('A lejátszási lista üres.')).toBeInTheDocument();
});

test('continues with the first queued broadcast after finishing the last row', async () => {
  mockApi(EPISODES);
  const { audio, user } = renderApp();
  await user.click(
    await screen.findByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Optimal' }),
  );
  await user.click(screen.getByRole('tab', { name: 'Lista' }));
  await user.click(screen.getByRole('button', { name: /^Lejátszás: Optimal/ }));

  act(() => {
    audio.startPlaying();
    audio.finish();
  });

  expect(audio.element.src).toBe(manaMana.audioUrl);
  expect(audio.play).toHaveBeenCalledTimes(2);
  expect(rowNames().map((name) => name?.split(',')[0])).toEqual(['Szünet: Mana Mana']);
});

test('moves playlist rows aside during a drag', async () => {
  mockApi(EPISODES);
  const { user } = renderApp();
  await user.click(
    await screen.findByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Optimal' }),
  );
  await user.click(screen.getByRole('tab', { name: 'Lista' }));
  const handle = screen.getByRole('button', { name: /Átrendezés: Mana Mana/ });
  const target = screen.getByRole('button', { name: /^Lejátszás: Optimal/ }).closest('li')!;
  target.getBoundingClientRect = () => ({ top: 100, height: 40 }) as DOMRect;
  const original = document.elementFromPoint?.bind(document);
  document.elementFromPoint = () => target;
  const pointer = (type: string, y: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientY: y, button: 0 });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    return event;
  };
  try {
    fireEvent(handle, pointer('pointerdown', 0));
    fireEvent(window, pointer('pointermove', 125));
    expect(rowNames().map((name) => name?.split(',')[0])).toEqual([
      'Lejátszás: Optimal',
      'Lejátszás: Mana Mana',
    ]);
    fireEvent(window, pointer('pointerup', 125));
  } finally {
    document.elementFromPoint = original;
  }
});

test('imports portable settings from the drawer and rejects invalid text without changing them', async () => {
  mockApi([]);
  favoritesStore.set([{ id: '1', alias: 'show', name: 'Kedvenc műsor' }]);
  const saved = exportSettings('dark');
  favoritesStore.set([]);
  const { user } = renderApp();
  await user.click(screen.getByRole('button', { name: 'Beállítások' }));
  const field = screen.getByRole('textbox', { name: 'Hordozható beállítások' });
  fireEvent.change(field, { target: { value: 'bad input' } });
  await user.click(screen.getByRole('button', { name: 'Betöltés' }));
  expect(screen.getByText('Érvénytelen beállítások.')).toBeInTheDocument();
  expect(favoritesStore.get()).toEqual([]);
  fireEvent.change(field, { target: { value: saved } });
  await user.click(screen.getByRole('button', { name: 'Betöltés' }));
  expect(favoritesStore.get()[0].name).toBe('Kedvenc műsor');
  expect(screen.getByRole('button', { name: /Éjszakai/ })).toHaveAttribute('aria-pressed', 'true');
});

test('shows the build version at the bottom of the settings drawer', async () => {
  mockApi([]);
  const { user } = renderApp();
  await user.click(screen.getByRole('button', { name: 'Beállítások' }));
  expect(
    within(screen.getByRole('dialog', { name: 'Beállítások' })).getByText('development'),
  ).toBeVisible();
});

describe('show archive', () => {
  test('opens a show from a row, lists its whole archive and plays independently', async () => {
    const fetchMock = mockApi(EPISODES);
    const { audio, user } = renderApp();
    const link = await screen.findByRole('link', { name: /^Műsor adásai: Mana Mana/ });
    await user.click(link);
    expect(window.location.pathname).toBe('/show/mana-mana');
    expect(audio.play).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
    const archive = within(dialog);
    expect(
      await archive.findByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ }),
    ).toBeVisible();
    const stars = archive.getAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' });
    expect(stars).toHaveLength(1);
    expect(stars[0]).toHaveAttribute('aria-pressed', 'false');
    expect(
      stars[0].compareDocumentPosition(archive.getByRole('heading', { name: 'Mana Mana' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await user.click(stars[0]);
    expect(stars[0]).toHaveAttribute('aria-pressed', 'true');
    expect(favoritesStore.get().some((show) => show.alias === 'mana-mana')).toBe(true);
    expect(
      archive.getAllByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
    ).toHaveLength(2);
    const olderRow = archive.getByRole('link', { name: /Műsor adásai: Mana Mana.*1213/ });
    expect(olderRow).toHaveTextContent('múlt héten');
    expect(olderRow).toHaveTextContent('MANA MANA 1213 - Pitebeat');
    expect(olderRow).not.toHaveTextContent('15:00–16:30');
    expect(olderRow).not.toHaveTextContent('Mana Mana');
    expect(archive.queryByText(/Tegnap ·/)).not.toBeInTheDocument();
    expect(requestedUrls(fetchMock)).toContain(`/api/show/mana-mana/episodes?start=0&end=${NOW}`);
    await user.click(archive.getByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ }));
    expect(audio.element.src).toBe(lastWeek.audioUrl);
    act(() => audio.startPlaying());
    await user.click(archive.getByRole('button', { name: /^Szünet: Mana Mana.*1213/ }));
    expect(audio.pause).toHaveBeenCalledTimes(1);
    await user.click(archive.getByRole('button', { name: 'Bezárás' }));
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(screen.queryByRole('dialog', { name: 'Mana Mana' })).not.toBeInTheDocument();
  });

  test('loads and closes a directly opened show URL', async () => {
    window.history.replaceState(null, '', '/show/mana-mana');
    mockApi(EPISODES);
    const { user } = renderApp();
    const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
    expect(
      await within(dialog).findByRole('button', { name: /^Lejátszás: Mana Mana.*1213/ }),
    ).toBeVisible();
    expect(within(dialog).queryByText('zene')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Bezárás' }));
    expect(window.location.pathname).toBe('/');
  });

  test('keeps the previous tab under the modal and returns to it', async () => {
    mockApi(EPISODES);
    const { user } = renderApp();
    await user.click(
      (await screen.findAllByRole('button', { name: 'Kedvenc műsor: Mana Mana' }))[0],
    );
    await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
    await user.click(await screen.findByRole('link', { name: /^Műsor adásai: Mana Mana.*1214/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
    await user.click(within(dialog).getByRole('button', { name: 'Bezárás' }));
    await waitFor(() => expect(window.location.pathname).toBe('/favorites'));
    expect(screen.getByRole('tab', { name: 'Kedvencek' })).toHaveAttribute('aria-selected', 'true');
  });
});

test('keeps sticky day headings above the broadcast controls', async () => {
  mockApi(EPISODES);
  renderApp();
  const heading = await screen.findByText('Ma · december 4., péntek');
  const play = await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
  expect(Number(window.getComputedStyle(heading).zIndex)).toBeGreaterThan(
    Number(window.getComputedStyle(play).zIndex),
  );
});

test('allows browsing every episode of a long show archive', async () => {
  const episodes = Array.from({ length: 51 }, (_, index) =>
    makeEpisode({
      show: manaManaShow,
      from: NOW - (index + 1) * 3_600_000,
      to: NOW - (index + 1) * 3_600_000 + 1_800_000,
    }),
  );
  window.history.replaceState(null, '', '/show/mana-mana');
  mockApi(episodes);
  const { user } = renderApp();
  const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
  expect(
    await within(dialog).findAllByRole('button', { name: /^Lejátszás: Mana Mana/ }),
  ).toHaveLength(50);
  await user.click(within(dialog).getByRole('button', { name: 'Korábbiak betöltése' }));
  expect(within(dialog).getAllByRole('button', { name: /^Lejátszás: Mana Mana/ })).toHaveLength(51);
});

test('shows a lowercase relative date in the show archive', async () => {
  const today = makeEpisode({
    show: 'Optimal',
    from: NOW - 3_600_000,
    to: NOW - 1_800_000,
  });
  window.history.replaceState(null, '', '/show/optimal');
  mockApi([today]);
  renderApp();
  const dialog = await screen.findByRole('dialog', { name: 'Optimal' });
  const row = await within(dialog).findByRole('link', { name: /^Műsor adásai: Optimal/ });
  expect(within(row).getByText('ma')).toBeVisible();
  expect(row).not.toHaveTextContent('Optimal');
});

test('can favorite a show with no broadcasts from its archive header', async () => {
  window.history.replaceState(null, '', '/show/mana-mana');
  mockApi([], [makeCatalogueShow('Mana Mana')]);
  const { user } = renderApp();
  const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
  expect(within(dialog).getByText('Ehhez a műsorhoz nem található adás.')).toBeVisible();
  const star = within(dialog).getByRole('button', { name: 'Kedvenc műsor: Mana Mana' });
  await user.click(star);
  expect(star).toHaveAttribute('aria-pressed', 'true');
});

test('shows a padded loading header until the show name is available', async () => {
  window.history.replaceState(null, '', '/show/mana-mana');
  const fetchMock = mockApi(EPISODES);
  const originalFetch = fetchMock.getMockImplementation()!;
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  fetchMock.mockImplementation((path) =>
    path.startsWith('/api/show/mana-mana/episodes') ? pending : originalFetch(path),
  );
  renderApp();
  const dialog = screen.getByRole('dialog', { name: 'Betöltés…' });
  const heading = within(dialog).getByRole('heading', { name: 'Betöltés…' });
  const loadingPadding = window.getComputedStyle(heading.parentElement!).paddingLeft;
  expect(loadingPadding).toBeTruthy();
  expect(loadingPadding).not.toBe('0px');
  expect(within(dialog).queryByRole('button', { name: 'Kedvenc műsor: Mana Mana' })).toBeNull();
  await act(async () => {
    finish(await originalFetch(`/api/show/mana-mana/episodes?start=0&end=${NOW}`));
  });
  const loaded = await screen.findByRole('dialog', { name: 'Mana Mana' });
  const star = within(loaded).getByRole('button', { name: 'Kedvenc műsor: Mana Mana' });
  const close = within(loaded).getByRole('button', { name: 'Bezárás' });
  expect(star).toBeVisible();
  expect(star).toHaveClass('MuiIconButton-sizeMedium');
  expect(close).toHaveClass('MuiIconButton-sizeMedium');
  const loadedPadding = window.getComputedStyle(
    within(loaded).getByRole('heading').parentElement!,
  ).paddingLeft;
  expect(loadedPadding).toBeTruthy();
  expect(loadedPadding).not.toBe('0px');
  expect(loadedPadding).not.toBe(loadingPadding);
});

test('keeps the active player above the show modal at the bottom of the screen', async () => {
  mockApi(EPISODES);
  const { audio, user } = renderApp();
  await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
  act(() => {
    audio.startPlaying();
    audio.advanceTo(120);
  });
  await user.click(screen.getByRole('link', { name: /^Műsor adásai: Mana Mana/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Mana Mana' });
  const player = within(dialog).getByRole('contentinfo', { name: 'Lejátszó' });
  expect(window.getComputedStyle(player).position).toBe('fixed');
  expect(window.getComputedStyle(player).bottom).toBe('0px');
  expect(within(player).getByText('2:00')).toBeVisible();
  await within(dialog).findByRole('link', { name: /^Műsor adásai: Mana Mana.*1214/ });
  await user.click(within(player).getByRole('button', { name: 'Szünet' }));
  expect(audio.pause).toHaveBeenCalledTimes(1);
  await user.click(within(player).getByRole('button', { name: 'Lejátszás' }));
  expect(audio.play).toHaveBeenCalledTimes(2);
  await user.click(within(dialog).getByRole('button', { name: 'Bezárás' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(screen.getByRole('contentinfo', { name: 'Lejátszó' })).toBeVisible();
  expect(audio.element.currentTime).toBe(120);
});

test('shows type badges on the feed but not in favorites or the playlist', async () => {
  mockApi(EPISODES);
  const { user } = renderApp();
  await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ });
  expect(screen.getAllByText('zene').length).toBeGreaterThan(0);
  expect(screen.getAllByText('szöveg').length).toBeGreaterThan(0);
  await user.click(screen.getByRole('button', { name: 'Kedvenc műsor: Mana Mana' }));
  await user.click(screen.getByRole('button', { name: 'Kedvenc műsor: Mezítlábas Mesék' }));
  await user.click(
    screen.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Mana Mana' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Hozzáadás a lejátszási listához: Mezítlábas Mesék' }),
  );
  await user.click(screen.getByRole('tab', { name: 'Kedvencek' }));
  await screen.findAllByRole('button', { name: /^Lejátszás: Mana Mana/ });
  expect(screen.queryByText('zene')).not.toBeInTheDocument();
  expect(screen.queryByText('szöveg')).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Lista' }));
  expect(screen.queryByText('zene')).not.toBeInTheDocument();
  expect(screen.queryByText('szöveg')).not.toBeInTheDocument();
});

test('archive speed controls change playback and preserve live speed', async () => {
  mockApi(EPISODES);
  const { audio, user } = renderApp();
  await user.click(await screen.findByRole('button', { name: /^Lejátszás: Mana Mana/ }));
  await user.click(screen.getByRole('button', { name: 'Beállítások' }));
  const drawer = within(screen.getByRole('dialog', { name: 'Beállítások' }));
  const minus = drawer.getByRole('button', { name: 'Lejátszási sebesség csökkentése' });
  const plus = drawer.getByRole('button', { name: 'Lejátszási sebesség növelése' });
  await user.click(plus);
  expect(audio.element.playbackRate).toBe(1.1);
  expect(localStorage.getItem('tilos.playbackSpeed.v1')).toBe('1.1');
  await user.click(drawer.getByRole('button', { name: /Lejátszási sebesség: 1.1×/ }));
  expect(audio.element.playbackRate).toBe(1.5);
  await user.click(drawer.getByRole('button', { name: /Lejátszási sebesség: 1.5×/ }));
  expect(plus).toBeDisabled();
  await user.click(drawer.getByRole('button', { name: /Lejátszási sebesség: 2×/ }));
  expect(minus).toBeDisabled();
  await user.click(plus);
  expect(audio.element.playbackRate).toBe(0.6);
  await user.click(drawer.getByRole('button', { name: 'Bezárás' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: 'Élő' }));
  expect(audio.element.playbackRate).toBe(1);
});
