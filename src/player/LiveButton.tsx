import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import SensorsRoundedIcon from '@mui/icons-material/SensorsRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonGroup from '@mui/material/ButtonGroup';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useState } from 'react';
import { useMessages } from '../i18n/language';
import {
  liveStreamById,
  liveStreamStore,
  playableLiveStreams,
  useLiveStreamId,
} from './liveStreams';
import { usePlayer } from './usePlayer';

/** Tunes in to the live stream, with a menu beside it for choosing the stream quality. */
export function LiveButton() {
  const t = useMessages();
  const player = usePlayer();
  const current = liveStreamById(useLiveStreamId());
  const [streams] = useState(playableLiveStreams);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const isMenuOpen = menuAnchor !== null;

  return (
    <>
      <ButtonGroup variant="contained" disableElevation>
        <Button
          startIcon={<SensorsRoundedIcon />}
          onClick={player.playLive}
          sx={{ px: { xs: 1.5, sm: 2 } }}
        >
          {t.live}
        </Button>
        <Button
          aria-label={`${t.liveQuality}: ${current.label}`}
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          onClick={(event) => setMenuAnchor(event.currentTarget)}
          sx={{ px: 1 }}
        >
          {/* On a phone there is only room for the arrow; the label is in the menu. */}
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, pl: 0.5 }}>
            {current.shortLabel}
          </Box>
          <ArrowDropDownIcon />
        </Button>
      </ButtonGroup>
      <Menu
        anchorEl={menuAnchor}
        open={isMenuOpen}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { 'aria-label': t.liveQuality } }}
      >
        {streams.map((stream) => (
          <MenuItem
            key={stream.id}
            role="menuitemradio"
            aria-checked={stream.id === current.id}
            selected={stream.id === current.id}
            onClick={() => {
              liveStreamStore.set(stream.id);
              setMenuAnchor(null);
            }}
          >
            {stream.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
