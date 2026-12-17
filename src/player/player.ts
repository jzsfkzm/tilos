import { clearFinished, markFinished } from './finished';
import type { Episode } from '../api/types';
import { currentMessages } from '../i18n/language';
import type { PersistentStore } from '../lib/persistentStore';
import type { LastPlayed } from './lastPlayed';
import type { PlaybackSpeed } from './playbackSpeed';
import { liveStreamById, type LiveStreamId } from './liveStreams';
import { withoutPosition, withPosition, type Positions } from './positions';

export type Track = { kind: 'live' } | { kind: 'episode'; episode: Episode; url: string };

/**
 * `loading` covers both the first buffering and any later stall while playback is wanted.
 * `blocked` is paused against the listener's wish: the browser refused to start sound
 * without a click or key press, and the player is waiting for one.
 */
export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'blocked' | 'error';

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

/** During playback the position is saved this often; on pause or a change of track, at once. */
const SAVE_EVERY_SECONDS = 5;

/** An episode left this early is not worth resuming, so it starts from the top next time. */
const MIN_RESUME_SECONDS = 5;

/** Where the player keeps what has to outlive the page. */
export interface PlayerStores {
  liveStream: PersistentStore<LiveStreamId>;
  playbackSpeed: PersistentStore<PlaybackSpeed>;
  positions: PersistentStore<Positions>;
  lastPlayed: PersistentStore<LastPlayed | null>;
}

const LIVE: Track = { kind: 'live' };

/**
 * Plays one thing at a time, an archived episode or the live stream, through a single
 * audio element. It lives outside React so the element's event stream is handled in one
 * place; components read it with useSyncExternalStore (see usePlayer.ts).
 *
 * State and progress are separate subscriptions because progress changes several times a
 * second and only the seek bar cares.
 *
 * It remembers how far the listener got in each episode, so going back to one, in this
 * visit or a later one, carries on from there. It also remembers what was loaded, so the
 * next page load can put it back (see `restore`).
 */
export class Player {
  private readonly audio: HTMLAudioElement;
  private readonly liveStream: PersistentStore<LiveStreamId>;
  private readonly playbackSpeed: PersistentStore<PlaybackSpeed>;
  private readonly positions: PersistentStore<Positions>;
  private readonly lastPlayed: PersistentStore<LastPlayed | null>;
  private state: PlayerState = { track: null, status: 'idle' };
  private progress: PlayerProgress = { currentTime: 0, duration: null };
  private readonly stateListeners = new Set<() => void>();
  private readonly progressListeners = new Set<() => void>();
  private readonly endedListeners = new Set<(episode: Episode) => void>();
  /** The playback second at which the current episode's position was last saved. */
  private lastSavedSecond = 0;
  /** Where the recording being loaded should start, until the element is known to be there. */
  private pendingStart: number | null = null;
  private readonly disposal = new AbortController();
  /** Set while blocked: the listeners for the gesture that will let playback start. */
  private gestureWait: AbortController | null = null;

  constructor(audio: HTMLAudioElement, stores: PlayerStores) {
    this.audio = audio;
    this.liveStream = stores.liveStream;
    this.playbackSpeed = stores.playbackSpeed;
    this.positions = stores.positions;
    this.lastPlayed = stores.lastPlayed;

    const { signal } = this.disposal;
    audio.addEventListener('play', this.onPlay, { signal });
    audio.addEventListener('playing', this.onPlaying, { signal });
    audio.addEventListener('waiting', this.onWaiting, { signal });
    audio.addEventListener('pause', this.onPause, { signal });
    audio.addEventListener('ended', this.onEnded, { signal });
    audio.addEventListener('error', this.onError, { signal });
    audio.addEventListener('timeupdate', this.onTimeUpdate, { signal });
    audio.addEventListener('durationchange', this.onDurationChange, { signal });
    audio.addEventListener('loadedmetadata', this.onLoadedMetadata, { signal });

    signal.addEventListener('abort', this.liveStream.subscribe(this.onLiveStreamChange));
    signal.addEventListener('abort', this.playbackSpeed.subscribe(this.onPlaybackSpeedChange));
    this.registerMediaKeys();
  }

  /**
   * Stops listening to the element and the stores. The app's one player lives as long as
   * the page; this is for a player being discarded, which would otherwise go on reacting
   * to shared storage and writing to it.
   */
  readonly dispose = (): void => {
    this.disposal.abort();
    this.gestureWait?.abort();
  };

  readonly getState = (): PlayerState => this.state;

  readonly subscribeState = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  readonly subscribeEnded = (listener: (episode: Episode) => void): (() => void) => {
    this.endedListeners.add(listener);
    return () => this.endedListeners.delete(listener);
  };

  readonly getProgress = (): PlayerProgress => this.progress;

  readonly subscribeProgress = (listener: () => void): (() => void) => {
    this.progressListeners.add(listener);
    return () => this.progressListeners.delete(listener);
  };

