export type Language = 'hu' | 'en';

export const LANGUAGES: readonly Language[] = ['hu', 'en'];

/** What each language calls itself. Shown as is in the language picker, whatever the language. */
export const LANGUAGE_NAMES: Record<Language, string> = { hu: 'magyar', en: 'English' };

/**
 * Every piece of text the interface shows or reads out. The station's own words (show
 * names, episode titles, descriptions) come from tilos.hu and are not translated.
 */
export interface Messages {
  // Top bar
  settings: string;
  search: string;
  views: string;
  feedTab: string;
  favoritesTab: string;
  playlistTab: string;
  playlistHeading: string;
  noPlaylist: string;
  playlistHint: string;
  favoritesHint: string;
  browseBroadcasts: string;
  reorderPlaylist: (name: string) => string;
  addPlaylist: (name: string) => string;
  removePlaylist: (name: string) => string;

  // Live stream
  live: string;
  /** The small badge on what is on air. */
  liveBadge: string;
  liveStream: string;
  liveQuality: string;

  // Player
  player: string;
  play: string;
  pause: string;
  /** The name of the Space key, for a tooltip. */
  spaceKey: string;
  skipBack: (seconds: number) => string;
  skipForward: (seconds: number) => string;
  position: string;
  episodeUnavailable: string;
  liveUnavailable: string;
  clickToContinue: string;

  // Episode rows
  listenLive: string;
  recordingNotYet: string;
  finished: string;
  resumeAt: (clock: string) => string;
  music: string;
  speech: string;
  favoriteShow: (name: string) => string;
  showBroadcasts: (name: string) => string;
  noShowEpisodes: string;

  // Lists
  loading: string;
  retry: string;
  loadEarlier: string;
  episodesLoadFailed: string;
  today: string;
  yesterday: string;
  relativeToday: string;
  relativeYesterday: string;
  thisWeek: string;
  lastWeek: string;
  twoWeeksAgo: string;

  // Favorites
  noFavorites: string;
  noRecentEpisodes: (days: number) => string;

  // Search
  searchShows: string;
  searchPlaceholder: string;
  searchField: string;
  close: string;
  showsLoadFailed: string;
  creatorsLoadFailed: string;
  typeShowName: string;
  noHits: string;
  hits: string;
  oldShow: string;
  legendaryShow: string;
  plannedShow: string;

  // Settings
  language: string;
  mode: string;
  modeLight: string;
  modeDark: string;
  modeSystem: string;
  playbackSpeed: string;
  autoAddFavorites: string;
  autoAddFavoritesInfo: string;
  autoAddFavoritesInfoLabel: string;
  decreaseSpeed: string;
  increaseSpeed: string;
  cycleSpeed: (speed: number) => string;
  portableSettings: string;
  portableHint: string;
  copySettings: string;
  settingsCopied: string;
  importSettings: string;
  settingsImported: string;
  invalidSettings: string;
  statusHistory: string;
  statusWebsite: string;
  statusApi: string;
  statusArchive: string;
  statusStream: string;
  statusDescription: string;
  statusRowsOrder: string;
  statusShortWebsite: string;
  statusShortArchive: string;
  statusShortStream: string;
  statusUnavailable: string;
  statusMinute: (time: string, status: string) => string;
  statusSuccess: string;
  statusFailure: string;
  statusNoData: string;
  statusAvailability: (value: string) => string;
  statusSummary: (target: string, success: number, failed: number, missing: number) => string;
  statusMonth: string;
  statusMonthDescription: string;
  statusWeek: (week: number) => string;
  statusMonthSummary: (target: string, success: number, total: number, missing: number) => string;
  statusHourCounts: (time: string, success: number, total: number) => string;
}

