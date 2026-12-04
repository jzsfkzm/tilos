import { act, renderHook } from '@testing-library/react';
import {
  liveStreamById,
  liveStreamStore,
  playableLiveStreams,
  useLiveStreamId,
} from './liveStreams';

const STORAGE_KEY = 'tilos.liveStream.v1';

describe('the chosen live quality', () => {
  test('is 128 kbps MP3 until the listener picks another', () => {
    expect(liveStreamStore.get()).toBe('mp3-128');
    expect(liveStreamById(liveStreamStore.get()).url).toBe('https://stream.tilos.hu/tilos_128.mp3');
  });

  test('is saved to localStorage when changed', () => {
    liveStreamStore.set('mp3-32');

    expect(localStorage.getItem(STORAGE_KEY)).toBe('"mp3-32"');
  });

  test('is read back from localStorage on the next visit', async () => {
    localStorage.setItem(STORAGE_KEY, '"mp3-256"');

    // A fresh copy of the module stands in for a page load.
    await jest.isolateModulesAsync(async () => {
      const fresh = await import('./liveStreams');
      expect(fresh.liveStreamStore.get()).toBe('mp3-256');
    });
  });

  test('falls back to the default when storage names a stream that does not exist', async () => {
    localStorage.setItem(STORAGE_KEY, '"flac-1411"');

    await jest.isolateModulesAsync(async () => {
      const fresh = await import('./liveStreams');
      expect(fresh.liveStreamStore.get()).toBe('mp3-128');
    });
  });

  test('useLiveStreamId re-renders when the choice changes', () => {
    const { result } = renderHook(() => useLiveStreamId());
    expect(result.current).toBe('mp3-128');

    act(() => liveStreamStore.set('opus'));

    expect(result.current).toBe('opus');
  });
});

describe('playableLiveStreams', () => {
  test('offers every stream where the browser can play Opus', () => {
    jest.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');

    expect(playableLiveStreams().map((stream) => stream.id)).toEqual([
      'mp3-256',
      'mp3-128',
      'mp3-32',
      'opus',
    ]);
  });

  test('leaves Opus out where the browser cannot play it', () => {
    jest.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('');

    expect(playableLiveStreams().map((stream) => stream.id)).toEqual([
      'mp3-256',
      'mp3-128',
      'mp3-32',
    ]);
  });
});
