import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import { useLayoutEffect } from 'react';
import { EpisodeList } from '../../components/EpisodeList';
import { ListFooter } from '../../components/ListFooter';
import { toggleFavorite, useFavorites } from '../../favorites/favorites';
import { useNow } from '../../lib/useNow';
import { useFavoriteEpisodes } from './useFavoriteEpisodes';

interface FavoritesViewProps {
  /** How many days back from now to show. Owned by the caller so it survives a tab switch. */
  days: number;
  onLoadMore: () => void;
  /** Called whenever everything asked for has loaded and is on screen. */
  onSettled: () => void;
}

/** The starred shows, and their broadcasts merged into one newest-first list. */
export function FavoritesView({ days, onLoadMore, onSettled }: FavoritesViewProps) {
  const now = useNow();
  const favorites = useFavorites();
  const { episodes, isBusy, isError, retry } = useFavoriteEpisodes(favorites, days, now);

  // A layout effect, so that a scroll position restored here is never seen jumping into place.
  useLayoutEffect(() => {
    if (!isBusy) onSettled();
  }, [isBusy, onSettled]);

  if (favorites.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
        Még nincs kedvenc műsorod. Az Adások listában a csillaggal jelölheted meg őket.
      </Typography>
    );
  }

  return (
    <>
      <Box
        component="ul"
        aria-label="Kedvenc műsorok"
        sx={{
          display: 'flex',
          gap: 1,
          p: 2,
          pb: 1,
          m: 0,
          listStyle: 'none',
          // One swipeable row on a phone, so many favorites do not push the list off screen.
          flexWrap: { xs: 'nowrap', sm: 'wrap' },
          overflowX: 'auto',
        }}
      >
        {favorites.map((show) => (
          <li key={show.id}>
            <Chip
              label={show.name}
              onDelete={() => toggleFavorite(show)}
              deleteIcon={
                <CancelRoundedIcon titleAccess={`Eltávolítás a kedvencek közül: ${show.name}`} />
              }
            />
          </li>
        ))}
      </Box>
      <EpisodeList episodes={episodes} now={now} />
      {!isBusy && !isError && episodes.length === 0 && (
        <Typography color="text.secondary" sx={{ px: 4, pt: 3, textAlign: 'center' }}>
          A kedvenc műsoraidnak nem volt adása az elmúlt {days} napban.
        </Typography>
      )}
      <ListFooter
        isBusy={isBusy}
        isError={isError}
        onRetry={() => void retry()}
        onLoadMore={onLoadMore}
      />
    </>
  );
}
