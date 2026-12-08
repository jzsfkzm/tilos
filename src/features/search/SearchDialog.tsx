import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemButton from '@mui/material/ListItemButton';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { getShowEpisodes } from '../../api/client';
import type { Show, ShowStatus } from '../../api/types';
import { EpisodeRow } from '../../components/EpisodeRow';
import { FavoriteButton } from '../../components/FavoriteButton';
import { toggleFavorite, useFavorites } from '../../favorites/favorites';
import { useLanguage, useMessages } from '../../i18n/language';
import { formatRelativeDate } from '../../lib/dates';
import { useNow } from '../../lib/useNow';
import { PlayerBar } from '../../player/PlayerBar';
import { usePlayerOverlap } from '../../player/usePlayerOverlap';
import { usePositions } from '../../player/positions';
import { usePlayer, usePlayerState } from '../../player/usePlayer';
import type { Messages } from '../../i18n/messages';
import { navigateToShow } from '../../view';
import { searchShows } from './searchShows';
import { cachedContributors, cachedShows } from './catalogueCache';

/** Said of shows that are not running, since starring one will not bring new episodes. */
function statusNote(status: ShowStatus | null, t: Messages): string | null {
  if (status === 'OLD') return t.oldShow;
  if (status === 'LEGEND') return t.legendaryShow;
  if (status === 'PLANNED') return t.plannedShow;
  return null;
}

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
}

/** A modal for finding a show by name among everything the station has or had, to star it. */
export function SearchDialog({ open, onClose }: SearchDialogProps) {
  const t = useMessages();
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [playerElement, setPlayerElement] = useState<HTMLElement | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  usePlayerOverlap(scrollArea, playerElement, open);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={isPhone}
      fullWidth
      maxWidth="sm"
      // The name belongs on the paper, which is the element with the dialog role. Its
      // height is fixed on larger screens, so the modal does not jump about as hits come
      // and go; they scroll inside it.
      slotProps={{ paper: { 'aria-label': t.searchShows, sx: { height: { sm: '70vh' } } } }}
    >
      {/* Inside the dialog, so that each opening starts from an empty phrase. */}
      {open && <PlayerBar placement="overlay" playerRef={setPlayerElement} />}
      <Search onClose={onClose} scrollArea={scrollArea} />
    </Dialog>
  );
}

function Search({
  onClose,
  scrollArea,
}: {
  onClose: () => void;
  scrollArea: React.RefObject<HTMLDivElement | null>;
}) {
  const t = useMessages();
  const [phrase, setPhrase] = useState('');
  const shows = useQuery({
    queryKey: ['shows'],
    queryFn: ({ signal }) => cachedShows(signal),
    // The catalogue changes a few times a year.
    staleTime: 60 * 60 * 1000,
  });
  const canSearch = Array.from(phrase.trim()).length >= 2;
  const contributors = useQuery({
    queryKey: ['show-contributors'],
    queryFn: ({ signal }) => cachedContributors(shows.data ?? [], signal),
    enabled: canSearch && !!shows.data,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const hits = useMemo(
    () => (canSearch ? searchShows(shows.data ?? [], phrase, contributors.data) : []),
    [shows.data, phrase, canSearch, contributors.data],
  );

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 2, pr: 1, py: 1 }}>
        <SearchRoundedIcon color="action" />
        <InputBase
          autoFocus
          fullWidth
          placeholder={t.searchPlaceholder}
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
          inputProps={{
            'aria-label': t.searchField,
            autoComplete: 'off',
            autoCapitalize: 'off',
            spellCheck: false,
            enterKeyHint: 'search',
          }}
        />
        <IconButton aria-label={t.close} onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </Box>
      <Divider />
      <DialogContent ref={scrollArea} sx={{ p: 0 }}>
        {canSearch && contributors.isFetching && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
            <CircularProgress size={24} aria-label={t.loading} />
          </Box>
        )}
        {canSearch && contributors.isError && (
          <Alert
            severity="warning"
            sx={{ m: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void contributors.refetch()}>
                {t.retry}
              </Button>
            }
          >
            {t.creatorsLoadFailed}
          </Alert>
        )}
        {shows.isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress aria-label={t.loading} />
          </Box>
        ) : shows.isError ? (
          <Alert
            severity="error"
            sx={{ m: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void shows.refetch()}>
                {t.retry}
              </Button>
            }
          >
            {t.showsLoadFailed}
          </Alert>
        ) : hits.length > 0 ? (
          <Hits shows={hits} onClose={onClose} />
        ) : canSearch && contributors.isFetching ? null : (
          <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
            {!canSearch ? t.typeShowName : t.noHits}
          </Typography>
        )}
      </DialogContent>
    </>
  );
}

