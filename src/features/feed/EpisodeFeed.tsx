import { useLayoutEffect } from 'react';
import { EpisodeList } from '../../components/EpisodeList';
import { ListFooter } from '../../components/ListFooter';
import { useNow } from '../../lib/useNow';
import { useEpisodeFeed } from './useEpisodeFeed';

interface EpisodeFeedProps {
  /** How many 7-day windows back from now to show. Owned by the caller so it survives a tab switch. */
  windows: number;
  onLoadMore: () => void;
  /** Called whenever everything asked for has loaded and is on screen. */
  onSettled: () => void;
}

/** Every broadcast, newest first, going back a week at a time. */
export function EpisodeFeed({ windows, onLoadMore, onSettled }: EpisodeFeedProps) {
  const now = useNow();
  const { episodes, isBusy, isError, reachedEmptyWindow, retry } = useEpisodeFeed(windows, now);

  // A layout effect, so that a scroll position restored here is never seen jumping into place.
  useLayoutEffect(() => {
    if (!isBusy) onSettled();
  }, [isBusy, onSettled]);

  return (
    <>
      <EpisodeList episodes={episodes} now={now} />
      <ListFooter
        isBusy={isBusy}
        isError={isError}
        onRetry={() => void retry()}
        onLoadMore={onLoadMore}
        loadKey={windows}
        autoLoad={!reachedEmptyWindow}
      />
    </>
  );
}
