import { playbackSpeedStore } from '../player/playbackSpeed';
import { lastPlayedStore } from '../player/lastPlayed';
import { liveStreamStore } from '../player/liveStreams';
import { Player } from '../player/player';
import { positionsStore } from '../player/positions';
import { createFakeAudio } from './fakeAudio';

const created: Player[] = [];

// The stores are shared between tests and reset before each one. A player left over from
// an earlier test would react to that reset and write into the next test's storage.
afterEach(() => {
  created.splice(0).forEach((player) => player.dispose());
});

/** A player on a fake audio element and the app's real stores, as one page load has it. */
export function createTestPlayer() {
  const audio = createFakeAudio();
  const player = new Player(audio.element, {
    liveStream: liveStreamStore,
    playbackSpeed: playbackSpeedStore,
    positions: positionsStore,
    lastPlayed: lastPlayedStore,
  });
  created.push(player);
  return { audio, player };
}
