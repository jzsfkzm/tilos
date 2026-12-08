import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import CircularProgress from '@mui/material/CircularProgress';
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
import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Episode } from '../api/types';
import type { FavoriteShow } from '../favorites/favorites';
import { useMessages } from '../i18n/language';
import { formatClock, formatTimeRange } from '../lib/dates';
import { useFinished } from '../player/finished';
import type { PlayerStatus } from '../player/player';
import { movePlaylistItem, playlistStore, togglePlaylist, usePlaylist } from '../playlist/playlist';
import { navigateToShow } from '../view';
import { FavoriteButton } from './FavoriteButton';
import { ScrollingTitle } from './ScrollingTitle';

const HEADER_HEIGHT = 48;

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
  archiveDate?: string;
  occurrenceDate?: string;
  onNavigate?: () => void;
  showFavorite?: boolean;
  showType?: boolean;
  onPlay: (episode: Episode, isOnAir: boolean, isCurrent: boolean) => void;
  onToggleFavorite: (show: FavoriteShow) => void;
}

/**
 * One broadcast: the row opens its show archive; the play button controls playback and
 * the star favorites its show. A saved position appears on the row.
 */
export const EpisodeRow = memo(function EpisodeRow({
  episode,
  isOnAir,
  playback,
  resumeAt,
  isFavorite,
  reorder,
  archiveDate,
  occurrenceDate,
  onNavigate,
  showFavorite = true,
  showType = true,
  onPlay,
  onToggleFavorite,
}: EpisodeRowProps) {
  const t = useMessages();
  const finished = useFinished().includes(episode.key) && !isOnAir;
  const playlist = usePlaylist();
  const [ghost, setGhost] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const stopDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDrag.current?.(), []);
  const inPlaylist = playlist.some((item) => item.key === episode.key);
  const { show, title } = episode;
  const time = archiveDate ?? formatTimeRange(episode.plannedFrom, episode.plannedTo);
  const isPlayable = isOnAir || episode.audioUrl !== null;

  const isActive = playback === 'playing' || playback === 'loading';
  const action = isActive ? t.pause : isOnAir ? t.listenLive : t.play;
  const unavailable = isPlayable ? null : t.recordingNotYet;
  const resume = resumeAt === null ? null : formatClock(resumeAt);
  const shown = [occurrenceDate, archiveDate ? null : time, title, unavailable].filter(Boolean);
  // The resume position is a chip on screen, so it is only spelled out for screen readers.
  const spoken = [
    occurrenceDate,
    time,
    title,
    finished && t.finished,
    resume && t.resumeAt(resume),
    unavailable,
  ].filter(Boolean);

  return (
    <ListItem
      // How the scroll memory tells rows apart and how far back each one is (see scrollMemory.ts).
      data-episode-key={episode.key}
      data-planned-from={episode.plannedFrom}
      disablePadding
      sx={(theme) => ({
        opacity: ghost ? 0.3 : 1,
        borderBottom: '1px solid',
        borderColor: `color-mix(in srgb, ${(theme.vars || theme).palette.divider} 50%, transparent)`,
        backgroundColor:
          playback !== null
            ? theme.alpha(
                (theme.vars || theme).palette.primary.main,
                (theme.vars || theme).palette.action.selectedOpacity,
              )
            : 'transparent',
        '@media (hover: hover)': {
          '&:hover': {
            backgroundColor:
              playback !== null
                ? theme.alpha(
                    (theme.vars || theme).palette.primary.main,
                    `${(theme.vars || theme).palette.action.selectedOpacity} + ${(theme.vars || theme).palette.action.hoverOpacity}`,
                  )
                : (theme.vars || theme).palette.action.hover,
          },
        },
      })}
    >
      {reorder && (
        <IconButton
          aria-label={t.reorderPlaylist(show.name)}
          sx={{
            touchAction: 'none',
            position: 'absolute',
            left: 0,
            top: HEADER_HEIGHT / 2,
            transform: 'translateY(-50%)',
            zIndex: 1,
            cursor: ghost ? 'grabbing' : 'grab',
          }}
          onPointerDown={(event) => {
            if (event.button !== 0 || stopDrag.current) return;
            const row = event.currentTarget.closest<HTMLElement>('[data-episode-key]');
            if (!row) return;
            const rect = row.getBoundingClientRect();
            const origin = {
              x: event.clientX,
              y: event.clientY,
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            };
            const pointerId = event.pointerId;
            const initialItems = playlistStore.get();
            let started = false;
            const move = (pointer: PointerEvent) => {
              if (pointer.pointerId !== pointerId) return;
              const dx = pointer.clientX - origin.x;
              const dy = pointer.clientY - origin.y;
              if (!started && Math.hypot(dx, dy) < 4) return;
              started = true;
              setGhost({
                left: origin.left + dx,
                top: origin.top + dy,
                width: origin.width,
                height: origin.height,
              });
              const target = document
                .elementFromPoint(pointer.clientX, pointer.clientY)
                ?.closest<HTMLElement>('[data-episode-key]');
              const targetKey = target?.dataset.episodeKey;
              if (!target || !targetKey || targetKey === episode.key) return;
              const items = playlistStore.get();
              const from = items.findIndex((item) => item.key === episode.key);
              const to = items.findIndex((item) => item.key === targetKey);
              const targetRect = target.getBoundingClientRect();
              if (
                from >= 0 &&
                to >= 0 &&
                ((to > from && pointer.clientY >= targetRect.top + targetRect.height / 2) ||
                  (to < from && pointer.clientY <= targetRect.top + targetRect.height / 2))
              ) {
                movePlaylistItem(episode.key, targetKey);
              }
            };
            const cleanup = () => {
              window.removeEventListener('pointermove', move);
              window.removeEventListener('pointerup', finish);
              window.removeEventListener('pointercancel', cancel);
              stopDrag.current = null;
            };
            const finish = (pointer: PointerEvent) => {
              if (pointer.pointerId !== pointerId) return;
              cleanup();
              setGhost(null);
            };
            const cancel = (pointer: PointerEvent) => {
              if (pointer.pointerId !== pointerId) return;
              const current = playlistStore.get();
              if (
                current.length === initialItems.length &&
                initialItems.every((item) => current.some((entry) => entry.key === item.key))
              ) {
                const byKey = new Map(current.map((item) => [item.key, item]));
                playlistStore.set(initialItems.map((item) => byKey.get(item.key)!));
              }
              cleanup();
              setGhost(null);
            };
            stopDrag.current = cleanup;
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', finish);
            window.addEventListener('pointercancel', cancel);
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
      {ghost &&
        createPortal(
          <Box
            aria-hidden="true"
            sx={{
              position: 'fixed',
              pointerEvents: 'none',
              zIndex: (theme) => theme.zIndex.modal + 1,
              left: ghost.left,
              top: ghost.top,
              width: ghost.width,
              height: ghost.height,
              display: 'flex',
              alignItems: 'center',
              bgcolor: 'background.paper',
              boxShadow: 8,
              borderRadius: 1,
              px: 1,
              gap: 1,
            }}
          >
            <DragIndicatorRoundedIcon color="action" />
            <ListItemText
              sx={{ minWidth: 0 }}
              primary={show.name}
              secondary={shown.join(' · ')}
              slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
            />
          </Box>,
          document.body,
        )}
      <IconButton
        size="large"
        disabled={!isPlayable}
        aria-label={`${action}: ${show.name}, ${spoken.join(', ')}`}
        onClick={() => onPlay(episode, isOnAir, playback !== null)}
        sx={{
          position: 'absolute',
          left: reorder ? 40 : 0,
          top: HEADER_HEIGHT / 2,
          transform: 'translateY(-50%)',
          zIndex: 1,
        }}
      >
        {playback === 'loading' ? (
          <CircularProgress size={24} />
        ) : isActive ? (
          <PauseRoundedIcon />
        ) : finished ? (
          <CheckCircleRoundedIcon color="success" />
        ) : (
          <PlayArrowRoundedIcon />
        )}
      </IconButton>
      <ListItemButton
        selected={playback !== null}
        component="a"
        href={`/show/${encodeURIComponent(show.alias)}`}
        aria-label={`${t.showBroadcasts(show.name)}, ${spoken.join(', ')}`}
        onClick={(event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          )
            return;
          event.preventDefault();
          onNavigate?.();
          navigateToShow(show.alias);
        }}
        sx={{
          minWidth: 0,
          flex: 1,
          pt: 0,
          pb: archiveDate === undefined ? 1 : 0,
          pr: 1,
          '&.Mui-selected': { backgroundColor: 'transparent' },
          '&:hover, &.Mui-selected:hover': { backgroundColor: 'transparent' },
        }}
      >
        <ListItemText
          sx={{ minWidth: 0, my: 0 }}
          primary={
            <Box
              component="span"
              sx={{
                display: 'flex',
                alignItems: 'center',
                minWidth: 0,
                height: HEADER_HEIGHT,
                pl: reorder ? 10 : 5,
                pr: (isOnAir ? 0 : 6) + (showFavorite ? 6 : 0),
              }}
            >
              <ScrollingTitle title={archiveDate ?? show.name} />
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
                showType &&
                show.type && (
                  <Chip
                    label={show.type === 'MUSIC' ? t.music : t.speech}
                    size="small"
                    variant="outlined"
                    sx={{ ml: 1, flexShrink: 0 }}
                  />
                )
              )}
            </Box>
          }
          secondary={shown.join(' · ')}
          slotProps={{
            primary: { component: 'div' },
            secondary: { sx: { overflowWrap: 'anywhere' } },
          }}
        />
      </ListItemButton>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          height: HEADER_HEIGHT,
          position: 'absolute',
          right: 0,
          top: 0,
          zIndex: 1,
          pr: showFavorite ? 2 : 1,
        }}
      >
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
        {showFavorite && (
          <FavoriteButton show={show} isFavorite={isFavorite} onToggle={onToggleFavorite} />
        )}
      </Box>
    </ListItem>
  );
});
