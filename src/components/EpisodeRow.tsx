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
import { formatTimeRange } from '../lib/dates';
import type { PlayerStatus } from '../player/player';

const TYPE_LABEL: Record<ShowType, string> = { MUSIC: 'zene', SPEECH: 'szöveg' };

export interface EpisodeRowProps {
  episode: Episode;
  /** Being broadcast right now: playing it means tuning in to the live stream. */
  isOnAir: boolean;
  /** The player's status if this row is what is loaded, otherwise null. */
  playback: PlayerStatus | null;
  isFavorite: boolean;
  onPlay: (episode: Episode, isOnAir: boolean, isCurrent: boolean) => void;
  onToggleFavorite: (show: ShowRef) => void;
}

/** One broadcast: click the row to play it, click the star to favorite its show. */
export const EpisodeRow = memo(function EpisodeRow({
  episode,
  isOnAir,
  playback,
  isFavorite,
  onPlay,
  onToggleFavorite,
}: EpisodeRowProps) {
  const { show, title } = episode;
  const time = formatTimeRange(episode.plannedFrom, episode.plannedTo);
  const isPlayable = isOnAir || episode.audioUrl !== null;
  const isActive = playback === 'loading' || playback === 'playing';

  const action = isActive ? 'Szünet' : isOnAir ? 'Élő adás hallgatása' : 'Lejátszás';
  const details = [time, title, isPlayable ? null : 'a felvétel még nem érhető el'].filter(Boolean);

  return (
    <ListItem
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
        aria-label={`${action}: ${show.name}, ${details.join(', ')}`}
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
          secondary={details.join(' · ')}
          slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
        />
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
