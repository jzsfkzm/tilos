import RadioRoundedIcon from '@mui/icons-material/RadioRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import PlaylistPlayRoundedIcon from '@mui/icons-material/PlaylistPlayRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { EpisodeList } from './components/EpisodeList';
import { EmptyList } from './components/EmptyList';
import { usePlaylist } from './playlist/playlist';
import { useNow } from './lib/useNow';
import { FavoritesView } from './features/favorites/FavoritesView';
import { DAYS_STEP, daysToReach } from './features/favorites/useFavoriteEpisodes';
import { EpisodeFeed } from './features/feed/EpisodeFeed';
import { windowsToReach } from './features/feed/useEpisodeFeed';
import { ShowDialog } from './features/show/ShowDialog';
import { SearchDialog } from './features/search/SearchDialog';
import { SettingsDrawer } from './features/settings/SettingsDrawer';
import { useThemeColor } from './features/settings/useThemeColor';
import { useLanguage, useMessages } from './i18n/language';
import { findAnchor, readScrollAnchor, restoreAnchor, writeScrollAnchor } from './lib/scrollMemory';
import { LiveButton } from './player/LiveButton';
import { PlayerBar } from './player/PlayerBar';
import { navigateTo, useShowAlias, useView, VIEW_PATH, type View } from './view';

// The station's own mark, the one in tilos.hu's header. It is loaded from there rather
// than copied into this repo: it is theirs, and this way it follows any redesign.
const LOGO_URL = 'https://tilos.hu/tilos_radio_logo_round.svg';

/** The scroll position is saved once scrolling has been still for this long. */
const SAVE_SCROLL_AFTER_MS = 150;

