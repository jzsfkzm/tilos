import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import HourglassEmptyRoundedIcon from '@mui/icons-material/HourglassEmptyRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { memo } from 'react';
import type { Episode, ShowRef, ShowType } from '../api/types';
import { formatClock, formatTimeRange } from '../lib/dates';
import type { PlayerStatus } from '../player/player';

const TYPE_LABEL: Record<ShowType, string> = { MUSIC: 'zene', SPEECH: 'szöveg' };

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
  onToggleFavorite: (show: ShowRef) => void;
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
  const { show, title } = episode;
  const time = formatTimeRange(episode.plannedFrom, episode.plannedTo);
  const isPlayable = isOnAir || episode.audioUrl !== null;
  const isActive = playback === 'loading' || playback === 'playing';

  const action = isActive ? 'Szünet' : isOnAir ? 'Élő adás hallgatása' : 'Lejátszás';
  const unavailable = isPlayable ? null : 'a felvétel még nem érhető el';
  const resume = resumeAt === null ? null : formatClock(resumeAt);
  const shown = [time, title, unavailable].filter(Boolean);
  // The resume position is a chip on screen, so it is only spelled out for screen readers.
  const spoken = [time, title, resume && `folytatás: ${resume}`, unavailable].filter(Boolean);

  return (
    <ListItem
      // How the scroll memory tells rows apart and how far back each one is (see scrollMemory.ts).
      data-episode-key={episode.key}
      data-planned-from={episode.plannedFrom}
      disablePadding
      secondaryAction={
        <IconButton
          edge="end"
          size="large"
          aria-label={`Kedvenc műsor: ${show.name}`}
          aria-pressed={isFavorite}
          color={isFavorite ? 'primary' : 'default'}
          onClick={() => onToggleFavorite(show)}
        >
          {isFavorite ? <StarRoundedIcon /> : <StarBorderRoundedIcon />}
        </IconButton>
      }
    >
      <ListItemButton
        selected={playback !== null}
        disabled={!isPlayable}
        aria-label={`${action}: ${show.name}, ${spoken.join(', ')}`}
        onClick={() => onPlay(episode, isOnAir, playback !== null)}
        // Room for the star, so nothing in the row sits under its touch area.
        sx={{ pr: 7 }}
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
          <Chip label="ÉLŐ" size="small" color="error" sx={{ ml: 1 }} />
        ) : (
          show.type && (
            <Chip
              label={TYPE_LABEL[show.type]}
              size="small"
              variant="outlined"
              sx={{ ml: 1, display: { xs: 'none', sm: 'inline-flex' } }}
            />
          )
        )}
      </ListItemButton>
    </ListItem>
  );
});
