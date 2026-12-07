import Typography from '@mui/material/Typography';
import { useLayoutEffect, useState } from 'react';
import { EpisodeList } from '../../components/EpisodeList';
import { ListFooter } from '../../components/ListFooter';
import { useFavorites } from '../../favorites/favorites';
import { useMessages } from '../../i18n/language';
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
  const t = useMessages();
  const now = useNow();
  const favorites = useFavorites();
  const { episodes, isBusy, isError, retry } = useFavoriteEpisodes(favorites, days, now);
  const [lastLoad, setLastLoad] = useState<{ days: number; count: number; shows: string }>();
  const shows = favorites
    .map((show) => show.id)
    .sort()
    .join(',');
  const autoLoad =
    episodes.length > 0 &&
    (!lastLoad ||
      lastLoad.shows !== shows ||
      days <= lastLoad.days ||
      episodes.length > lastLoad.count);

  const loadMore = () => {
    setLastLoad({ days, count: episodes.length, shows });
    onLoadMore();
  };

  // A layout effect, so that a scroll position restored here is never seen jumping into place.
  useLayoutEffect(() => {
    if (!isBusy) onSettled();
  }, [isBusy, onSettled]);

  if (favorites.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
        {t.noFavorites}
      </Typography>
    );
  }

  return (
    <>
      <EpisodeList episodes={episodes} now={now} showType={false} />
      {!isBusy && !isError && episodes.length === 0 && (
        <Typography color="text.secondary" sx={{ px: 4, pt: 3, textAlign: 'center' }}>
          {t.noRecentEpisodes(days)}
        </Typography>
      )}
      <ListFooter
        isBusy={isBusy}
        isError={isError}
        onRetry={() => void retry()}
        onLoadMore={loadMore}
        autoLoad={autoLoad}
        loadKey={days}
      />
    </>
  );
}
