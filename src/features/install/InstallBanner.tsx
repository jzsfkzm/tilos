import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InstallMobileRoundedIcon from '@mui/icons-material/InstallMobileRounded';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useMessages } from '../../i18n/language';
import {
  install,
  installDismissedStore,
  useInstallDismissed,
  useInstallOffer,
} from './installOffer';

/**
 * Suggests putting the app on the home screen. Only on phones and tablets, only while it
 * can be done and is not done yet, and only until the listener closes it.
 */
export function InstallBanner() {
  const t = useMessages();
  const offer = useInstallOffer();
  const isDismissed = useInstallDismissed();
  const isTouchDevice = useMediaQuery('(pointer: coarse)');
  if (!offer || isDismissed || !isTouchDevice) return null;

  return (
    <Paper
      square
      elevation={0}
      role="region"
      aria-label={t.install}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        pl: 2,
        pr: 0.5,
        py: 0.5,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <InstallMobileRoundedIcon color="primary" />
      <Typography variant="body2" sx={{ flex: 1, py: 0.5 }}>
        {offer === 'prompt' ? t.installSuggestion : t.installManually}
      </Typography>
      {offer === 'prompt' && (
        <Button size="small" variant="contained" disableElevation onClick={() => void install()}>
          {t.install}
        </Button>
      )}
      <IconButton aria-label={t.close} onClick={() => installDismissedStore.set(true)}>
        <CloseRoundedIcon />
      </IconButton>
    </Paper>
  );
}
