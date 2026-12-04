import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InstallMobileRoundedIcon from '@mui/icons-material/InstallMobileRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import IconButton from '@mui/material/IconButton';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { useColorScheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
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
  const modes: [Mode, string][] = [
    ['light', t.modeLight],
    ['dark', t.modeDark],
    ['system', t.modeSystem],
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

      <FormControl>
        <FormLabel id="settings-language">{t.language}</FormLabel>
        <RadioGroup
          aria-labelledby="settings-language"
          value={language}
          onChange={(_, value) => languageStore.set(value as Language)}
        >
          {LANGUAGES.map((code) => (
            <FormControlLabel
              key={code}
              value={code}
              control={<Radio />}
              label={LANGUAGE_NAMES[code]}
              // Each name is in its own language, whatever the interface is in.
              lang={code}
            />
          ))}
        </RadioGroup>
      </FormControl>

      <FormControl sx={{ mt: 3 }}>
        <FormLabel id="settings-mode">{t.mode}</FormLabel>
        <RadioGroup
          aria-labelledby="settings-mode"
          value={mode ?? 'system'}
          onChange={(_, value) => setMode(value as Mode)}
        >
          {modes.map(([value, label]) => (
            <FormControlLabel key={value} value={value} control={<Radio />} label={label} />
          ))}
        </RadioGroup>
      </FormControl>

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
