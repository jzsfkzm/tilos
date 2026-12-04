import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';

export function App() {
  return (
    // The bars stay put and only the middle scrolls, so sticky headings inside it need no offset.
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
            Tilos Rádió
          </Typography>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, overflowY: 'auto' }} />
    </Box>
  );
}
