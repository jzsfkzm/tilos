import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { useEffect, useRef } from 'react';
import { useMessages } from '../i18n/language';

interface ListFooterProps {
  isBusy: boolean;
  isError: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  /**
   * Also load more whenever the footer scrolls into view. Leave off where going further
   * back may keep finding nothing, or it would never stop.
   */
  autoLoad?: boolean;
  /** Changes whenever the displayed range grows, including when its data is cached. */
  loadKey?: number;
}

/** What sits under an episode list: a spinner, a failure with retry, or "load earlier". */
export function ListFooter({
  isBusy,
  isError,
  onRetry,
  onLoadMore,
  autoLoad,
  loadKey,
}: ListFooterProps) {
  const t = useMessages();
  const sentinel = useRef<HTMLDivElement>(null);
  const canLoadMore = !isBusy && !isError;
  const watch = canLoadMore && autoLoad;

  useEffect(() => {
    const element = sentinel.current;
    if (!watch || !element || typeof IntersectionObserver === 'undefined') return;
    // Observing afresh after each load reports the current position, so a list still too
    // short to fill the screen keeps loading until it does.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      // The margin starts the load a little before the listener hits the end. It only
      // applies when the scrolling element itself is the root.
      { root: element.closest('main'), rootMargin: '400px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [watch, onLoadMore, loadKey]);

  return (
    <Box ref={sentinel} sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
      {isBusy ? (
        <CircularProgress aria-label={t.loading} />
      ) : isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={onRetry}>
              {t.retry}
            </Button>
          }
        >
          {t.episodesLoadFailed}
        </Alert>
      ) : (
        <Button onClick={onLoadMore}>{t.loadEarlier}</Button>
      )}
    </Box>
  );
}