  /**
   * Starts the episode where the listener last left it, or resumes it if it is the current
   * one. Does nothing without a recording.
   */
  readonly playEpisode = (episode: Episode): void => {
    if (!episode.audioUrl) return;
    const { track } = this.state;
    if (track?.kind === 'episode' && track.episode.key === episode.key) {
      if (!this.isActive()) this.resume();
      return;
    }
    const startAt = this.positions.get()[episode.key]?.seconds ?? 0;
    this.load({ kind: 'episode', episode, url: episode.audioUrl }, startAt);
  };

  /**
   * Puts back what was loaded when the page was last open: the same episode, paused where
   * it was left, or the live stream. Nothing is fetched until it is played.
   *
   * With `resume`, playback also starts again if the listener had it playing. Browsers
   * usually refuse to start sound on a page nobody has clicked yet, a reloaded one
   * included; the player is then `blocked` and starts on the first click or key press.
   */
  readonly restore = ({ resume }: { resume: boolean }): void => {
    const last = this.lastPlayed.get();
    if (!last || this.state.track) return;
    const { track } = last;
    const startAt =
      track.kind === 'episode' ? (this.positions.get()[track.episode.key]?.seconds ?? 0) : 0;
    this.setProgress({ currentTime: startAt, duration: null });
    this.setState({ track, status: 'paused' });
    this.syncPlaybackSpeed(track);
    if (resume && last.playing) this.resume();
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
    if (this.pendingStart !== null) this.pendingStart = target;
    // Shown at once; the element confirms with a timeupdate when the seek lands.
    this.setProgress({ ...this.progress, currentTime: target });
  };

  /** Jumps forward (positive) or back (negative) by a number of seconds. */
  readonly skip = (deltaSeconds: number): void => {
    // From the position on show, which is right even for a restored episode that the
    // element has not loaded yet.
    this.seek(this.progress.currentTime + deltaSeconds);
  };

  private isActive(): boolean {
    return this.state.status === 'loading' || this.state.status === 'playing';
  }

  private load(track: Track, startAt = 0): void {
    // Before the element moves on, note where the outgoing episode got to.
    this.rememberPosition();
    this.lastSavedSecond = startAt;
    this.pendingStart = startAt > 0 ? startAt : null;
    this.setProgress({ currentTime: startAt, duration: null });
    this.setState({ track, status: 'loading' });
    this.noteLastPlayed(true);
    this.audio.src = track.kind === 'live' ? liveStreamById(this.liveStream.get()).url : track.url;
    this.syncPlaybackSpeed(track);
    // Set before anything has loaded, this is where playback will begin.
    if (startAt > 0) this.audio.currentTime = startAt;
    this.describeToMediaSession(track);
    this.startPlayback();
  }

