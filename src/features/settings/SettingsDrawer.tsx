import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import SettingsBrightnessRoundedIcon from '@mui/icons-material/SettingsBrightnessRounded';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Tooltip from '@mui/material/Tooltip';
import { useColorScheme } from '@mui/material/styles';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useFavorites } from '../../favorites/favorites';
import { usePlaylist } from '../../playlist/playlist';
import { setAutoFavoritesEnabled, useAutoFavorites } from '../../playlist/autoFavorites';
import { useLiveStreamId } from '../../player/liveStreams';
import { playbackSpeedStore, usePlaybackSpeed } from '../../player/playbackSpeed';
import { usePositions } from '../../player/positions';
import { usePlayer } from '../../player/usePlayer';
import { applySettings, decodeSettings, exportSettings, type Mode } from './portableSettings';
import { languageStore, useLanguage, useMessages } from '../../i18n/language';
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../../i18n/messages';
import { StatusHistory } from '../status/StatusHistory';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** The settings, sliding in from the side the logo is on: the language and light or dark. */
export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const t = useMessages();
  const language = useLanguage();
  const playbackSpeed = usePlaybackSpeed();
  const autoFavorites = useAutoFavorites();
  const [autoFavoritesInfoOpen, setAutoFavoritesInfoOpen] = useState(false);
  // MUI keeps the mode itself, in localStorage under "mui-mode".
  const { mode, setMode } = useColorScheme();
  const modes: [Mode, string, ReactNode][] = [
    ['light', t.modeLight, <LightModeRoundedIcon key="icon" />],
    ['dark', t.modeDark, <DarkModeRoundedIcon key="icon" />],
    ['system', t.modeSystem, <SettingsBrightnessRoundedIcon key="icon" />],
  ];

  return (
    <Drawer
      anchor="left"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': t.settings,
          sx: { width: 300, maxWidth: '85vw', p: 2, pt: 'calc(12px + env(safe-area-inset-top))' },
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6" component="h2">
          {t.settings}
        </Typography>
        <IconButton edge="end" aria-label={t.close} onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </Box>

      <SectionLabel id="settings-language">{t.language}</SectionLabel>
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        aria-labelledby="settings-language"
        value={language}
        // Pressing the one already chosen reports null; there is always a language.
        onChange={(_, next: Language | null) => next && languageStore.set(next)}
      >
        {LANGUAGES.map((code) => (
          // Each name is in its own language, whatever the interface is in.
          <ToggleButton key={code} value={code} lang={code} sx={{ textTransform: 'none' }}>
            {LANGUAGE_NAMES[code]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <SectionLabel id="settings-mode">{t.mode}</SectionLabel>
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        aria-labelledby="settings-mode"
        value={mode ?? 'system'}
        onChange={(_, next: Mode | null) => next && setMode(next)}
      >
        {modes.map(([value, label, icon]) => (
          // Icon over label. Three share the drawer's width, so the labels are set a
          // little smaller to stay on one line each.
          <ToggleButton
            key={value}
            value={value}
            sx={{
              flexDirection: 'column',
              gap: 0.5,
              px: 0.5,
              textTransform: 'none',
              fontSize: '0.8125rem',
              whiteSpace: 'nowrap',
            }}
          >
            {icon}
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <SectionLabel id="settings-speed">{t.playbackSpeed}</SectionLabel>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <IconButton
          aria-label={t.decreaseSpeed}
          disabled={playbackSpeed <= 0.5}
          onClick={() => playbackSpeedStore.set((Math.round(playbackSpeed * 10) - 1) / 10)}
        >
          <RemoveIcon />
        </IconButton>
        <Button
          aria-label={t.cycleSpeed(playbackSpeed)}
          onClick={() =>
            playbackSpeedStore.set([0.5, 1, 1.5, 2].find((speed) => speed > playbackSpeed) ?? 0.5)
          }
        >
          {playbackSpeed}×
        </Button>
        <IconButton
          aria-label={t.increaseSpeed}
          disabled={playbackSpeed >= 2}
          onClick={() => playbackSpeedStore.set((Math.round(playbackSpeed * 10) + 1) / 10)}
        >
          <AddIcon />
        </IconButton>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mt: 2 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={autoFavorites.enabled}
              onChange={(event) => setAutoFavoritesEnabled(event.target.checked)}
            />
          }
          label={t.autoAddFavorites}
        />
        <ClickAwayListener onClickAway={() => setAutoFavoritesInfoOpen(false)}>
          <Tooltip
            title={t.autoAddFavoritesInfo}
            arrow
            open={autoFavoritesInfoOpen}
            onClose={() => setAutoFavoritesInfoOpen(false)}
            disableFocusListener
            disableHoverListener
            disableTouchListener
          >
            <IconButton
              aria-label={t.autoAddFavoritesInfoLabel}
              aria-expanded={autoFavoritesInfoOpen}
              onClick={() => setAutoFavoritesInfoOpen((value) => !value)}
              size="small"
            >
              <InfoOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </ClickAwayListener>
      </Box>
      {open && <PortableSettings mode={mode ?? 'system'} setMode={setMode} />}
      <SectionLabel id="settings-status">{t.statusHistory}</SectionLabel>
      {open && <StatusHistory />}
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ mt: 'auto', pt: 3, pb: 'env(safe-area-inset-bottom)', textAlign: 'center' }}
      >
        {typeof __APP_VERSION__ === 'undefined' ? 'development' : __APP_VERSION__}
      </Typography>
    </Drawer>
  );
}

/** The name of a group of settings, which the group is labelled by. */
function SectionLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Typography
      id={id}
      variant="body2"
      color="text.secondary"
      sx={{ mt: 3, mb: 1, '&:first-of-type': { mt: 0 } }}
    >
      {children}
    </Typography>
  );
}

function PortableSettings({ mode, setMode }: { mode: Mode; setMode: (mode: Mode) => void }) {
  const t = useMessages();
  const player = usePlayer();
  // Subscribe so the export reflects changes while the drawer is open.
  useLanguage();
  useFavorites();
  usePlaylist();
  useLiveStreamId();
  usePlaybackSpeed();
  usePositions();
  const [input, setInput] = useState<string | null>(null);
  const [message, setMessage] = useState<'copied' | 'imported' | 'invalid' | null>(null);
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  useEffect(() => {
    player.rememberPosition();
  }, [player]);
  const value = input ?? exportSettings(mode);

  const importValue = () => {
    const settings = decodeSettings(value);
    if (!settings) {
      setMessage('invalid');
      return;
    }
    applySettings(settings);
    setMode(settings.mode);
    const track = player.getState().track;
    if (track?.kind === 'episode') player.seek(settings.positions[track.episode.key]?.seconds ?? 0);
    setInput(null);
    setMessage('imported');
  };

  const copy = async () => {
    if (input === null) player.rememberPosition();
    const text = input ?? exportSettings(mode);
    field.current?.focus();
    field.current?.select();
    try {
      await navigator.clipboard.writeText(text);
      setMessage('copied');
    } catch {
      // The selected text can still be copied using the browser's normal controls.
    }
  };

  return (
    <>
      <SectionLabel id="settings-portable">{t.portableSettings}</SectionLabel>
      <TextField
        fullWidth
        multiline
        minRows={3}
        maxRows={6}
        size="small"
        inputRef={field}
        value={value}
        slotProps={{ htmlInput: { 'aria-labelledby': 'settings-portable' } }}
        helperText={
          message === 'invalid'
            ? t.invalidSettings
            : message === 'imported'
              ? t.settingsImported
              : message === 'copied'
                ? t.settingsCopied
                : t.portableHint
        }
        error={message === 'invalid'}
        onChange={(event) => {
          setInput(event.target.value);
          setMessage(null);
        }}
      />
      <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
        <Button onClick={() => void copy()}>{t.copySettings}</Button>
        <Button onClick={importValue} disabled={input === null}>
          {t.importSettings}
        </Button>
      </Box>
    </>
  );
}