const hu: Messages = {
  settings: 'Beállítások',
  statusHistory: 'A Tilos rendelkezésre állása',
  statusWebsite: 'Weboldal',
  statusApi: 'API',
  statusArchive: 'Archívum',
  statusStream: 'Stream',
  statusDescription:
    'Az elmúlt 6 óra percenként. Zöld = elérhető, piros = hiba, szürke = nincs adat.',
  statusRowsOrder: 'A sorok felülről: stream, archívum, weboldal, API.',
  statusShortWebsite: 'Web',
  statusShortArchive: 'Archív',
  statusShortStream: 'Stream',
  statusUnavailable: 'Az elérhetőségi adatok nem érhetők el.',
  statusMinute: (time, status) => `${time}: ${status}`,
  statusSuccess: 'elérhető',
  statusFailure: 'hiba',
  statusNoData: 'nincs adat',
  statusAvailability: (value) => `rendelkezésre állás: ${value}`,
  statusSummary: (target, success, failed, missing) =>
    `${target}: ${success} sikeres, ${failed} sikertelen, ${missing} hiányzó perc`,
  statusMonth: 'Elmúlt 30 nap',
  statusWeek: (week) => `${week}. hét`,
  statusMonthDescription:
    'Óránként a sikeres ellenőrzések aránya zöld, a sikerteleneké piros. Szürke: nincs adat.',
  statusMonthSummary: (target, success, total, missing) =>
    `${target}: ${success}/${total} sikeres ellenőrzés, ${missing} óra adat nélkül`,
  statusHourCounts: (time, success, total) => `${time}: ${success}/${total} sikeres ellenőrzés`,
  search: 'Keresés',
  views: 'Nézet',
  feedTab: 'Adások',
  favoritesTab: 'Kedvencek',
  playlistTab: 'Lista',
  playlistHeading: 'Lejátszási lista',
  noPlaylist: 'A lejátszási lista üres.',
  playlistHint: 'Az adások melletti lista gombbal adhatsz hozzá felvételeket.',
  favoritesHint: 'Az adások melletti csillaggal jelölheted meg kedvenc műsoraidat.',
  browseBroadcasts: 'Adások böngészése',
  reorderPlaylist: (name) => `Átrendezés: ${name}. Használd a fel és le nyilakat.`,
  addPlaylist: (name) => `Hozzáadás a lejátszási listához: ${name}`,
  removePlaylist: (name) => `Eltávolítás a lejátszási listáról: ${name}`,

  live: 'Élő',
  liveBadge: 'ÉLŐ',
  liveStream: 'Élő adás',
  liveQuality: 'Élő adás hangminősége',

  player: 'Lejátszó',
  play: 'Lejátszás',
  pause: 'Szünet',
  spaceKey: 'szóköz',
  skipBack: (seconds) => `Vissza ${seconds} másodpercet`,
  skipForward: (seconds) => `Előre ${seconds} másodpercet`,
  position: 'Pozíció',
  episodeUnavailable: 'Ez az adás nem érhető el az archívumban.',
  liveUnavailable: 'Az élő adás most nem érhető el.',
  clickToContinue: 'Kattints bárhová a folytatáshoz',

  listenLive: 'Élő adás hallgatása',
  recordingNotYet: 'a felvétel még nem érhető el',
  finished: 'meghallgatva',
  resumeAt: (clock) => `folytatás: ${clock}`,
  music: 'zene',
  speech: 'szöveg',
  favoriteShow: (name) => `Kedvenc műsor: ${name}`,
  showBroadcasts: (name) => `Műsor adásai: ${name}`,
  noShowEpisodes: 'Ehhez a műsorhoz nem található adás.',

  loading: 'Betöltés',
  retry: 'Újra',
  loadEarlier: 'Korábbiak betöltése',
  episodesLoadFailed: 'Nem sikerült betölteni az adásokat.',
  today: 'Ma',
  yesterday: 'Tegnap',
  relativeToday: 'ma',
  relativeYesterday: 'tegnap',
  thisWeek: 'e héten',
  lastWeek: 'múlt héten',
  twoWeeksAgo: '2 hete',

  noFavorites: 'Még nincs kedvenc műsorod.',
  noRecentEpisodes: (days) => `A kedvenc műsoraidnak nem volt adása az elmúlt ${days} napban.`,

  searchShows: 'Műsorok keresése',
  searchPlaceholder: 'Műsor vagy alkotó keresése',
  searchField: 'Keresés műsorokra és alkotókra',
  close: 'Bezárás',
  showsLoadFailed: 'Nem sikerült betölteni a műsorokat.',
  creatorsLoadFailed: 'Az alkotók keresése nem érhető el.',
  typeShowName: 'Írj be legalább két karaktert!',
  noHits: 'Nincs találat.',
  hits: 'Találatok',
  oldShow: 'régi műsor',
  legendaryShow: 'legendás műsor',
  plannedShow: 'tervezett műsor',

  language: 'Nyelv',
  mode: 'Megjelenés',
  modeLight: 'Nappali',
  modeDark: 'Éjszakai',
  modeSystem: 'Automata',
  playbackSpeed: 'Archív adások sebessége',
  autoAddFavorites: 'Kedvencek automatikus hozzáadása',
  autoAddFavoritesInfo:
    'A kedvenc műsorok új adásai automatikusan a lejátszási listára kerülnek, amint elérhetők.',
  autoAddFavoritesInfoLabel: 'A kedvencek automatikus hozzáadásáról',
  decreaseSpeed: 'Lejátszási sebesség csökkentése',
  increaseSpeed: 'Lejátszási sebesség növelése',
  cycleSpeed: (speed) => `Lejátszási sebesség: ${speed}×, következő beállítás`,
  portableSettings: 'Hordozható beállítások',
  portableHint: 'Másold ki, vagy illeszd be egy másik böngészőből.',
  copySettings: 'Másolás',
  settingsCopied: 'Másolva',
  importSettings: 'Betöltés',
  settingsImported: 'Beállítások betöltve.',
  invalidSettings: 'Érvénytelen beállítások.',
};

