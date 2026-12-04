import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '../lib/persistentStore';

interface LiveStreamSpec {
  id: string;
  /** Shown in the quality menu. */
  label: string;
  /** Shown where space is tight. */
  shortLabel: string;
  url: string;
  /** Set for formats some browsers cannot play, so the menu can leave them out. */
  mimeType?: string;
}

/** The live streams stream.tilos.hu serves, best quality first. */
export const LIVE_STREAMS = [
  {
    id: 'mp3-256',
    label: 'MP3 · 256 kbps',
    shortLabel: '256 kbps',
    url: 'https://stream.tilos.hu/tilos',
  },
  {
    id: 'mp3-128',
    label: 'MP3 · 128 kbps',
    shortLabel: '128 kbps',
    url: 'https://stream.tilos.hu/tilos_128.mp3',
  },
  {
    id: 'mp3-32',
    label: 'MP3 · 32 kbps',
    shortLabel: '32 kbps',
    url: 'https://stream.tilos.hu/tilos_32.mp3',
  },
  {
    id: 'opus',
    label: 'Opus',
    shortLabel: 'Opus',
    url: 'https://stream.tilos.hu/tilos.opus',
    mimeType: 'audio/ogg; codecs="opus"',
  },
] as const satisfies readonly LiveStreamSpec[];

export type LiveStreamId = (typeof LIVE_STREAMS)[number]['id'];

export type LiveStream = LiveStreamSpec & { id: LiveStreamId };

/** What live plays at until the listener picks another quality. */
export const DEFAULT_LIVE_STREAM_ID: LiveStreamId = 'mp3-128';

export function isLiveStreamId(value: unknown): value is LiveStreamId {
  return LIVE_STREAMS.some((stream) => stream.id === value);
}

/** The listener's chosen live quality, remembered across visits. */
export const liveStreamStore = createPersistentStore<LiveStreamId>(
  'tilos.liveStream.v1',
  DEFAULT_LIVE_STREAM_ID,
  (stored) => (isLiveStreamId(stored) ? stored : DEFAULT_LIVE_STREAM_ID),
);

export function liveStreamById(id: LiveStreamId): LiveStream {
  return LIVE_STREAMS.find((stream) => stream.id === id) ?? LIVE_STREAMS[0];
}

/** The streams this browser can play. MP3 is assumed everywhere; the rest are probed. */
export function playableLiveStreams(): LiveStream[] {
  const probe = document.createElement('audio');
  return LIVE_STREAMS.filter(
    (stream: LiveStreamSpec) => !stream.mimeType || probe.canPlayType(stream.mimeType) !== '',
  );
}

export function useLiveStreamId(): LiveStreamId {
  return useSyncExternalStore(liveStreamStore.subscribe, liveStreamStore.get);
}
