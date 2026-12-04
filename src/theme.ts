import { createTheme } from '@mui/material/styles';

/**
 * Light and dark, following the system until the listener picks one in the settings.
 * The scheme is switched by a class on the root element rather than by the media query,
 * which is what lets the choice go against the system's.
 */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: { primary: { main: '#c62828' } } },
    dark: { palette: { primary: { main: '#ef5350' } } },
  },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
});