const en: Messages = {
  settings: 'Settings',
  statusHistory: 'Tilos availability',
  statusWebsite: 'Website',
  statusApi: 'API',
  statusArchive: 'Archive',
  statusStream: 'Stream',
  statusDescription: 'Last 6 hours by minute. Green = available, red = failure, gray = no data.',
  statusRowsOrder: 'Rows from top: stream, archive, website, API.',
  statusShortWebsite: 'Web',
  statusShortArchive: 'Archive',
  statusShortStream: 'Stream',
  statusUnavailable: 'Availability history is unavailable.',
  statusMinute: (time, status) => `${time}: ${status}`,
  statusSuccess: 'available',
  statusFailure: 'failure',
  statusNoData: 'no data',
  statusAvailability: (value) => `availability: ${value}`,
  statusSummary: (target, success, failed, missing) =>
    `${target}: ${success} successful, ${failed} failed, ${missing} missing minutes`,
  statusMonth: 'Last 30 days',
  statusWeek: (week) => `Week ${week}`,
  statusMonthDescription:
    'Each hour shows successful checks in green and failed checks in red. Gray means no data.',
  statusMonthSummary: (target, success, total, missing) =>
    `${target}: ${success}/${total} successful checks, ${missing} hours without data`,
  statusHourCounts: (time, success, total) => `${time}: ${success}/${total} successful checks`,
  search: 'Search',
  views: 'View',
  feedTab: 'Broadcasts',
  favoritesTab: 'Favorites',
  playlistTab: 'Playlist',
  playlistHeading: 'Playlist',
  noPlaylist: 'Your playlist is empty.',
  playlistHint: 'Use the list button next to a broadcast to add it.',
  favoritesHint: 'Use the star next to a broadcast to favorite its show.',
  browseBroadcasts: 'Browse broadcasts',
  reorderPlaylist: (name) => `Reorder: ${name}. Use the up and down arrows.`,
  addPlaylist: (name) => `Add to playlist: ${name}`,
  removePlaylist: (name) => `Remove from playlist: ${name}`,

  live: 'Live',
  liveBadge: 'LIVE',
  liveStream: 'Live stream',
  liveQuality: 'Live stream quality',

  player: 'Player',
  play: 'Play',
  pause: 'Pause',
  spaceKey: 'Space',
  skipBack: (seconds) => `Back ${seconds} seconds`,
  skipForward: (seconds) => `Forward ${seconds} seconds`,
  position: 'Position',
  episodeUnavailable: 'This broadcast is not available in the archive.',
  liveUnavailable: 'The live stream is not available right now.',
  clickToContinue: 'Click anywhere to continue',

  listenLive: 'Listen live',
  recordingNotYet: 'the recording is not available yet',
  finished: 'finished',
  resumeAt: (clock) => `resume at ${clock}`,
  music: 'music',
  speech: 'talk',
  favoriteShow: (name) => `Favorite show: ${name}`,
  showBroadcasts: (name) => `Show broadcasts: ${name}`,
  noShowEpisodes: 'No broadcasts found for this show.',

  loading: 'Loading',
  retry: 'Retry',
  loadEarlier: 'Load earlier',
  episodesLoadFailed: 'The broadcasts could not be loaded.',
  today: 'Today',
  yesterday: 'Yesterday',
  relativeToday: 'today',
  relativeYesterday: 'yesterday',
  thisWeek: 'this week',
  lastWeek: 'last week',
  twoWeeksAgo: '2 weeks ago',

  noFavorites: 'You have no favorite shows yet.',
  noRecentEpisodes: (days) => `Your favorite shows have not aired in the last ${days} days.`,

  searchShows: 'Search shows',
  searchPlaceholder: 'Search shows or creators',
  searchField: 'Search shows and creators',
  close: 'Close',
  showsLoadFailed: 'The shows could not be loaded.',
  creatorsLoadFailed: 'Creator search is unavailable.',
  typeShowName: 'Enter at least two characters.',
  noHits: 'No results.',
  hits: 'Results',
  oldShow: 'old show',
  legendaryShow: 'legendary show',
  plannedShow: 'planned show',

  language: 'Language',
  mode: 'Mode',
  modeLight: 'Day',
  modeDark: 'Night',
  modeSystem: 'Automatic',
  playbackSpeed: 'Archive playback speed',
  autoAddFavorites: 'Auto-add favorites',
  autoAddFavoritesInfo:
    'New broadcasts from favorite shows are added to the playlist when their recordings are available.',
  autoAddFavoritesInfoLabel: 'About auto-adding favorites',
  decreaseSpeed: 'Decrease playback speed',
  increaseSpeed: 'Increase playback speed',
  cycleSpeed: (speed) => `Playback speed: ${speed}×, next preset`,
  portableSettings: 'Portable settings',
  portableHint: 'Copy this text, or paste it from another browser.',
  copySettings: 'Copy',
  settingsCopied: 'Copied',
  importSettings: 'Import',
  settingsImported: 'Settings imported.',
  invalidSettings: 'Invalid settings.',
};

export const MESSAGES: Record<Language, Messages> = { hu, en };
