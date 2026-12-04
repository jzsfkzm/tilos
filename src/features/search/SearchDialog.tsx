import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { getShows } from '../../api/client';
import type { Show, ShowStatus, ShowType } from '../../api/types';
import { FavoriteButton } from '../../components/FavoriteButton';
import { toggleFavorite, useFavorites } from '../../favorites/favorites';
import { searchShows } from './searchShows';

const TYPE_LABEL: Record<ShowType, string> = { MUSIC: 'zene', SPEECH: 'szöveg' };

/** Said of shows that are not running, since starring one will not bring new episodes. */
const STATUS_NOTE: Partial<Record<ShowStatus, string>> = {
  OLD: 'régi műsor',
  LEGEND: 'legendás műsor',
  PLANNED: 'tervezett műsor',
};

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
}

/** A modal for finding a show by name among everything the station has or had, to star it. */
export function SearchDialog({ open, onClose }: SearchDialogProps) {
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));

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
      slotProps={{ paper: { 'aria-label': 'Műsorok keresése', sx: { height: { sm: '70vh' } } } }}
    >
      {/* Inside the dialog, so that each opening starts from an empty phrase. */}
      <Search onClose={onClose} />
    </Dialog>
  );
}

function Search({ onClose }: { onClose: () => void }) {
  const [phrase, setPhrase] = useState('');
  const shows = useQuery({
    queryKey: ['shows'],
    queryFn: ({ signal }) => getShows(signal),
    // The catalogue changes a few times a year.
    staleTime: 60 * 60 * 1000,
  });
  const hits = useMemo(() => searchShows(shows.data ?? [], phrase), [shows.data, phrase]);

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 2, pr: 1, py: 1 }}>
        <SearchRoundedIcon color="action" />
        <InputBase
          autoFocus
          fullWidth
          placeholder="Search"
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
          inputProps={{
            'aria-label': 'Keresés a műsorok között',
            autoComplete: 'off',
            autoCapitalize: 'off',
            spellCheck: false,
            enterKeyHint: 'search',
          }}
        />
        <IconButton aria-label="Bezárás" onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </Box>
      <Divider />
      <DialogContent sx={{ p: 0 }}>
        {shows.isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress aria-label="Betöltés" />
          </Box>
        ) : shows.isError ? (
          <Alert
            severity="error"
            sx={{ m: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void shows.refetch()}>
                Újra
              </Button>
            }
          >
            Nem sikerült betölteni a műsorokat.
          </Alert>
        ) : hits.length > 0 ? (
          <Hits shows={hits} />
        ) : (
          <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
            {phrase.trim() === '' ? 'Írd be egy műsor nevét.' : 'Nincs találat.'}
          </Typography>
        )}
      </DialogContent>
    </>
  );
}

function Hits({ shows }: { shows: Show[] }) {
  const favorites = useFavorites();
  const favoriteIds = useMemo(() => new Set(favorites.map((show) => show.id)), [favorites]);

  return (
    <List disablePadding aria-label="Találatok">
      {shows.map((show) => {
        const note = show.status ? STATUS_NOTE[show.status] : undefined;
        return (
          <ListItem
            key={show.id}
            // Room for the star, so nothing in the row sits under its touch area.
            sx={{ pr: 9 }}
            secondaryAction={
              <FavoriteButton
                show={show}
                isFavorite={favoriteIds.has(show.id)}
                onToggle={toggleFavorite}
              />
            }
          >
            <ListItemText
              primary={show.name}
              secondary={[note, show.description].filter(Boolean).join(' · ')}
              slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
            />
            {show.type && (
              <Chip
                label={TYPE_LABEL[show.type]}
                size="small"
                variant="outlined"
                sx={{ ml: 1, display: { xs: 'none', sm: 'inline-flex' } }}
              />
            )}
          </ListItem>
        );
      })}
    </List>
  );
}
