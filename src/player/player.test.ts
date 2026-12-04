import { createFakeAudio } from '../test/fakeAudio';
import { budapest, makeEpisode } from '../test/fixtures';
import { liveStreamStore } from './liveStreams';
import { Player } from './player';

const LIVE_256 = 'https://stream.tilos.hu/tilos';
const LIVE_128 = 'https://stream.tilos.hu/tilos_128.mp3';

const manaMana = makeEpisode({ show: 'Mana Mana', from: budapest(3, 15), to: budapest(3, 16, 30) });
const optimal = makeEpisode({ show: 'Optimal', from: budapest(4, 0), to: budapest(4, 3) });

function setup() {
  const audio = createFakeAudio();
  const player = new Player(audio.element, liveStreamStore);
  return { audio, player };
}

test('nothing is loaded to begin with', () => {
  const { player } = setup();

  expect(player.getState()).toEqual({ track: null, status: 'idle' });
  expect(player.getProgress()).toEqual({ currentTime: 0, duration: null });
});

describe('playing an episode', () => {
  test('loads its recording and reports loading until sound starts', () => {
    const { audio, player } = setup();

    player.playEpisode(manaMana);

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(player.getState()).toEqual({
      track: { kind: 'episode', episode: manaMana, url: manaMana.audioUrl },
      status: 'loading',
    });

    audio.startPlaying();

    expect(player.getState().status).toBe('playing');
  });

  test('goes back to loading while playback is stalled', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    audio.stall();
    expect(player.getState().status).toBe('loading');

    audio.startPlaying();
    expect(player.getState().status).toBe('playing');
  });

  test('does nothing for an episode with no recording yet', () => {
    const { audio, player } = setup();
    const unpublished = makeEpisode({ show: 'New', from: 0, to: 1, recorded: false });

    player.playEpisode(unpublished);

    expect(audio.play).not.toHaveBeenCalled();
    expect(player.getState().track).toBeNull();
  });

  test('replaces whatever was playing and starts from the beginning', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();
    audio.reportDuration(5400);
    audio.advanceTo(120);

    player.playEpisode(optimal);

    expect(audio.element.src).toBe(optimal.audioUrl);
    expect(player.getState()).toMatchObject({ track: { episode: optimal }, status: 'loading' });
    expect(player.getProgress()).toEqual({ currentTime: 0, duration: null });
  });

  test('asked for the episode already playing, leaves it alone', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    player.playEpisode(manaMana);

    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(player.getState().status).toBe('playing');
  });

  test('asked for the paused current episode, resumes it where it was', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();
    audio.advanceTo(120);
    player.toggle();

    player.playEpisode(manaMana);

    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.element.currentTime).toBe(120);
  });

  test('is paused once the recording ends', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    audio.finish();

    expect(player.getState().status).toBe('paused');
  });
});

describe('toggle', () => {
  test('pauses, then resumes', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    player.toggle();
    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(player.getState().status).toBe('paused');

    player.toggle();
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(player.getState().status).toBe('loading');
  });

  test('does nothing when nothing is loaded', () => {
    const { audio, player } = setup();

    player.toggle();

    expect(audio.play).not.toHaveBeenCalled();
    expect(player.getState().status).toBe('idle');
  });
});