function Hits({ shows, onClose }: { shows: Show[]; onClose: () => void }) {
  const t = useMessages();
  const favorites = useFavorites();
  const favoriteIds = useMemo(() => new Set(favorites.map((show) => show.id)), [favorites]);

  return (
    <List disablePadding aria-label={t.hits}>
      {shows.map((show) => (
        <SearchHit
          key={show.id}
          show={show}
          isFavorite={favoriteIds.has(show.id)}
          onClose={onClose}
        />
      ))}
    </List>
  );
}

function SearchHit({
  show,
  isFavorite,
  onClose,
}: {
  show: Show;
  isFavorite: boolean;
  onClose: () => void;
}) {
  const t = useMessages();
  const language = useLanguage();
  const now = useNow();
  const player = usePlayer();
  const { track, status } = usePlayerState();
  const positions = usePositions();
  const episodes = useQuery({
    queryKey: ['show-archive', show.alias],
    queryFn: ({ signal }) => getShowEpisodes(show.alias, 0, Date.now(), signal),
    staleTime: 60_000,
  });
  const episode = episodes.data?.find((item) => item.plannedFrom <= now);
  if (episode) {
    const isOnAir = episode.plannedFrom <= now && now < episode.plannedTo;
    const current =
      track?.kind === 'episode' ? track.episode.key === episode.key : Boolean(track && isOnAir);
    return (
      <EpisodeRow
        episode={episode}
        isOnAir={isOnAir}
        playback={current ? status : null}
        resumeAt={current ? null : (positions[episode.key]?.seconds ?? null)}
        isFavorite={isFavorite}
        occurrenceDate={formatRelativeDate(episode.plannedFrom, now, language)}
        onNavigate={onClose}
        onPlay={(item, live, active) => {
          if (active) player.toggle();
          else if (live) player.playLive();
          else player.playEpisode(item);
        }}
        onToggleFavorite={toggleFavorite}
      />
    );
  }
  const note = statusNote(show.status, t);
  return (
    <ListItem
      disablePadding
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          height: 48,
          position: 'absolute',
          right: 0,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 1,
          '& .MuiIconButton-root': { width: 48, height: 48 },
          '& .MuiSvgIcon-root': { fontSize: 20 },
        }}
      >
        <FavoriteButton
          edge={false}
          show={show}
          isFavorite={isFavorite}
          onToggle={toggleFavorite}
        />
      </Box>
      {episodes.isPending && episodes.isFetching && (
        <Box
          sx={{
            position: 'absolute',
            left: 20,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
          }}
        >
          <CircularProgress size={24} aria-label={t.loading} />
        </Box>
      )}
      <ListItemButton
        component="a"
        href={`/show/${encodeURIComponent(show.alias)}`}
        sx={{ minWidth: 0, flex: 1, py: 1.5, pl: '64px', pr: '56px' }}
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
          onClose();
          navigateToShow(show.alias);
        }}
      >
        <ListItemText
          sx={{ minWidth: 0, my: 0 }}
          primary={show.name}
          secondary={
            episodes.isPending && episodes.isFetching
              ? t.loading
              : [note, show.type && (show.type === 'MUSIC' ? t.music : t.speech), show.description]
                  .filter(Boolean)
                  .join(' · ')
          }
          slotProps={{
            primary: { component: 'div', sx: { fontWeight: 600, overflowWrap: 'anywhere' } },
            secondary: { sx: { overflowWrap: 'anywhere', mt: 0.5 } },
          }}
        />
      </ListItemButton>
    </ListItem>
  );
}
