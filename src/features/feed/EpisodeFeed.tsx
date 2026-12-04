import { EpisodeList } from '../../components/EpisodeList';
import { ListFooter } from '../../components/ListFooter';
import { useNow } from '../../lib/useNow';
import { useEpisodeFeed } from './useEpisodeFeed';

interface EpisodeFeedProps {
  /** How many 7-day windows back from now to show. Owned by the caller so it survives a tab switch. */
  windows: number;
  onLoadMore: () => void;
}

/** Every broadcast, newest first, going back a week at a time. */
export function EpisodeFeed({ windows, onLoadMore }: EpisodeFeedProps) {
  const now = useNow();
  const { episodes, isBusy, isError, reachedEmptyWindow, retry } = useEpisodeFeed(windows, now);

  return (
    <>
      <EpisodeList episodes={episodes} now={now} />
      <ListFooter
        isBusy={isBusy}
        isError={isError}
        onRetry={() => void retry()}
        onLoadMore={onLoadMore}
        autoLoad={!reachedEmptyWindow}
      />
    </>
  );
}
