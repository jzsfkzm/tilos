import { ApiError, getEpisodes, getShowEpisodes, getShows } from './client';

// Two rows in the shape tilos.hu returns (most fields the app ignores left out), oldest first.
const API_EPISODES = [
  {
    plannedFrom: 1796306400000,
    plannedTo: 1796311800000,
    realFrom: 1796306400000,
    realTo: 1796311800000,
    id: '6b10146e4a9ac818d987add2',
    show: {
      id: '5480cee86dab254449a7cbed',
      name: 'Mana Mana',
      alias: 'mana-mana',
      type: 'MUSIC',
      status: null,
    },
    text: {
      title: 'MANA MANA 1214 - Urban Vinyl',
      type: 'episode',
      format: 'html',
      content: '<p>DJ: URBAN VINYL</p>',
      formatted: '<p>DJ: URBAN VINYL</p>',
    },
    m3uUrl: 'https://archive.tilos.hu/mp3/tilos-20261203-150000-163000.m3u',
    extra: false,
    original: true,
    url: '/episode/mana-mana/2026/12/03',
    persistent: true,
    inThePast: true,
  },
  {
    plannedFrom: 1796392800000,
    plannedTo: 1796398200000,
    realFrom: 1796392800000,
    realTo: 1796400000000,
    id: '6b12c7606ab4ce7dfd468068',
    show: {
      id: '5480cee76dab254449a7cb62',
      name: 'roadmovie',
      alias: 'roadmovie',
      type: 'SPEECH',
      status: null,
    },
    m3uUrl: null,
    url: '/episode/roadmovie/2026/12/04',
    persistent: true,
    inThePast: false,
  },
];

function respondWith(body: unknown, status = 200) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
  globalThis.fetch = fetchMock;
  return fetchMock;
}

describe('getEpisodes', () => {
  test('asks the API for the window and returns the episodes newest first', async () => {
    const fetchMock = respondWith(API_EPISODES);

    const episodes = await getEpisodes(1796300000000, 1796400000000);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/episode?start=1796300000000&end=1796400000000',
      expect.anything(),
    );
    expect(episodes).toEqual([
      {
        key: '5480cee76dab254449a7cb62:1796392800000',
        show: {
          id: '5480cee76dab254449a7cb62',
          name: 'roadmovie',
          alias: 'roadmovie',
          type: 'SPEECH',
        },
        title: null,
        plannedFrom: 1796392800000,
        plannedTo: 1796398200000,
        audioUrl: null,
      },
      {
        key: '5480cee86dab254449a7cbed:1796306400000',
        show: {
          id: '5480cee86dab254449a7cbed',
          name: 'Mana Mana',
          alias: 'mana-mana',
          type: 'MUSIC',
        },
        title: 'MANA MANA 1214 - Urban Vinyl',
        plannedFrom: 1796306400000,
        plannedTo: 1796311800000,
        audioUrl: 'https://archive.tilos.hu/mp3/tilos-20261203-150000-163000.mp3',
      },
    ]);
  });

  test('leaves out rows that have no usable show', async () => {
    const [valid] = API_EPISODES;
    respondWith([
      valid,
      { ...valid, show: null },
      { ...valid, show: { ...valid.show, name: '', alias: '' } },
      { ...valid, plannedFrom: null },
    ]);

    expect(await getEpisodes(0, 1)).toHaveLength(1);
  });

  test('drops the placeholder title tilos.hu gives untitled episodes', async () => {
    const [valid] = API_EPISODES;
    respondWith([
      { ...valid, text: { title: '2026.12.04. - Tracklistával' } },
      { ...valid, plannedFrom: 1, text: { title: 'Tracklistával: a real title' } },
    ]);

    const titles = (await getEpisodes(0, 1)).map((episode) => episode.title);

    expect(titles).toEqual([null, 'Tracklistával: a real title']);
  });

  test('trims stray spaces around show names and titles', async () => {
    const [valid] = API_EPISODES;
    respondWith([
      { ...valid, show: { ...valid.show, name: 'Alkotás útja ' }, text: { title: ' Első rész ' } },
    ]);

    const [episode] = await getEpisodes(0, 1);

    expect(episode.show.name).toBe('Alkotás útja');
    expect(episode.title).toBe('Első rész');
  });

  test('rejects when the API answers 200 with an error object instead of a list', async () => {
    respondWith({ status: 500, error: 'Internal Server Error', message: 'Period is too big' });

    const request = getEpisodes(0, 1);

    await expect(request).rejects.toThrow(ApiError);
    await expect(request).rejects.toThrow('Period is too big');
  });

  test('rejects on an HTTP error', async () => {
    respondWith('Bad Gateway', 502);

    await expect(getEpisodes(0, 1)).rejects.toThrow('502');
  });
});

describe('getShowEpisodes', () => {
  test("asks for one show's episodes by alias", async () => {
    const fetchMock = respondWith([API_EPISODES[0]]);

    const episodes = await getShowEpisodes('mana-mana', 10, 20);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/show/mana-mana/episodes?start=10&end=20',
      expect.anything(),
    );
    expect(episodes.map((episode) => episode.show.name)).toEqual(['Mana Mana']);
  });
});

describe('getShows', () => {
  const API_SHOWS = [
    {
      id: '5480cee86dab254449a7cbed',
      name: 'Mana Mana',
      alias: 'mana-mana',
      definition: 'Eklektikus zenei mixek a Mana Mana kiadó dj-itől és barátaiktól.',
      type: 'MUSIC',
      status: 'ACTIVE',
    },
    {
      id: '5480cee76dab254449a7cb00',
      name: 'Kontúr ',
      alias: 'kontur',
      definition: '',
      type: 'SPEECH',
      status: 'LEGEND',
    },
  ];

  test('asks for the whole catalogue and returns the shows', async () => {
    const fetchMock = respondWith(API_SHOWS);

    const shows = await getShows();

    expect(fetchMock).toHaveBeenCalledWith('/api/show?status=all', expect.anything());
    expect(shows).toEqual([
      {
        id: '5480cee86dab254449a7cbed',
        name: 'Mana Mana',
        alias: 'mana-mana',
        type: 'MUSIC',
        status: 'ACTIVE',
        description: 'Eklektikus zenei mixek a Mana Mana kiadó dj-itől és barátaiktól.',
      },
      {
        id: '5480cee76dab254449a7cb00',
        name: 'Kontúr',
        alias: 'kontur',
        type: 'SPEECH',
        status: 'LEGEND',
        description: null,
      },
    ]);
  });

  test('leaves out entries with no name or alias', async () => {
    const [valid] = API_SHOWS;
    respondWith([valid, { ...valid, name: '', alias: '' }, { ...valid, name: '  ' }, null]);

    expect(await getShows()).toHaveLength(1);
  });

  test('reduces a description with markup to its text', async () => {
    const [valid] = API_SHOWS;
    respondWith([{ ...valid, definition: '<p>Zene  és <b>szöveg</b></p>' }]);

    const [show] = await getShows();

    expect(show.description).toBe('Zene és szöveg');
  });

  test('rejects when the API returns something other than a list', async () => {
    respondWith({ status: 500, error: 'Internal Server Error' });

    await expect(getShows()).rejects.toThrow(ApiError);
  });
});
