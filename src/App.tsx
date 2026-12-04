import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useCallback, useState } from 'react';
import { EpisodeFeed } from './features/feed/EpisodeFeed';
import { LiveButton } from './player/LiveButton';
import { PlayerBar } from './player/PlayerBar';

export function App() {
  const [feedWindows, setFeedWindows] = useState(1);
  const loadEarlier = useCallback(() => setFeedWindows((count) => count + 1), []);

  return (
    // The bars stay put and only the middle scrolls, so sticky headings inside it need no offset.
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
            Tilos Rádió
          </Typography>
          <LiveButton />
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, overflowY: 'auto' }}>
        <Container maxWidth="md" disableGutters>
          <EpisodeFeed windows={feedWindows} onLoadMore={loadEarlier} />
        </Container>
      </Box>
      <PlayerBar />
    </Box>
  );
}