  private startPlayback(): void {
    this.audio.play().catch((error: unknown) => {
      // The browser refused to start sound without a user gesture. Load failures arrive
      // as an error event instead, and an AbortError only means a newer load or pause
      // took over.
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.setStatus('blocked');
      }
    });
  }

  /**
   * While blocked, any click or key press is the gesture the browser was waiting for. This
   * listens at the window in the bubble phase, so it runs after the page's own handlers:
   * if the click itself started or changed playback, the player is no longer blocked and
   * the listener has already been removed.
   */
  private awaitGesture(): void {
    this.gestureWait = new AbortController();
    const { signal } = this.gestureWait;
    window.addEventListener('click', this.onGesture, { signal });
    window.addEventListener('keydown', this.onGesture, { signal });
  }

  private readonly onGesture = (): void => {
    if (this.state.status === 'blocked') this.resume();
  };

  private pause(): void {
    this.rememberPosition();
    this.noteLastPlayed(false);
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
    // Live always reconnects. An episode is loaded afresh after a failure, or if it was
    // only restored and the element has never been given it.
    if (track.kind === 'live') this.load(track);
    else if (status === 'error' || !this.audio.hasAttribute('src')) {
      this.load(track, this.progress.currentTime);
    } else {
      if (this.progress.duration !== null && this.audio.currentTime >= this.progress.duration) {
        this.audio.currentTime = 0;
      }
      this.noteLastPlayed(true);
      this.startPlayback();
    }
  }

  /** Records what is loaded and whether the listener wants it playing, for the next page load. */
  private noteLastPlayed(playing: boolean): void {
    const { track } = this.state;
    if (track) this.lastPlayed.set({ track, playing });
  }

  private readonly onPlay = (): void => {
    if (this.state.track && this.state.status !== 'playing') this.setStatus('loading');
  };

  private readonly onPlaying = (): void => {
    this.pendingStart = null;
    const { track } = this.state;
    if (track?.kind === 'episode') clearFinished(track.episode.key);
    if (track) this.setStatus('playing');
  };

  private readonly onWaiting = (): void => {
    if (this.state.track && !this.audio.paused) this.setStatus('loading');
  };

  private readonly onPause = (): void => {
    // A pause event can still be in flight from the track just replaced; the element's
    // own flag says whether it applies to what is loaded now.
    const { track, status } = this.state;
    if (track && this.audio.paused && status !== 'error' && status !== 'blocked') {
      this.setStatus('paused');
    }
  };

  private readonly onEnded = (): void => {
    if (!this.state.track) return;
    this.setStatus('paused');
    const track = this.state.track;
    if (track.kind === 'episode') {
      markFinished(track.episode.key);
      this.positions.set(withoutPosition(this.positions.get(), track.episode.key));
      this.lastSavedSecond = 0;
    }
    this.noteLastPlayed(false);
    if (track.kind === 'episode')
      this.endedListeners.forEach((listener) => listener(track.episode));
  };

  private readonly onError = (): void => {
    // Unloading the live stream on pause leaves no source; that is not a failure.
    if (!this.state.track || !this.audio.hasAttribute('src')) return;
    this.setStatus('error');
    this.noteLastPlayed(false);
  };

  private readonly onTimeUpdate = (): void => {
    // The element may briefly report zero before the pending seek can be applied.
    if (this.pendingStart !== null) return;
    const { currentTime } = this.audio;
    this.setProgress({ ...this.progress, currentTime });
    const { track } = this.state;
    if (track?.kind === 'episode' && this.isActive()) {
      const length = (track.episode.plannedTo - track.episode.plannedFrom) / 1000;
      if (length > 0 && currentTime >= length) {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.onEnded();
        return;
      }
    }
    // Covers steady playback and seeks alike: either way the position has moved on.
    if (Math.abs(currentTime - this.lastSavedSecond) >= SAVE_EVERY_SECONDS) {
      this.rememberPosition();
    }
  };

  private readonly onLoadedMetadata = (): void => {
    const { track } = this.state;
    if (track) this.syncPlaybackSpeed(track);
    const start = this.pendingStart;
    this.pendingStart = null;
    // Browsers keep a position set before loading, but should one drop it, it can be set
    // again now that the recording can be seeked.
    if (start !== null && Math.abs(this.audio.currentTime - start) > 1) {
      this.audio.currentTime = start;
    }
  };

  /**
   * Saves where the current episode is, or forgets it if there is nothing to come back to:
   * it has barely started, or it has played to the end. The player does this by itself as
   * it plays; it is public for the one moment it cannot see, the page closing.
   */
  readonly rememberPosition = (): void => {
    const { track, status } = this.state;
    // While loading or failed, the element's position is not where the listener is. Nor
    // is it while an episode is only restored and the element has not been given it.
    if (track?.kind !== 'episode' || (status !== 'playing' && status !== 'paused')) return;
    if (!this.audio.hasAttribute('src')) return;

    const seconds = this.audio.currentTime;
    const saved = this.positions.get();
    const { key } = track.episode;
    const next =
      seconds >= MIN_RESUME_SECONDS && !this.audio.ended
        ? withPosition(saved, key, seconds, Date.now())
        : withoutPosition(saved, key);
    if (next !== saved) this.positions.set(next);
    this.lastSavedSecond = seconds;
  };

  private readonly onDurationChange = (): void => {
    const { duration } = this.audio;
    const { track } = this.state;
    const length =
      track?.kind === 'episode' ? (track.episode.plannedTo - track.episode.plannedFrom) / 1000 : 0;
    this.setProgress({
      ...this.progress,
      duration: Number.isFinite(duration)
        ? length > 0
          ? Math.min(duration, length)
          : duration
        : null,
    });
  };

  private syncPlaybackSpeed(track: Track): void {
    this.audio.playbackRate = track.kind === 'episode' ? this.playbackSpeed.get() : 1;
  }

  private readonly onPlaybackSpeedChange = (): void => {
    const { track } = this.state;
    if (track) this.syncPlaybackSpeed(track);
  };

  private readonly onLiveStreamChange = (): void => {
    if (this.state.track?.kind === 'live' && this.isActive()) this.load(LIVE);
  };

  private setStatus(status: PlayerStatus): void {
    if (status !== this.state.status) this.setState({ ...this.state, status });
  }

  private setState(state: PlayerState): void {
    const wasBlocked = this.state.status === 'blocked';
    const isBlocked = state.status === 'blocked';
    this.state = state;
    if (isBlocked && !wasBlocked) this.awaitGesture();
    if (wasBlocked && !isBlocked) this.gestureWait?.abort();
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
        ? new MediaMetadata({ title: currentMessages().liveStream, artist: 'Tilos Rádió' })
        : new MediaMetadata({
            title: track.episode.title ?? track.episode.show.name,
            artist: track.episode.show.name,
            album: 'Tilos Rádió',
          });
  }
}
