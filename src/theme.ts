import { createTheme } from '@mui/material/styles';

/** Follows the system's light or dark setting; CSS variables avoid a flash on load. */
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: { primary: { main: '#c62828' } } },
    dark: { palette: { primary: { main: '#ef5350' } } },
  },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
});
