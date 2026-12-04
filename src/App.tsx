import AppBar from '@mui/material/AppBar';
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

type View = 'feed' | 'favorites';

export function App() {
  const [view, setView] = useState<View>('feed');
  // Kept here rather than in the feed so the weeks already loaded survive a visit to the other tab.
  const [feedWindows, setFeedWindows] = useState(1);
  const loadEarlier = useCallback(() => setFeedWindows((count) => count + 1), []);

  return (
    // The bars stay put and only the middle scrolls, so sticky headings inside it need no offset.
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Container maxWidth="md" disableGutters>
          <Toolbar>
            <Typography variant="h6" component="h1" noWrap sx={{ flexGrow: 1 }}>
              Tilos Rádió
            </Typography>
            <LiveButton />
          </Toolbar>
          <Tabs
            value={view}
            onChange={(_, next: View) => setView(next)}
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
