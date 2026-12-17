import { playbackSpeedStore } from './playbackSpeed';
import { budapest, makeEpisode } from '../test/fixtures';
import { createTestPlayer as setup } from '../test/testPlayer';
import { lastPlayedStore } from './lastPlayed';
import { liveStreamStore } from './liveStreams';
import { positionsStore } from './positions';
import { finishedStore } from './finished';

const LIVE_256 = 'https://stream.tilos.hu/tilos';
const LIVE_128 = 'https://stream.tilos.hu/tilos_128.mp3';

const manaMana = makeEpisode({ show: 'Mana Mana', from: budapest(3, 15), to: budapest(3, 16, 30) });
const optimal = makeEpisode({ show: 'Optimal', from: budapest(4, 0), to: budapest(4, 3) });

test('nothing is loaded to begin with', () => {
  const { player } = setup();

  expect(player.getState()).toEqual({ track: null, status: 'idle' });
  expect(player.getProgress()).toEqual({ currentTime: 0, duration: null });
});

describe('playing an episode', () => {
  test('ends at the broadcast boundary even when the archive continues', () => {
    const { audio, player } = setup();
    finishedStore.set([]);
    const ended = jest.fn(() => player.playEpisode(optimal));
    player.subscribeEnded(ended);
    player.playEpisode(manaMana);
    audio.reportDuration(7200);
    expect(player.getProgress().duration).toBe(5400);
    audio.startPlaying();
    audio.advanceTo(5399);
    expect(ended).not.toHaveBeenCalled();
    audio.advanceTo(5400);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith(manaMana);
    expect(finishedStore.get()).toContain(manaMana.key);
    expect(audio.element.src).toBe(optimal.audioUrl);
    expect(positionsStore.get()[manaMana.key]).toBeUndefined();
  });

  test('clears only the restarted episode from finished recordings when playback starts', () => {
    const { audio, player } = setup();
    finishedStore.set([manaMana.key, optimal.key]);
    player.playEpisode(manaMana);
    expect(finishedStore.get()).toContain(manaMana.key);
    audio.startPlaying();
    expect(finishedStore.get()).toEqual([optimal.key]);
    finishedStore.set([]);
  });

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
  test('plays the 128 kbps stream when no quality was ever chosen', () => {
    const { audio, player } = setup();

    player.playLive();

    expect(audio.element.src).toBe(LIVE_128);
    expect(player.getState()).toEqual({ track: { kind: 'live' }, status: 'loading' });
  });

  test('plays the quality the listener chose', () => {
    const { audio, player } = setup();
    liveStreamStore.set('mp3-256');

    player.playLive();

    expect(audio.element.src).toBe(LIVE_256);
  });

  test('moves to the new stream at once when the quality changes while live plays', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();

    liveStreamStore.set('mp3-256');

    expect(audio.element.src).toBe(LIVE_256);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(player.getState().status).toBe('loading');
  });

  test('leaves an episode alone when the quality changes', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    liveStreamStore.set('mp3-256');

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

    expect(audio.element.src).toBe(LIVE_128);
    expect(player.getState().status).toBe('loading');
  });

  test('a quality chosen while paused applies on resume', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();
    player.toggle();

    liveStreamStore.set('mp3-256');
    expect(audio.play).toHaveBeenCalledTimes(1);

    player.playLive();
    expect(audio.element.src).toBe(LIVE_256);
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

  test('is blocked when the browser refuses to start playback by itself', async () => {
    const { audio, player } = setup();
    audio.play.mockRejectedValueOnce(new DOMException('needs a user gesture', 'NotAllowedError'));

    player.playEpisode(manaMana);
    await Promise.resolve();

    expect(player.getState().status).toBe('blocked');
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

describe('remembering where each episode was left', () => {
  type Context = ReturnType<typeof setup>;

  const savedSeconds = (episode: typeof manaMana) => positionsStore.get()[episode.key]?.seconds;

  /** Starts the episode and lets it play up to a position. */
  function playTo({ audio, player }: Context, episode: typeof manaMana, seconds: number) {
    player.playEpisode(episode);
    audio.startPlaying();
    audio.advanceTo(seconds);
  }

  test('jumping between episodes carries on in each where it was left', () => {
    const context = setup();
    const { audio, player } = context;
    playTo(context, manaMana, 120.7);
    playTo(context, optimal, 40);

    player.playEpisode(manaMana);

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(120);
    expect(player.getProgress().currentTime).toBe(120);

    player.playEpisode(optimal);

    expect(audio.element.currentTime).toBe(40);
  });

  test('a later visit carries on from what was saved', () => {
    const firstVisit = setup();
    playTo(firstVisit, manaMana, 300);
    firstVisit.player.toggle();

    const laterVisit = setup();
    laterVisit.player.playEpisode(manaMana);

    expect(laterVisit.audio.element.currentTime).toBe(300);
    expect(laterVisit.player.getProgress().currentTime).toBe(300);
  });

  test('saves every few seconds while playing', () => {
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.startPlaying();

    audio.advanceTo(6);
    expect(savedSeconds(manaMana)).toBe(6);

    audio.advanceTo(9);
    expect(savedSeconds(manaMana)).toBe(6);

    audio.advanceTo(11.9);
    expect(savedSeconds(manaMana)).toBe(11);
  });

  test('saves the exact position on pause', () => {
    const context = setup();
    playTo(context, manaMana, 60);
    context.audio.advanceTo(63);
    expect(savedSeconds(manaMana)).toBe(60);

    context.player.toggle();

    expect(savedSeconds(manaMana)).toBe(63);
  });

  test('saves the exact position when asked to as the page closes', () => {
    const context = setup();
    playTo(context, manaMana, 60);
    context.audio.advanceTo(63);

    context.player.rememberPosition();

    expect(savedSeconds(manaMana)).toBe(63);
  });

  test('saves the new position after a seek', () => {
    const context = setup();
    playTo(context, manaMana, 60);
    context.audio.reportDuration(5400);

    context.player.seek(3000);
    context.audio.advanceTo(3000);

    expect(savedSeconds(manaMana)).toBe(3000);
  });

  test('an episode heard to the end starts over next time', () => {
    const context = setup();
    const { audio, player } = context;
    playTo(context, manaMana, 5390);
    audio.reportDuration(5400);

    audio.finish();
    expect(savedSeconds(manaMana)).toBeUndefined();

    playTo(context, optimal, 40);
    expect(savedSeconds(manaMana)).toBeUndefined();

    player.playEpisode(manaMana);
    expect(audio.element.currentTime).toBe(0);
  });

  test('an episode left in its first seconds starts over next time', () => {
    const context = setup();
    playTo(context, manaMana, 3);

    playTo(context, optimal, 40);

    expect(savedSeconds(manaMana)).toBeUndefined();
  });

  test('going back to the very start forgets the saved position', () => {
    const context = setup();
    playTo(context, manaMana, 120);

    context.player.seek(0);
    context.audio.advanceTo(0);

    expect(savedSeconds(manaMana)).toBeUndefined();
  });

  test('keeps the saved position while the recording is still loading', () => {
    positionsStore.set({ [manaMana.key]: { seconds: 300, savedAt: 1 } });
    const { audio, player } = setup();

    player.playEpisode(manaMana);
    // A loading element can report zero before it has moved to the start position.
    audio.element.currentTime = 0;
    audio.element.dispatchEvent(new Event('timeupdate'));

    expect(savedSeconds(manaMana)).toBe(300);
    expect(player.getProgress().currentTime).toBe(300);
  });

  test('sets the start position again if the browser dropped it while loading', () => {
    positionsStore.set({ [manaMana.key]: { seconds: 300, savedAt: 1 } });
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    audio.element.currentTime = 0;

    audio.element.dispatchEvent(new Event('loadedmetadata'));

    expect(audio.element.currentTime).toBe(300);
  });

  test('keeps the saved position when the recording then fails to load', () => {
    const context = setup();
    playTo(context, manaMana, 300);

    context.audio.fail();
    context.audio.element.currentTime = 0;
    context.player.playEpisode(optimal);

    expect(savedSeconds(manaMana)).toBe(300);
  });

  test('never remembers a position in the live stream', () => {
    const { audio, player } = setup();
    player.playLive();
    audio.startPlaying();
    audio.advanceTo(100);

    player.toggle();

    expect(positionsStore.get()).toEqual({});
  });
});

describe('picking up on the next page load', () => {
  const NOT_ALLOWED = () => new DOMException('needs a user gesture', 'NotAllowedError');

  /** A first page load that plays the episode up to a position and leaves it playing. */
  function leavePlaying(episode: typeof manaMana, seconds: number) {
    const visit = setup();
    visit.player.playEpisode(episode);
    visit.audio.startPlaying();
    visit.audio.advanceTo(seconds);
    visit.player.rememberPosition();
    return visit;
  }

  test('there is nothing to put back on a first visit', () => {
    const { audio, player } = setup();

    player.restore({ resume: true });

    expect(player.getState()).toEqual({ track: null, status: 'idle' });
    expect(audio.play).not.toHaveBeenCalled();
  });

  test('puts the last episode back, paused where it was left, without fetching it', () => {
    leavePlaying(manaMana, 300);
    const { audio, player } = setup();

    player.restore({ resume: false });

    expect(player.getState()).toEqual({
      track: { kind: 'episode', episode: manaMana, url: manaMana.audioUrl },
      status: 'paused',
    });
    expect(player.getProgress()).toEqual({ currentTime: 300, duration: null });
    expect(audio.element.hasAttribute('src')).toBe(false);
    expect(audio.play).not.toHaveBeenCalled();
  });

  test('pressing play on the restored episode loads it at that position', () => {
    leavePlaying(manaMana, 300);
    const { audio, player } = setup();
    player.restore({ resume: false });

    player.toggle();

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(300);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(player.getState().status).toBe('loading');
  });

  test('after a reload, carries straight on if it was playing', () => {
    leavePlaying(manaMana, 300);
    const { audio, player } = setup();

    player.restore({ resume: true });

    expect(audio.element.src).toBe(manaMana.audioUrl);
    expect(audio.element.currentTime).toBe(300);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test('after a reload, stays paused if it was paused', () => {
    const firstVisit = leavePlaying(manaMana, 300);
    firstVisit.player.toggle();
    const { audio, player } = setup();

    player.restore({ resume: true });

    expect(audio.play).not.toHaveBeenCalled();
    expect(player.getState().status).toBe('paused');
    expect(player.getProgress().currentTime).toBe(300);
  });

  describe('when the browser will not start sound unasked after a reload', () => {
    /** A reloaded page whose first attempt to play is refused. */
    async function reloadBlocked() {
      leavePlaying(manaMana, 300);
      const context = setup();
      context.audio.play.mockRejectedValueOnce(NOT_ALLOWED());
      context.player.restore({ resume: true });
      await Promise.resolve();
      return context;
    }

    const clickSomewhere = () =>
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    test('is blocked, with the episode in place at its position', async () => {
      const { audio, player } = await reloadBlocked();

      expect(player.getState()).toMatchObject({ track: { episode: manaMana }, status: 'blocked' });
      expect(audio.element.src).toBe(manaMana.audioUrl);
      expect(audio.element.currentTime).toBe(300);
    });

    test('starts on the next click anywhere on the page', async () => {
      const { audio, player } = await reloadBlocked();

      clickSomewhere();

      expect(audio.play).toHaveBeenCalledTimes(2);
      expect(player.getState().status).toBe('loading');
      expect(audio.element.currentTime).toBe(300);
    });

    test('starts on the next key press', async () => {
      const { audio } = await reloadBlocked();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));

      expect(audio.play).toHaveBeenCalledTimes(2);
    });

    test('starts once and then stops listening', async () => {
      const { audio } = await reloadBlocked();

      clickSomewhere();
      clickSomewhere();

      expect(audio.play).toHaveBeenCalledTimes(2);
    });

    test('keeps waiting if that attempt is refused as well', async () => {
      const { audio, player } = await reloadBlocked();
      audio.play.mockRejectedValueOnce(NOT_ALLOWED());

      clickSomewhere();
      await Promise.resolve();
      expect(player.getState().status).toBe('blocked');

      clickSomewhere();
      expect(audio.play).toHaveBeenCalledTimes(3);
      expect(player.getState().status).toBe('loading');
    });

    test('pressing play starts it, and the click is not then acted on twice', async () => {
      const { audio, player } = await reloadBlocked();

      // What a click on the play button does: its own handler first, the window after.
      player.toggle();
      clickSomewhere();

      expect(audio.play).toHaveBeenCalledTimes(2);
      expect(player.getState().status).toBe('loading');
    });

    test('a click that plays something else leaves the blocked episode alone', async () => {
      const { audio, player } = await reloadBlocked();

      player.playEpisode(optimal);
      clickSomewhere();

      expect(audio.element.src).toBe(optimal.audioUrl);
      expect(audio.play).toHaveBeenCalledTimes(2);
      expect(positionsStore.get()[manaMana.key]?.seconds).toBe(300);
    });

    test('a disposed player stops waiting for the click', async () => {
      const { audio, player } = await reloadBlocked();

      player.dispose();
      clickSomewhere();

      expect(audio.play).toHaveBeenCalledTimes(1);
    });
  });

  test('puts the live stream back too', () => {
    const firstVisit = setup();
    firstVisit.player.playLive();
    firstVisit.audio.startPlaying();

    const paused = setup();
    paused.player.restore({ resume: false });
    expect(paused.player.getState()).toEqual({ track: { kind: 'live' }, status: 'paused' });
    expect(paused.audio.play).not.toHaveBeenCalled();

    const reloaded = setup();
    reloaded.player.restore({ resume: true });
    expect(reloaded.audio.element.src).toBe(LIVE_128);
    expect(reloaded.audio.play).toHaveBeenCalledTimes(1);
  });

  test('an episode that had finished comes back paused at its start', () => {
    const firstVisit = leavePlaying(manaMana, 5390);
    firstVisit.audio.reportDuration(5400);
    firstVisit.audio.finish();
    const { audio, player } = setup();

    player.restore({ resume: true });

    expect(audio.play).not.toHaveBeenCalled();
    expect(player.getState()).toMatchObject({ track: { episode: manaMana }, status: 'paused' });
    expect(player.getProgress().currentTime).toBe(0);
  });

  test('keeps the restored position when another episode is chosen instead', () => {
    leavePlaying(manaMana, 300);
    const { player } = setup();
    player.restore({ resume: false });

    player.playEpisode(optimal);

    expect(positionsStore.get()[manaMana.key]?.seconds).toBe(300);
  });

  test('keeps the restored position when the page closes again before anything is played', () => {
    leavePlaying(manaMana, 300);
    const { player } = setup();
    player.restore({ resume: false });

    player.rememberPosition();

    expect(positionsStore.get()[manaMana.key]?.seconds).toBe(300);
  });

  test('skipping before playing moves on from the restored position', () => {
    leavePlaying(manaMana, 300);
    const { audio, player } = setup();
    player.restore({ resume: false });

    player.skip(30);
    player.toggle();

    expect(audio.element.currentTime).toBe(330);
  });

  test('records what is loaded and whether it is playing', () => {
    const { audio, player } = setup();
    expect(lastPlayedStore.get()).toBeNull();

    player.playEpisode(manaMana);
    audio.startPlaying();
    expect(lastPlayedStore.get()).toMatchObject({ track: { episode: manaMana }, playing: true });

    player.toggle();
    expect(lastPlayedStore.get()).toMatchObject({ track: { episode: manaMana }, playing: false });

    player.toggle();
    expect(lastPlayedStore.get()?.playing).toBe(true);

    player.playLive();
    expect(lastPlayedStore.get()).toEqual({ track: { kind: 'live' }, playing: true });
  });
});

test('a disposed player no longer reacts to the element or the stores', () => {
  const { audio, player } = setup();
  player.playLive();
  audio.startPlaying();

  player.dispose();
  liveStreamStore.set('mp3-256');
  audio.fail();

  expect(audio.element.src).toBe(LIVE_128);
  expect(player.getState().status).toBe('playing');
});

describe('archive playback speed', () => {
  test('applies saved speed, updates immediately, and always plays live at normal speed', () => {
    playbackSpeedStore.set(1.5);
    const { audio, player } = setup();
    player.playEpisode(manaMana);
    expect(audio.element.playbackRate).toBe(1.5);
    playbackSpeedStore.set(0.7);
    expect(audio.element.playbackRate).toBe(0.7);
    player.playLive();
    expect(audio.element.playbackRate).toBe(1);
    playbackSpeedStore.set(2);
    expect(audio.element.playbackRate).toBe(1);
    player.playEpisode(manaMana);
    expect(audio.element.playbackRate).toBe(2);
  });

  test('restores a saved episode at the chosen speed', () => {
    playbackSpeedStore.set(1.2);
    const first = setup();
    first.player.playEpisode(manaMana);
    const next = setup();
    next.player.restore({ resume: true });
    expect(next.audio.element.playbackRate).toBe(1.2);
  });
});
