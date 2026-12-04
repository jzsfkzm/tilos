import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useCallback, useState } from 'react';
import { FavoritesView } from './features/favorites/FavoritesView';
import { EpisodeFeed } from './features/feed/EpisodeFeed';
import { LiveButton } from './player/LiveButton';
import { PlayerBar } from './player/PlayerBar';
import { viewStore, type View } from './view';

// The station's own mark, the one in tilos.hu's header. It is loaded from there rather
// than copied into this repo: it is theirs, and this way it follows any redesign.
const LOGO_URL = 'https://tilos.hu/tilos_radio_logo_round.svg';

export function App() {
  // Read once and then held here, rather than subscribed to: the choice should survive a
  // reload, but switching tabs in one browser window should not switch them in another.
  const [view, setView] = useState<View>(viewStore.get);
  const selectView = (next: View) => {
    setView(next);
    viewStore.set(next);
  };
  // Kept here rather than in the feed so the weeks already loaded survive a visit to the other tab.
  const [feedWindows, setFeedWindows] = useState(1);
  const loadEarlier = useCallback(() => setFeedWindows((count) => count + 1), []);

  return (
    // The bars stay put and only the middle scrolls, so sticky headings inside it need no offset.
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Container maxWidth="md" disableGutters>
          <Toolbar>
            {/* Decorative: the heading beside it already names the station. The mark is
                white line art, so it sits on a dark disc in both colour schemes. */}
            <Avatar
              src={LOGO_URL}
              alt=""
              sx={{
                width: { xs: 36, sm: 40 },
                height: { xs: 36, sm: 40 },
                mr: { xs: 1, sm: 1.5 },
                bgcolor: '#202020',
                color: 'common.white',
                fontSize: '1rem',
              }}
              slotProps={{ img: { sx: { objectFit: 'contain', p: '15%' } } }}
            >
              {/* Shown only if the image cannot be loaded. */}T
            </Avatar>
            <Typography variant="h6" component="h1" noWrap sx={{ flexGrow: 1 }}>
              Tilos Rádió 90.3
            </Typography>
            <LiveButton />
          </Toolbar>
          <Tabs
            value={view}
            onChange={(_, next: View) => selectView(next)}
            variant="fullWidth"
            aria-label="Nézet"
          >
            <Tab value="feed" label="Adások" />
            <Tab value="favorites" label="Kedvencek" />
          </Tabs>
        </Container>
      </AppBar>
      {/* Keyed by view so each tab opens scrolled to the top. */}
      <Box key={view} component="main" sx={{ flex: 1, overflowY: 'auto' }}>
        <Container maxWidth="md" disableGutters>
          {view === 'feed' ? (
            <EpisodeFeed windows={feedWindows} onLoadMore={loadEarlier} />
          ) : (
            <FavoritesView />
          )}
        </Container>
      </Box>
      <PlayerBar />
    </Box>
  );
}
