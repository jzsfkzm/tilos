import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import IconButton from '@mui/material/IconButton';
import type { FavoriteShow } from '../favorites/favorites';
import { useMessages } from '../i18n/language';

interface FavoriteButtonProps {
  show: FavoriteShow;
  isFavorite: boolean;
  onToggle: (show: FavoriteShow) => void;
  edge?: 'start' | 'end' | false;
  size?: 'small' | 'medium' | 'large';
}

/** The star that marks a show as a favorite. Meant for the end of a list row. */
export function FavoriteButton({
  show,
  isFavorite,
  onToggle,
  edge = 'end',
  size = 'large',
}: FavoriteButtonProps) {
  const t = useMessages();
  return (
    <IconButton
      edge={edge}
      size={size}
      aria-label={t.favoriteShow(show.name)}
      aria-pressed={isFavorite}
      color={isFavorite ? 'primary' : 'default'}
      onClick={() => onToggle(show)}
    >
      {isFavorite ? <StarRoundedIcon /> : <StarBorderRoundedIcon />}
    </IconButton>
  );
}
