/**
 * An <audio> element with simulated playback, since jsdom implements none of it.
 * play() and pause() behave as a browser's do as far as the player can tell. Everything
 * else in a real element's life (sound starting, time passing, a failed load) is driven
 * by the test through the methods below.
 */
export interface FakeAudio {
  element: HTMLAudioElement;
  /** The element's own play, pause and load, for asserting on calls. */
  play: jest.Mock<Promise<void>, []>;
  pause: jest.Mock<void, []>;
  load: jest.Mock<void, []>;
  /** Enough has loaded and sound is coming out. */
  startPlaying: () => void;
  /** Playback is stuck waiting for more data. */
  stall: () => void;
  /** Playback has reached this position. */
  advanceTo: (seconds: number) => void;
  /** The length of what is loaded becomes known; Infinity for a live stream. */
  reportDuration: (seconds: number) => void;
  /** The recording has played to its end. */
  finish: () => void;
  /** The source could not be loaded. */
  fail: () => void;
}

export function createFakeAudio(): FakeAudio {
  const element = document.createElement('audio');
  let paused = true;
  let currentTime = 0;
  let duration = NaN;

  Object.defineProperties(element, {
    paused: { get: () => paused },
    duration: { get: () => duration },
    currentTime: {
      get: () => currentTime,
      set: (seconds: number) => {
        currentTime = seconds;
      },
    },
  });

  const emit = (type: string) => element.dispatchEvent(new Event(type));

  const play = jest.fn(() => {
    paused = false;
    emit('play');
    return Promise.resolve();
  });
  const pause = jest.fn(() => {
    if (paused) return;
    paused = true;
    emit('pause');
  });
  const load = jest.fn(() => {
    paused = true;
    currentTime = 0;
    duration = NaN;
  });
  Object.assign(element, { play, pause, load });

  return {
    element,
    play,
    pause,
    load,
    startPlaying: () => emit('playing'),
    stall: () => emit('waiting'),
    advanceTo: (seconds) => {
      currentTime = seconds;
      emit('timeupdate');
    },
    reportDuration: (seconds) => {
      duration = seconds;
      emit('durationchange');
    },
    finish: () => emit('ended'),
    fail: () => emit('error'),
  };
}
