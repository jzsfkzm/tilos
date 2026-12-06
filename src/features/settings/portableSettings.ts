import { favoritesStore, isFavoriteShow, type FavoriteShow } from '../../favorites/favorites';
import { languageStore } from '../../i18n/language';
import type { Language } from '../../i18n/messages';
import { isLiveStreamId, liveStreamStore, type LiveStreamId } from '../../player/liveStreams';
import {
  DEFAULT_PLAYBACK_SPEED,
  isPlaybackSpeed,
  playbackSpeedStore,
  type PlaybackSpeed,
} from '../../player/playbackSpeed';
import { isSavedPosition, positionsStore, type Positions } from '../../player/positions';
import { isEpisode, playlistStore } from '../../playlist/playlist';
import type { Episode } from '../../api/types';

export type Mode = 'light' | 'dark' | 'system';

export interface PortableSettings {
  version: 1;
  language: Language;
  mode: Mode;
  liveStream: LiveStreamId;
  playbackSpeed: PlaybackSpeed;
  favorites: FavoriteShow[];
  playlist: Episode[];
  positions: Positions;
}

export function exportSettings(mode: Mode): string {
  const settings: PortableSettings = {
    version: 1,
    language: languageStore.get(),
    mode,
    liveStream: liveStreamStore.get(),
    playbackSpeed: playbackSpeedStore.get(),
    favorites: favoritesStore.get(),
    playlist: playlistStore.get(),
    positions: positionsStore.get(),
  };
  const encoded = encodeURIComponent(JSON.stringify(settings)).replace(
    /%([0-9A-F]{2})/g,
    (_, hex: string) => String.fromCharCode(parseInt(hex, 16)),
  );
  return btoa(encoded);
}

export function decodeSettings(value: string): PortableSettings | null {
  try {
    const bytes = atob(value.trim());
    const text = Array.from(
      bytes,
      (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
    ).join('');
    const data: unknown = JSON.parse(decodeURIComponent(text));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const s = data as Record<string, unknown>;
    if (
      s.version !== 1 ||
      (s.language !== 'hu' && s.language !== 'en') ||
      (s.mode !== 'light' && s.mode !== 'dark' && s.mode !== 'system') ||
      !isLiveStreamId(s.liveStream) ||
      (s.playbackSpeed !== undefined && !isPlaybackSpeed(s.playbackSpeed)) ||
      !Array.isArray(s.favorites) ||
      !s.favorites.every(isFavoriteShow) ||
      !Array.isArray(s.playlist) ||
      !s.playlist.every(isEpisode) ||
      !s.positions ||
      typeof s.positions !== 'object' ||
      Array.isArray(s.positions) ||
      !Object.values(s.positions).every(isSavedPosition)
    )
      return null;
    return {
      ...s,
      playbackSpeed: s.playbackSpeed ?? DEFAULT_PLAYBACK_SPEED,
    } as unknown as PortableSettings;
  } catch {
    return null;
  }
}

export function applySettings(settings: PortableSettings): void {
  liveStreamStore.set(settings.liveStream);
  playbackSpeedStore.set(settings.playbackSpeed);
  favoritesStore.set(settings.favorites);
  playlistStore.set(settings.playlist);
  positionsStore.set(settings.positions);
  languageStore.set(settings.language);
}
