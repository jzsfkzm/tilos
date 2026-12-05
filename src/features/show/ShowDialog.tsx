import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getShowEpisodes, getShows } from '../../api/client';
import { FavoriteButton } from '../../components/FavoriteButton';
import { toggleFavorite, useFavorites } from '../../favorites/favorites';
import { EpisodeList } from '../../components/EpisodeList';
import { useMessages } from '../../i18n/language';
import { mergeStarted } from '../../lib/episodes';
import { useNow } from '../../lib/useNow';
import { PlayerBar } from '../../player/PlayerBar';
import { closeShow } from '../../view';

const PAGE_SIZE = 50;

export function ShowDialog({ alias }: { alias: string }) {
  const t = useMessages();
  const now = useNow();
  const favorites = useFavorites();
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [playerElement, setPlayerElement] = useState<HTMLElement | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadMore = useCallback(() => setLimit((current) => current + PAGE_SIZE), []);
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area) return;
    if (!playerElement) {
      area.style.paddingBottom = '0px';
      return;
    }
    const measure = () => {
      area.style.paddingBottom = `${Math.ceil(playerElement.getBoundingClientRect().height)}px`;
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(playerElement);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [playerElement]);
  const episodes = useQuery({
    queryKey: ['show-archive', alias],
    queryFn: ({ signal }) => getShowEpisodes(alias, 0, Date.now(), signal),
    staleTime: 60_000,
  });
  const catalogue = useQuery({
    queryKey: ['shows'],
    queryFn: ({ signal }) => getShows(signal),
    staleTime: 60 * 60 * 1000,
    enabled: episodes.isSuccess && episodes.data.length === 0,
  });
  const broadcasts = useMemo(
    () => mergeStarted(episodes.data ? [episodes.data] : [], now),
    [episodes.data, now],
  );
  const hasMore = limit < broadcasts.length;
  useEffect(() => {
    if (!hasMore || !sentinel.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { root: scrollArea.current, rootMargin: '400px' },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hasMore, limit, loadMore]);
  const show = episodes.data?.[0]?.show ?? catalogue.data?.find((item) => item.alias === alias);
  const loadingName =
    episodes.isPending || (episodes.isSuccess && !episodes.data.length && catalogue.isPending);
  const name = loadingName ? `${t.loading}…` : (show?.name ?? alias);

  return (
    <Dialog
      open
      onClose={closeShow}
      fullScreen={isPhone}
      fullWidth
      maxWidth="md"
      aria-labelledby="show-dialog-title"
      slotProps={{ paper: { sx: { height: { sm: '80vh' } } } }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          pl: show ? 1 : 2,
          pr: 1,
          py: 1,
        }}
      >
        {show && (
          <FavoriteButton
            edge={false}
            size="medium"
            show={show}
            isFavorite={favorites.some((item) => item.id === show.id)}
            onToggle={toggleFavorite}
          />
        )}
        <Typography
          id="show-dialog-title"
          variant="h6"
          component="h2"
          sx={{ flex: 1, minWidth: 0 }}
        >
          {name}
        </Typography>
        <IconButton aria-label={t.close} onClick={closeShow}>
          <CloseRoundedIcon />
        </IconButton>
      </Box>
      <PlayerBar placement="overlay" playerRef={setPlayerElement} />
      <DialogContent ref={scrollArea} dividers sx={{ p: 0, bgcolor: 'background.default' }}>
        {episodes.isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress aria-label={t.loading} />
          </Box>
        ) : episodes.isError ? (
          <Alert
            severity="error"
            sx={{ m: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void episodes.refetch()}>
                {t.retry}
              </Button>
            }
          >
            {t.episodesLoadFailed}
          </Alert>
        ) : broadcasts.length ? (
          <>
            <EpisodeList episodes={broadcasts.slice(0, limit)} now={now} archive />
            {hasMore && (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <Button onClick={loadMore}>{t.loadEarlier}</Button>
                <Box ref={sentinel} sx={{ width: '1px', height: '1px' }} />
              </Box>
            )}
          </>
        ) : (
          <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
            {t.noShowEpisodes}
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
