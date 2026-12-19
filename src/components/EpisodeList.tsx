import List from '@mui/material/List';
import ListSubheader from '@mui/material/ListSubheader';
import { useCallback, useMemo } from 'react';
import type { Episode } from '../api/types';
import { toggleFavorite, useFavorites } from '../favorites/favorites';
import { useLanguage, useMessages } from '../i18n/language';
import { formatPlaylistDate, formatRelativeDate } from '../lib/dates';
import { findOnAir, groupByDay } from '../lib/episodes';
import { usePositions } from '../player/positions';
import { usePlayer, usePlayerState } from '../player/usePlayer';
import { EpisodeRow } from './EpisodeRow';

interface EpisodeListProps {
  /** Newest first. */
  episodes: Episode[];
  now: number;
  ordered?: boolean;
  archive?: boolean;
  showType?: boolean;
}

/** Broadcasts under a sticky heading per day, wired to the player and the favorites. */
export function EpisodeList({
  episodes,
  now,
  ordered = false,
  archive = false,
  showType = true,
}: EpisodeListProps) {
  const player = usePlayer();
  const { track, status } = usePlayerState();
  const favorites = useFavorites();
  const positions = usePositions();
  const favoriteIds = useMemo(() => new Set(favorites.map((show) => show.id)), [favorites]);
  const language = useLanguage();
  const t = useMessages();
  const groups = useMemo(() => groupByDay(episodes, now, language), [episodes, now, language]);

  const onAirKey = findOnAir(episodes, now)?.key;
  // While the live stream plays, the row to highlight is whichever show is on air.
  const currentKey = track?.kind === 'episode' ? track.episode.key : track ? onAirKey : undefined;

  const handlePlay = useCallback(
    (episode: Episode, isOnAir: boolean, isCurrent: boolean) => {
      if (isCurrent) player.toggle();
      else if (isOnAir) player.playLive();
      else player.playEpisode(episode);
    },
    [player],
  );

  if (ordered || archive) {
    return (
      <List disablePadding>
        {ordered && episodes.length > 0 && (
          <ListSubheader
            sx={{
              bgcolor: 'background.default',
              color: 'text.primary',
              fontWeight: 600,
              fontSize: '15px',
              lineHeight: '56px',
              pl: '64px',
              boxShadow: (theme) =>
                `inset 0 -1px color-mix(in srgb, ${(theme.vars || theme).palette.text.primary} 30%, ${(theme.vars || theme).palette.background.default})`,
              zIndex: 3,
            }}
          >
            {t.playlistHeading}
          </ListSubheader>
        )}
        {episodes.map((episode) => (
          <EpisodeRow
            key={episode.key}
            episode={episode}
            reorder={ordered}
            showFavorite={!archive}
            showType={showType}
            playlistDate={
              ordered ? formatPlaylistDate(episode.plannedFrom, now, language) : undefined
            }
            archiveDate={
              archive ? formatRelativeDate(episode.plannedFrom, now, language) : undefined
            }
            isOnAir={episode.key === onAirKey}
            playback={episode.key === currentKey ? status : null}
            resumeAt={episode.key === currentKey ? null : (positions[episode.key]?.seconds ?? null)}
            isFavorite={favoriteIds.has(episode.show.id)}
            onPlay={handlePlay}
            onToggleFavorite={toggleFavorite}
          />
        ))}
      </List>
    );
  }

  return (
    <List disablePadding subheader={<li />} sx={{ '& ul': { p: 0 } }}>
      {groups.map((group) => (
        <li key={group.key}>
          <ul>
            <ListSubheader
              sx={{
                bgcolor: 'background.default',
                color: 'text.primary',
                fontWeight: 600,
                fontSize: '15px',
                lineHeight: '56px',
                pl: '64px',
                boxShadow: (theme) =>
                  `inset 0 -1px color-mix(in srgb, ${(theme.vars || theme).palette.text.primary} 30%, ${(theme.vars || theme).palette.background.default})`,
                zIndex: 3,
              }}
            >
              {group.label}
            </ListSubheader>
            {group.episodes.map((episode) => (
              <EpisodeRow
                key={episode.key}
                episode={episode}
                showType={showType}
                isOnAir={episode.key === onAirKey}
                playback={episode.key === currentKey ? status : null}
                // Not on the row that is loaded: the player bar shows its position, and
                // leaving it out spares that row a re-render on every save.
                resumeAt={
                  episode.key === currentKey ? null : (positions[episode.key]?.seconds ?? null)
                }
                isFavorite={favoriteIds.has(episode.show.id)}
                onPlay={handlePlay}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </ul>
        </li>
      ))}
    </List>
  );
}
