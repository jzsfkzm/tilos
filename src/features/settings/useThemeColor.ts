import { useColorScheme } from '@mui/material/styles';
import { useEffect } from 'react';

/** The top bar's colour in each scheme (see index.html, which starts with the same two). */
const BAR_COLOR = { light: '#f5f5f5', dark: '#1e1e1e' };

/**
 * Keeps the browser's own chrome (a phone's address bar) the colour of the top bar. The
 * page's theme-color tags follow the system setting, which is wrong once the listener has
 * picked Day or Night against it.
 */
export function useThemeColor(): void {
  const { mode, systemMode } = useColorScheme();
  const scheme = mode === 'system' || !mode ? systemMode : mode;

  useEffect(() => {
    if (!scheme) return;
    for (const tag of document.querySelectorAll('meta[name="theme-color"]')) {
      tag.setAttribute('content', BAR_COLOR[scheme]);
    }
  }, [scheme]);
}
