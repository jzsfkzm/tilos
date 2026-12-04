import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import InstallMobileRoundedIcon from '@mui/icons-material/InstallMobileRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import SettingsBrightnessRoundedIcon from '@mui/icons-material/SettingsBrightnessRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import { useColorScheme } from '@mui/material/styles';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { languageStore, useLanguage, useMessages } from '../../i18n/language';
import { install, useInstallOffer } from '../install/installOffer';
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../../i18n/messages';

type Mode = 'light' | 'dark' | 'system';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** The settings, sliding in from the side the logo is on: the language and light or dark. */
export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const t = useMessages();
  const language = useLanguage();
  // MUI keeps the mode itself, in localStorage under "mui-mode".
  const { mode, setMode } = useColorScheme();
  const installOffer = useInstallOffer();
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
          // Icon over label, and the label free to wrap: three share the drawer's width,
          // and "Rendszer szerinti" does not fit a third of it on one line.
          <ToggleButton
            key={value}
            value={value}
            sx={{
              flexDirection: 'column',
              gap: 0.5,
              px: 0.5,
              textTransform: 'none',
              lineHeight: 1.2,
            }}
          >
            {icon}
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      {/* Here for as long as it can be installed, also after the banner has been closed. */}
      {installOffer === 'prompt' && (
        <Button
          variant="outlined"
          startIcon={<InstallMobileRoundedIcon />}
          onClick={() => void install()}
          sx={{ mt: 3, textTransform: 'none' }}
        >
          {t.installOnHomeScreen}
        </Button>
      )}
      {installOffer === 'manual' && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
          {t.installManually}
        </Typography>
      )}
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