describe('live stream', () => {
  test('plays the 256 kbps stream when no quality was ever chosen', () => {
    const { audio, player } = setup();

    player.playLive();

    expect(audio.element.src).toBe(LIVE_256);
    expect(player.getState()).toEqual({ track: { kind: 'live' }, status: 'loading' });
  });

  test('plays the quality the listener chose', () => {
    const { audio, player } = setup();
    liveStreamStore.set('mp3-128');

    player.playLive();

    expect(audio.element.src).toBe(LIVE_128);
  });

  test('moves to the new stream at once when the quality changes while live plays', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();

    liveStreamStore.set('mp3-128');

    expect(audio.element.src).toBe(LIVE_128);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(player.getState().status).toBe('loading');
  });

  test('leaves an episode alone when the quality changes', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    liveStreamStore.set('mp3-128');

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(player.getState().status).toBe('playing');
  });

  test('drops the connection on pause and reconnects on resume', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();

    player.toggle();

    expect(audio.element.hasAttribute('src')).toBe(false);
    expect(audio.load).toHaveBeenCalledTimes(1);
    expect(player.getState()).toEqual({ track: { kind: 'live' }, status: 'paused' });

    player.toggle();

    expect(audio.element.src).toBe(LIVE_256);
    expect(player.getState().status).toBe('loading');
  });

  test('a quality chosen while paused applies on resume', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();
    player.toggle();

    liveStreamStore.set('mp3-128');
    expect(audio.play).toHaveBeenCalledTimes(1);

    player.playLive();
    expect(audio.element.src).toBe(LIVE_128);
  });

  test('asked for live while live plays, does not reconnect', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();

    player.playLive();

    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test('has no duration and cannot be seeked', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.reportDuration(Infinity);
    audio.advanceTo(30);

    player.seek(5);

    expect(player.getProgress()).toEqual({ currentTime: 30, duration: null });
  });
});

describe('progress', () => {
  function playing() {
    const context = setup();
    context.player.playEpisode(manaMana);
    context.audio.startPlaying();
    context.audio.reportDuration(5400);
    return context;
  }

  test('follows the position and length the element reports', () => {
    const { audio, player } = playing();

    audio.advanceTo(61.5);

    expect(player.getProgress()).toEqual({ currentTime: 61.5, duration: 5400 });
  });

  test('seek moves the element and shows the new position at once', () => {
    const { audio, player } = playing();

    player.seek(3000);

    expect(audio.element.currentTime).toBe(3000);
    expect(player.getProgress().currentTime).toBe(3000);
  });

  test('seek stays inside the recording', () => {
    const { audio, player } = playing();

    player.seek(99999);
    expect(audio.element.currentTime).toBe(5400);

    player.seek(-10);
    expect(audio.element.currentTime).toBe(0);
  });

  test('skip moves relative to the current position', () => {
    const { audio, player } = playing();
    audio.advanceTo(100);

    player.skip(30);
    expect(audio.element.currentTime).toBe(130);

    player.skip(-10);
    expect(audio.element.currentTime).toBe(120);
  });

  test('position updates do not disturb state subscribers', () => {
    const { audio, player } = playing();
    const onState = jest.fn();
    const onProgress = jest.fn();
    player.subscribeState(onState);
    player.subscribeProgress(onProgress);

    audio.advanceTo(10);
    audio.advanceTo(11);

    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onState).not.toHaveBeenCalled();
  });
});

describe('when something goes wrong', () => {
  test('a recording that will not load is reported as an error', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);

    audio.fail();

    expect(player.getState()).toMatchObject({ track: { episode: manaMana }, status: 'error' });
  });

  test('pressing play after an error retries from the position reached', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();
    audio.advanceTo(900);
    audio.fail();

    player.toggle();

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(900);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(player.getState().status).toBe('loading');
  });

  test('stays paused when the browser refuses to start playback by itself', async () => {
    const { audio, player } = setup();
    audio.play.mockRejectedValueOnce(new DOMException('needs a user gesture', 'NotAllowedError'));

    player.playEpisode(manaMana);
    await Promise.resolve();

    expect(player.getState().status).toBe('paused');
  });

  test('a late pause event from the track just replaced is ignored', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();
    player.playEpisode(optimal);

    // The element is already playing the new track when the old one's event arrives.
    audio.element.dispatchEvent(new Event('pause'));

    expect(player.getState().status).toBe('loading');
  });
});

test('state subscribers hear each change until they unsubscribe', () => {
  const { audio, player } = setup();
  const listener = jest.fn();
  const unsubscribe = player.subscribeState(listener);

  player.playEpisode(manaMana);
  audio.startPlaying();
  expect(listener).toHaveBeenCalledTimes(2);

  unsubscribe();
  player.toggle();
  expect(listener).toHaveBeenCalledTimes(2);
});
