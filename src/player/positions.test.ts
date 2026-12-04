import { act, renderHook } from '@testing-library/react';
import {
  MAX_REMEMBERED,
  positionsStore,
  usePositions,
  withoutPosition,
  withPosition,
  type Positions,
} from './positions';

const STORAGE_KEY = 'tilos.positions.v1';

describe('withPosition', () => {
  test('records whole seconds and when they were saved', () => {
    expect(withPosition({}, 'a', 754.9, 1000)).toEqual({ a: { seconds: 754, savedAt: 1000 } });
  });

  test('replaces an earlier position for the same episode and keeps the others', () => {
    const before: Positions = {
      a: { seconds: 10, savedAt: 1 },
      b: { seconds: 20, savedAt: 2 },
    };

    const after = withPosition(before, 'a', 30, 3);

    expect(after).toEqual({ a: { seconds: 30, savedAt: 3 }, b: { seconds: 20, savedAt: 2 } });
    expect(before.a.seconds).toBe(10);
  });

  test('forgets the episode saved longest ago once the limit is passed', () => {
    let positions: Positions = {};
    for (let i = 0; i < MAX_REMEMBERED; i++) {
      positions = withPosition(positions, `episode-${i}`, 60, 1000 + i);
    }

    positions = withPosition(positions, 'one-more', 60, 5000);

    expect(Object.keys(positions)).toHaveLength(MAX_REMEMBERED);
    expect(positions['episode-0']).toBeUndefined();
    expect(positions['episode-1']).toBeDefined();
    expect(positions['one-more']).toBeDefined();
  });
});

describe('withoutPosition', () => {
  test('forgets one episode', () => {
    const positions: Positions = {
      a: { seconds: 10, savedAt: 1 },
      b: { seconds: 20, savedAt: 2 },
    };

    expect(withoutPosition(positions, 'a')).toEqual({ b: { seconds: 20, savedAt: 2 } });
  });

  test('gives back the same object when the episode was not remembered', () => {
    const positions: Positions = { a: { seconds: 10, savedAt: 1 } };

    expect(withoutPosition(positions, 'b')).toBe(positions);
  });
});

describe('the positions store', () => {
  test('is empty to begin with', () => {
    expect(positionsStore.get()).toEqual({});
  });

  test('saves to localStorage', () => {
    positionsStore.set({ a: { seconds: 10, savedAt: 1 } });

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      a: { seconds: 10, savedAt: 1 },
    });
  });

  test('drops anything in storage that is not a position', () => {
    const valid = { seconds: 10, savedAt: 1 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: valid, b: 'x', c: { seconds: '1' } }));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));

    expect(positionsStore.get()).toEqual({ a: valid });
  });

  test('usePositions re-renders when a position is saved', () => {
    const { result } = renderHook(() => usePositions());

    act(() => positionsStore.set({ a: { seconds: 10, savedAt: 1 } }));

    expect(result.current.a.seconds).toBe(10);
  });
});
