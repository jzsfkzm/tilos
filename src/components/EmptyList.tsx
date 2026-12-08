import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { useMessages } from '../i18n/language';
import { navigateTo, VIEW_PATH } from '../view';

export function EmptyList({ message, hint }: { message: string; hint: string }) {
  const t = useMessages();
  return (
    <Box sx={{ p: 4, textAlign: 'center' }}>
      <Typography sx={{ fontWeight: 600 }}>{message}</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        {hint}
      </Typography>
      <Button
        component="a"
        href={VIEW_PATH.feed}
        sx={{ mt: 2 }}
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
          navigateTo('feed');
        }}
      >
        {t.browseBroadcasts}
      </Button>
    </Box>
  );
}