export function App() {
  // Which tab is showing is the page's address: / or /favorites.
  const view = useView();
  const showAlias = useShowAlias();
  const playlist = usePlaylist();
  const now = useNow();
  /** A tab is a real link. A plain click on it switches in place rather than loading the page. */
  const follow = (target: View) => (event: MouseEvent) => {
    // With a modifier held the click is the browser's: the link opens in a new tab or window.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateTo(target);
  };

  // Where the list was scrolled to before a reload, if that was on this tab. It is put
  // back once the list has loaded far enough to contain it.
  const scrollArea = useRef<HTMLElement>(null);
  const [savedScroll] = useState(() => {
    const anchor = readScrollAnchor();
    return anchor?.view === view ? anchor : null;
  });
  const scrollToRestore = useRef(savedScroll);
  const restoreScroll = useCallback(() => {
    const anchor = scrollToRestore.current;
    scrollToRestore.current = null;
    if (anchor && scrollArea.current) restoreAnchor(scrollArea.current, anchor);
  }, []);

  useLayoutEffect(() => {
    if (view === 'playlist') restoreScroll();
  }, [view, restoreScroll]);

  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current !== view) {
      // Another tab has been opened, by a click or by Back and Forward. It starts at its
      // top, and that is now the position a reload returns to.
      shownView.current = view;
      scrollToRestore.current = null;
      writeScrollAnchor(null);
    }

    const area = scrollArea.current;
    if (!area) return;
    let pending: number | undefined;
    const save = () => {
      // Until the saved position has been put back, what is on screen is not where the
      // listener was, and must not replace it.
      if (!scrollToRestore.current) writeScrollAnchor(findAnchor(area, view));
    };
    const saveWhenStill = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(save, SAVE_SCROLL_AFTER_MS);
    };
    area.addEventListener('scroll', saveWhenStill, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.clearTimeout(pending);
      area.removeEventListener('scroll', saveWhenStill);
      window.removeEventListener('pagehide', save);
    };
  }, [view]);

  // How far back each list has loaded. Kept here rather than in the lists so that it
  // survives a visit to the other tab, and started far enough back to reach the saved
  // scroll position.
  const [feedWindows, setFeedWindows] = useState(() =>
    savedScroll?.view === 'feed' ? windowsToReach(savedScroll.plannedFrom, Date.now()) : 1,
  );
  const loadEarlier = useCallback(() => setFeedWindows((count) => count + 1), []);
  const [favoriteDays, setFavoriteDays] = useState(() =>
    savedScroll?.view === 'favorites'
      ? daysToReach(savedScroll.plannedFrom, Date.now())
      : DAYS_STEP,
  );
  const loadEarlierFavorites = useCallback(() => setFavoriteDays((days) => days + DAYS_STEP), []);

  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);

  const t = useMessages();
  const language = useLanguage();
  // So that browsers and screen readers treat the page as being in the chosen language.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useThemeColor();

  return (
    // The bars stay put and only the middle scrolls, so sticky headings inside it need no offset.
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Container maxWidth="md" disableGutters>
          {/* Tighter at the edges on a phone, where logo, title, live button and search
              only just fit side by side. */}
          <Toolbar sx={{ px: { xs: 1.5, sm: 3 } }}>
            {/* The logo is the button for the settings. The image itself is decorative:
                the heading beside it names the station and the button names what it does.
                The mark is white line art, so it sits on a dark disc in both schemes. */}
            <ButtonBase
              aria-label={t.settings}
              aria-haspopup="dialog"
              onClick={() => setSettingsOpen(true)}
              sx={{ borderRadius: '50%', mr: { xs: 1, sm: 1.5 } }}
            >
              <Avatar
                src={LOGO_URL}
                alt=""
                sx={{
                  width: { xs: 36, sm: 40 },
                  height: { xs: 36, sm: 40 },
                  bgcolor: '#202020',
                  color: 'common.white',
                  fontSize: '1rem',
                }}
                slotProps={{ img: { sx: { objectFit: 'contain', p: '15%' } } }}
              >
                {/* Shown only if the image cannot be loaded. */}T
              </Avatar>
            </ButtonBase>
            <Typography
              variant="h6"
              component="h1"
              noWrap
              sx={{ flexGrow: 1, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}
            >
              Tilos Rádió 90.3
            </Typography>
            <LiveButton />
            <IconButton
              edge="end"
              aria-label={t.search}
              onClick={() => setSearchOpen(true)}
              sx={{ ml: { xs: 0, sm: 1 } }}
            >
              <SearchRoundedIcon />
            </IconButton>
          </Toolbar>
          <Tabs
            value={view}
            variant="fullWidth"
            aria-label={t.views}
            sx={{ '& .MuiSvgIcon-root': { fontSize: 24 } }}
          >
            <Tab
              value="feed"
              icon={<RadioRoundedIcon />}
              aria-label={t.feedTab}
              title={t.feedTab}
              component="a"
              href={VIEW_PATH.feed}
              onClick={follow('feed')}
            />
            <Tab
              value="playlist"
              icon={<PlaylistPlayRoundedIcon />}
              aria-label={t.playlistTab}
              title={t.playlistTab}
              component="a"
              href={VIEW_PATH.playlist}
              onClick={follow('playlist')}
            />
            <Tab
              value="favorites"
              icon={<StarRoundedIcon />}
              aria-label={t.favoritesTab}
              title={t.favoritesTab}
              component="a"
              href={VIEW_PATH.favorites}
              onClick={follow('favorites')}
            />
          </Tabs>
        </Container>
      </AppBar>
      {/* Keyed by view so each tab opens scrolled to the top. */}
      <Box key={view} ref={scrollArea} component="main" sx={{ flex: 1, overflowY: 'auto' }}>
        <Container maxWidth="md" disableGutters>
          {view === 'feed' ? (
            <EpisodeFeed windows={feedWindows} onLoadMore={loadEarlier} onSettled={restoreScroll} />
          ) : view === 'favorites' ? (
            <FavoritesView
              days={favoriteDays}
              onLoadMore={loadEarlierFavorites}
              onSettled={restoreScroll}
            />
          ) : playlist.length ? (
            <EpisodeList episodes={playlist} now={now} ordered showType={false} />
          ) : (
            <EmptyList message={t.noPlaylist} hint={t.playlistHint} />
          )}
        </Container>
      </Box>
      {showAlias ? (
        <ShowDialog key={showAlias} alias={showAlias} />
      ) : (
        !isSearchOpen && <PlayerBar />
      )}
      <SearchDialog open={isSearchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsDrawer open={isSettingsOpen} onClose={() => setSettingsOpen(false)} />
    </Box>
  );
}
