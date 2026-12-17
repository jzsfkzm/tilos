import Forward30RoundedIcon from '@mui/icons-material/Forward30Rounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import Replay10RoundedIcon from '@mui/icons-material/Replay10Rounded';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { useEffect, useState, type Ref } from 'react';
import type { Episode } from '../api/types';
import { useOnAirEpisode } from '../features/feed/useEpisodeFeed';
import { useLanguage, useMessages } from '../i18n/language';
import { formatClock, formatShortDateTime } from '../lib/dates';
import { useNow } from '../lib/useNow';
import { liveStreamById, useLiveStreamId } from './liveStreams';
import { pageTitle } from './pageTitle';
import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS, type Track } from './player';
import { usePlayer, usePlayerProgress, usePlayerState } from './usePlayer';
import { usePlayerShortcuts } from './usePlayerShortcuts';

const tabularNumbers = { fontVariantNumeric: 'tabular-nums' };

/** What is playing and its controls. Not rendered until something is played. */
export function PlayerBar({
  placement = 'bottom',
  playerRef,
}: {
  placement?: 'bottom' | 'overlay';
  playerRef?: Ref<HTMLElement>;
}) {
  const t = useMessages();
  const language = useLanguage();
  const player = usePlayer();
  const { track, status } = usePlayerState();
  const { title, subtitle, onAir } = useDescription(track);
  usePlayerShortcuts();

  // The browser tab says what is on, too. This runs with nothing loaded as well, which
  // is what puts the plain station name back.
  const tabTitle = pageTitle({ track, status }, onAir, language);
  useEffect(() => {
    document.title = tabTitle;
  }, [tabTitle]);

  if (!track) return null;

  const isActive = status === 'loading' || status === 'playing';
  const isEpisode = track.kind === 'episode';

  return (
    <Paper
      component="footer"
      ref={playerRef}
      aria-label={t.player}
      square
      elevation={8}
      sx={{
        pl: { xs: 1, sm: 2 },
        pr: { xs: 1, sm: 2 },
        pt: 1.5,
        // Clear of the home indicator on phones with no physical button.
        pb: `calc(${isEpisode ? 4 : 12}px + env(safe-area-inset-bottom))`,
        ...(placement === 'overlay' && {
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
        }),
        zIndex: placement === 'overlay' ? (theme) => theme.zIndex.modal + 1 : 1,
      }}
    >
      <Container maxWidth="md" disableGutters>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton
            size="large"
            color="primary"
            aria-label={isActive ? t.pause : t.play}
            aria-keyshortcuts="Space"
            title={`${isActive ? t.pause : t.play} (${t.spaceKey})`}
            onClick={player.toggle}
            sx={{
              width: 48,
              height: 48,
              flexShrink: 0,
            }}
          >
            {status === 'loading' ? (
              <CircularProgress size={28} />
            ) : status === 'playing' ? (
              <PauseRoundedIcon fontSize="large" />
            ) : (
              <PlayArrowRoundedIcon fontSize="large" />
            )}
          </IconButton>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="subtitle2"
              sx={{
                fontSize: '0.9375rem',
                fontWeight: 650,
                lineHeight: 1.3,
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
                overflowWrap: 'anywhere',
              }}
            >
              {title}
            </Typography>
            {status === 'error' ? (
              <Typography variant="caption" color="error" role="alert" sx={{ display: 'block' }}>
                {isEpisode ? t.episodeUnavailable : t.liveUnavailable}
              </Typography>
            ) : status === 'blocked' ? (
              // The browser would not start sound on a page nobody has clicked yet.
              <Typography variant="caption" color="primary" role="status" sx={{ display: 'block' }}>
                {t.clickToContinue}
              </Typography>
            ) : (
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: 'block', mt: 0.375 }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
          {isEpisode ? (
            <Box sx={{ display: 'flex', flexShrink: 0 }}>
              <IconButton
                aria-label={t.skipBack(SKIP_BACK_SECONDS)}
                aria-keyshortcuts="ArrowLeft"
                title={`${t.skipBack(SKIP_BACK_SECONDS)} (←)`}
                sx={{ width: 48, height: 48 }}
                onClick={() => player.skip(-SKIP_BACK_SECONDS)}
              >
                <Replay10RoundedIcon />
              </IconButton>
              <IconButton
                aria-label={t.skipForward(SKIP_FORWARD_SECONDS)}
                aria-keyshortcuts="ArrowRight"
                title={`${t.skipForward(SKIP_FORWARD_SECONDS)} (→)`}
                sx={{ width: 48, height: 48 }}
                onClick={() => player.skip(SKIP_FORWARD_SECONDS)}
              >
                <Forward30RoundedIcon />
              </IconButton>
            </Box>
          ) : (
            <Chip label={t.liveBadge} size="small" color="error" sx={{ mr: 1 }} />
          )}
        </Box>
        {track.kind === 'episode' && <SeekBar episode={track.episode} />}
      </Container>
    </Paper>
  );
}

interface Description {
  title: string;
  subtitle: string;
  /** The show being broadcast right now, if the schedule for it has loaded. */
  onAir: Episode | undefined;
}

/** The two lines of text describing the track. For live, the title is the show on air. */
function useDescription(track: Track | null): Description {
  const t = useMessages();
  const language = useLanguage();
  const onAir = useOnAirEpisode(useNow());
  const liveStream = liveStreamById(useLiveStreamId());

  if (track?.kind === 'episode') {
    const { show, title, plannedFrom } = track.episode;
    return {
      title: show.name,
      subtitle: [formatShortDateTime(plannedFrom, language), title].filter(Boolean).join(' · '),
      onAir,
    };
  }
  return {
    title: onAir?.show.name ?? 'Tilos Rádió',
    subtitle: `${t.liveStream} · ${liveStream.shortLabel}`,
    onAir,
  };
}

/** Position slider for a recording. It seeks once on release, not on every step of a drag. */
function SeekBar({ episode }: { episode: Episode }) {
  const t = useMessages();
  const player = usePlayer();
  const { currentTime, duration } = usePlayerProgress();
  const [dragTime, setDragTime] = useState<number | null>(null);
  const shownTime = dragTime ?? currentTime;
  const scheduledLength = (episode.plannedTo - episode.plannedFrom) / 1000;
  const sliderMax = duration ?? Math.max(scheduledLength, shownTime, 0);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 1 }}>
      <Typography variant="caption" color="text.secondary" sx={tabularNumbers}>
        {formatClock(shownTime)}
      </Typography>
      <Slider
        size="small"
        aria-label={t.position}
        min={0}
        max={sliderMax}
        value={Math.min(shownTime, sliderMax)}
        disabled={duration === null}
        getAriaValueText={formatClock}
        onChange={(_, value) => setDragTime(value)}
        onChangeCommitted={(_, value) => {
          player.seek(value);
          setDragTime(null);
        }}
      />
      <Typography variant="caption" color="text.secondary" sx={tabularNumbers}>
        {duration === null ? '–:––' : formatClock(duration)}
      </Typography>
    </Box>
  );
}
