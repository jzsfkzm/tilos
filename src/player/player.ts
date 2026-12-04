import type { Episode } from '../api/types';
import type { PersistentStore } from '../lib/persistentStore';
import { liveStreamById, type LiveStreamId } from './liveStreams';

export type Track = { kind: 'live' } | { kind: 'episode'; episode: Episode; url: string };

/** `loading` covers both the first buffering and any later stall while playback is wanted. */
export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface PlayerState {
  track: Track | null;
  status: PlayerStatus;
}

export interface PlayerProgress {
  currentTime: number;
  /** Seconds, or null for live and until the recording's length is known. */
  duration: number | null;
}

export const SKIP_BACK_SECONDS = 10;
export const SKIP_FORWARD_SECONDS = 30;

const LIVE: Track = { kind: 'live' };

/**
 * Plays one thing at a time, an archived episode or the live stream, through a single
 * audio element. It lives outside React so the element's event stream is handled in one
 * place; components read it with useSyncExternalStore (see usePlayer.ts).
 *
 * State and progress are separate subscriptions because progress changes several times a
 * second and only the seek bar cares.
 */
export class Player {
  private readonly audio: HTMLAudioElement;
  private readonly liveStream: PersistentStore<LiveStreamId>;
  private state: PlayerState = { track: null, status: 'idle' };
  private progress: PlayerProgress = { currentTime: 0, duration: null };
  private readonly stateListeners = new Set<() => void>();
  private readonly progressListeners = new Set<() => void>();

  constructor(audio: HTMLAudioElement, liveStream: PersistentStore<LiveStreamId>) {
    this.audio = audio;
    this.liveStream = liveStream;

    audio.addEventListener('play', this.onPlay);
    audio.addEventListener('playing', this.onPlaying);
    audio.addEventListener('waiting', this.onWaiting);
    audio.addEventListener('pause', this.onPause);
    audio.addEventListener('ended', this.onEnded);
    audio.addEventListener('error', this.onError);
    audio.addEventListener('timeupdate', this.onTimeUpdate);
    audio.addEventListener('durationchange', this.onDurationChange);

    liveStream.subscribe(this.onLiveStreamChange);
    this.registerMediaKeys();
  }

  readonly getState = (): PlayerState => this.state;

  readonly subscribeState = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  readonly getProgress = (): PlayerProgress => this.progress;

  readonly subscribeProgress = (listener: () => void): (() => void) => {
    this.progressListeners.add(listener);
    return () => this.progressListeners.delete(listener);
  };

  /** Starts the episode, or resumes it if it is the current one. Does nothing without a recording. */
  readonly playEpisode = (episode: Episode): void => {
    if (!episode.audioUrl) return;
    const { track } = this.state;
    if (track?.kind === 'episode' && track.episode.key === episode.key) {
      if (!this.isActive()) this.resume();
      return;
    }
    this.load({ kind: 'episode', episode, url: episode.audioUrl });
  };

  /** Starts the live stream at the listener's chosen quality, unless it is already going. */
  readonly playLive = (): void => {
    if (this.state.track?.kind === 'live' && this.isActive()) return;
    this.load(LIVE);
  };

  /** Pauses or resumes whatever is current. */
  readonly toggle = (): void => {
    if (!this.state.track) return;
    if (this.isActive()) this.pause();
    else this.resume();
  };

  /** Moves to a position in the current episode. Live cannot be seeked. */
  readonly seek = (seconds: number): void => {
    if (this.state.track?.kind !== 'episode') return;
    const target = Math.min(Math.max(seconds, 0), this.progress.duration ?? Infinity);
    this.audio.currentTime = target;
    // Shown at once; the element confirms with a timeupdate when the seek lands.
    this.setProgress({ ...this.progress, currentTime: target });
  };

  /** Jumps forward (positive) or back (negative) by a number of seconds. */
  readonly skip = (deltaSeconds: number): void => {
    this.seek(this.audio.currentTime + deltaSeconds);
  };

