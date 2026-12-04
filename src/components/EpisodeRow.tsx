import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import PlaylistAddRoundedIcon from '@mui/icons-material/PlaylistAddRounded';
import PlaylistRemoveRoundedIcon from '@mui/icons-material/PlaylistRemoveRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import { memo, useRef, useState } from 'react';
import type { Episode } from '../api/types';
import type { FavoriteShow } from '../favorites/favorites';
import { useMessages } from '../i18n/language';
import { formatClock, formatTimeRange } from '../lib/dates';
import type { PlayerStatus } from '../player/player';
import { movePlaylistItem, togglePlaylist, usePlaylist } from '../playlist/playlist';
import { FavoriteButton } from './FavoriteButton';

export interface EpisodeRowProps {
  episode: Episode;
  /** Being broadcast right now: playing it means tuning in to the live stream. */
  isOnAir: boolean;
  /** The player's status if this row is what is loaded, otherwise null. */
  playback: PlayerStatus | null;
  /** Seconds into the recording where the listener left it, or null if there is nothing to resume. */
  resumeAt: number | null;
  isFavorite: boolean;
  reorder?: boolean;
  onPlay: (episode: Episode, isOnAir: boolean) => void;
  onToggleFavorite: (show: FavoriteShow) => void;
}

/**
 * One broadcast: click the row to play it, click the star to favorite its show. A row the
 * listener left part-way shows where, and playing it carries on from there.
 */
export const EpisodeRow = memo(function EpisodeRow({
  episode,
  isOnAir,
  playback,
  resumeAt,
  isFavorite,
  reorder,
  onPlay,
  onToggleFavorite,
}: EpisodeRowProps) {
  const t = useMessages();
  const playlist = usePlaylist();
  const [dragging, setDragging] = useState(false);
  const dropTarget = useRef<HTMLElement | null>(null);
  const clearDropTarget = () => {
    dropTarget.current?.removeAttribute('data-playlist-drop');
    dropTarget.current = null;
  };
  const inPlaylist = playlist.some((item) => item.key === episode.key);
  const { show, title } = episode;
  const time = formatTimeRange(episode.plannedFrom, episode.plannedTo);
  const isPlayable = isOnAir || episode.audioUrl !== null;

  const action = isOnAir ? t.listenLive : t.play;
  const unavailable = isPlayable ? null : t.recordingNotYet;
  const resume = resumeAt === null ? null : formatClock(resumeAt);
  const shown = [time, title, unavailable].filter(Boolean);
  // The resume position is a chip on screen, so it is only spelled out for screen readers.
  const spoken = [time, title, resume && t.resumeAt(resume), unavailable].filter(Boolean);

  return (
    <ListItem
      // How the scroll memory tells rows apart and how far back each one is (see scrollMemory.ts).
      data-episode-key={episode.key}
      data-planned-from={episode.plannedFrom}
      disablePadding
      sx={{
        '&[data-playlist-drop=before]': { boxShadow: 'inset 0 2px', color: 'primary.main' },
        '&[data-playlist-drop=after]': { boxShadow: 'inset 0 -2px', color: 'primary.main' },
      }}
    >
      {reorder && (
        <IconButton
          aria-label={t.reorderPlaylist(show.name)}
          sx={{
            touchAction: 'none',
            cursor: dragging ? 'grabbing' : 'grab',
            opacity: dragging ? 0.5 : 1,
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const row =
              document
                .elementFromPoint(event.clientX, event.clientY)
                ?.closest<HTMLElement>('[data-episode-key]') ?? null;
            if (row !== dropTarget.current) {
              clearDropTarget();
              if (row && row.dataset.episodeKey !== episode.key) {
                dropTarget.current = row;
                row.setAttribute(
                  'data-playlist-drop',
                  playlist.findIndex((item) => item.key === row.dataset.episodeKey) >
                    playlist.findIndex((item) => item.key === episode.key)
                    ? 'after'
                    : 'before',
                );
              }
            }
          }}
          onPointerUp={() => {
            const target = dropTarget.current?.dataset.episodeKey;
            clearDropTarget();
            setDragging(false);
            if (target) movePlaylistItem(episode.key, target);
          }}
          onPointerCancel={() => {
            clearDropTarget();
            setDragging(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            const index = playlist.findIndex((item) => item.key === episode.key);
            const target = playlist[index + (event.key === 'ArrowUp' ? -1 : 1)];
            if (target) movePlaylistItem(episode.key, target.key);
          }}
        >
          <DragIndicatorRoundedIcon />
        </IconButton>
      )}
      <ListItemButton
        selected={playback !== null}
        disabled={!isPlayable}
        aria-label={`${action}: ${show.name}, ${spoken.join(', ')}`}
        onClick={() => onPlay(episode, isOnAir)}
        sx={{ minWidth: 0, flex: 1, pr: 1 }}
      >
        <ListItemText
          sx={{ minWidth: 0 }}
          primary={show.name}
          secondary={shown.join(' · ')}
          slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
        />
        {resume && (
          <Chip
            icon={<HistoryRoundedIcon />}
            label={resume}
            size="small"
            color="primary"
            variant="outlined"
            sx={{ ml: 1, fontVariantNumeric: 'tabular-nums' }}
          />
        )}
        {isOnAir ? (
          <Chip label={t.liveBadge} size="small" color="error" sx={{ ml: 1 }} />
        ) : (
          show.type && (
            <Chip
              label={show.type === 'MUSIC' ? t.music : t.speech}
              size="small"
              variant="outlined"
              sx={{ ml: 1, display: { xs: 'none', sm: 'inline-flex' } }}
            />
          )
        )}
      </ListItemButton>
      <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, pr: 2 }}>
        {!isOnAir && (
          <IconButton
            size="large"
            aria-label={inPlaylist ? t.removePlaylist(show.name) : t.addPlaylist(show.name)}
            aria-pressed={inPlaylist}
            onClick={() => togglePlaylist(episode)}
          >
            {inPlaylist ? (
              <PlaylistRemoveRoundedIcon color="primary" />
            ) : (
              <PlaylistAddRoundedIcon />
            )}
          </IconButton>
        )}
        <FavoriteButton show={show} isFavorite={isFavorite} onToggle={onToggleFavorite} />
      </Box>
    </ListItem>
  );
});
