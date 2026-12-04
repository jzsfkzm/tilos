import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import HourglassEmptyRoundedIcon from '@mui/icons-material/HourglassEmptyRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PlaylistAddRoundedIcon from '@mui/icons-material/PlaylistAddRounded';
import PlaylistRemoveRoundedIcon from '@mui/icons-material/PlaylistRemoveRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { memo } from 'react';
import type { Episode } from '../api/types';
import type { FavoriteShow } from '../favorites/favorites';
import { useMessages } from '../i18n/language';
import { formatClock, formatTimeRange } from '../lib/dates';
import type { PlayerStatus } from '../player/player';
import { togglePlaylist, usePlaylist } from '../playlist/playlist';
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
  onPlay: (episode: Episode, isOnAir: boolean, isCurrent: boolean) => void;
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
  onPlay,
  onToggleFavorite,
}: EpisodeRowProps) {
  const t = useMessages();
  const inPlaylist = usePlaylist().some((item) => item.key === episode.key);
  const { show, title } = episode;
  const time = formatTimeRange(episode.plannedFrom, episode.plannedTo);
  const isPlayable = isOnAir || episode.audioUrl !== null;
  const isActive = playback === 'loading' || playback === 'playing';

  const action = isActive ? t.pause : isOnAir ? t.listenLive : t.play;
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
    >
      <ListItemButton
        selected={playback !== null}
        disabled={!isPlayable}
        aria-label={`${action}: ${show.name}, ${spoken.join(', ')}`}
        onClick={() => onPlay(episode, isOnAir, playback !== null)}
        sx={{ minWidth: 0, flex: 1, pr: 1 }}
      >
        <ListItemIcon sx={{ minWidth: 40 }}>
          {playback === 'loading' ? (
            <CircularProgress size={24} />
          ) : playback === 'playing' ? (
            <PauseRoundedIcon color="primary" />
          ) : isPlayable ? (
            <PlayArrowRoundedIcon color={playback ? 'primary' : 'inherit'} />
          ) : (
            <HourglassEmptyRoundedIcon />
          )}
        </ListItemIcon>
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