  private isActive(): boolean {
    return this.state.status === 'loading' || this.state.status === 'playing';
  }

  private load(track: Track, startAt = 0): void {
    this.setProgress({ currentTime: startAt, duration: null });
    this.setState({ track, status: 'loading' });
    this.audio.src = track.kind === 'live' ? liveStreamById(this.liveStream.get()).url : track.url;
    if (startAt > 0) this.audio.currentTime = startAt;
    this.describeToMediaSession(track);
    this.startPlayback();
  }

  private startPlayback(): void {
    this.audio.play().catch((error: unknown) => {
      // The browser refused to start without a user gesture: leave it paused so the
      // listener can press play. Load failures arrive as an error event instead, and an
      // AbortError only means a newer load or pause took over.
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.setStatus('paused');
      }
    });
  }

  private pause(): void {
    this.audio.pause();
    if (this.state.track?.kind === 'live') {
      // Drop the connection. A paused live stream would only hold a slot on the server
      // and buffer audio that is stale by the time it resumes.
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.setStatus('paused');
  }

  private resume(): void {
    const { track, status } = this.state;
    if (!track) return;
    if (track.kind === 'live') this.load(track);
    else if (status === 'error') this.load(track, this.progress.currentTime);
    else this.startPlayback();
  }

  private readonly onPlay = (): void => {
    if (this.state.track && this.state.status !== 'playing') this.setStatus('loading');
  };

  private readonly onPlaying = (): void => {
    if (this.state.track) this.setStatus('playing');
  };

  private readonly onWaiting = (): void => {
    if (this.state.track && !this.audio.paused) this.setStatus('loading');
  };

  private readonly onPause = (): void => {
    // A pause event can still be in flight from the track just replaced; the element's
    // own flag says whether it applies to what is loaded now.
    if (this.state.track && this.audio.paused && this.state.status !== 'error') {
      this.setStatus('paused');
    }
  };

  private readonly onEnded = (): void => {
    if (this.state.track) this.setStatus('paused');
  };

  private readonly onError = (): void => {
    // Unloading the live stream on pause leaves no source; that is not a failure.
    if (this.state.track && this.audio.hasAttribute('src')) this.setStatus('error');
  };

  private readonly onTimeUpdate = (): void => {
    this.setProgress({ ...this.progress, currentTime: this.audio.currentTime });
  };

  private readonly onDurationChange = (): void => {
    const { duration } = this.audio;
    this.setProgress({ ...this.progress, duration: Number.isFinite(duration) ? duration : null });
  };

  private readonly onLiveStreamChange = (): void => {
    if (this.state.track?.kind === 'live' && this.isActive()) this.load(LIVE);
  };

  private setStatus(status: PlayerStatus): void {
    if (status !== this.state.status) this.setState({ ...this.state, status });
  }

  private setState(state: PlayerState): void {
    this.state = state;
    this.stateListeners.forEach((listener) => listener());
  }

  private setProgress(progress: PlayerProgress): void {
    this.progress = progress;
    this.progressListeners.forEach((listener) => listener());
  }

  /** Lets keyboard media keys and the OS "now playing" controls drive the player. */
  private registerMediaKeys(): void {
    if (!('mediaSession' in navigator)) return;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => !this.isActive() && this.resume()],
      ['pause', () => this.isActive() && this.pause()],
      ['seekbackward', (details) => this.skip(-(details.seekOffset ?? SKIP_BACK_SECONDS))],
      ['seekforward', (details) => this.skip(details.seekOffset ?? SKIP_FORWARD_SECONDS)],
      ['seekto', (details) => details.seekTime != null && this.seek(details.seekTime)],
    ];
    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // This browser does not offer the action.
      }
    }
  }

  private describeToMediaSession(track: Track): void {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata =
      track.kind === 'live'
        ? new MediaMetadata({ title: 'Élő adás', artist: 'Tilos Rádió' })
        : new MediaMetadata({
            title: track.episode.title ?? track.episode.show.name,
            artist: track.episode.show.name,
            album: 'Tilos Rádió',
          });
  }
}
