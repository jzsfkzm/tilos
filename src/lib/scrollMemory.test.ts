import { mockListLayout, ROW_HEIGHT } from '../test/layout';
import { findAnchor, readScrollAnchor, restoreAnchor, writeScrollAnchor } from './scrollMemory';

const STORAGE_KEY = 'tilos.scroll.v1';

/** A start time that belongs to the key, wherever its row ends up in the list. */
const startOf = (key: string) => 1000 + key.charCodeAt(0);

/** A scrolling area holding one row per key, with `mockListLayout` standing in for layout. */
function listOf(...keys: string[]): HTMLElement {
  const area = document.createElement('main');
  for (const key of keys) {
    const row = document.createElement('li');
    row.dataset.episodeKey = key;
    row.dataset.plannedFrom = String(startOf(key));
    area.append(row);
  }
  document.body.replaceChildren(area);
  return area;
}

beforeEach(mockListLayout);

describe('findAnchor', () => {
  test('is null at the top of the list', () => {
    expect(findAnchor(listOf('a', 'b', 'c'), 'feed')).toBeNull();
  });

  test('is the first row reaching below the top edge, with where it sits', () => {
    const area = listOf('a', 'b', 'c', 'd', 'e');
    area.scrollTop = 2 * ROW_HEIGHT + 20;

    expect(findAnchor(area, 'feed')).toEqual({
      view: 'feed',
      key: 'c',
      plannedFrom: startOf('c'),
      offset: -20,
    });
  });

  test('is the next row when one sits exactly at the top edge', () => {
    const area = listOf('a', 'b', 'c');
    area.scrollTop = ROW_HEIGHT;

    expect(findAnchor(area, 'favorites')).toMatchObject({ view: 'favorites', key: 'b', offset: 0 });
  });

  test('is null when scrolled past every row or there are none', () => {
    const area = listOf('a', 'b');
    area.scrollTop = 10 * ROW_HEIGHT;
    expect(findAnchor(area, 'feed')).toBeNull();

    const empty = listOf();
    empty.scrollTop = 50;
    expect(findAnchor(empty, 'feed')).toBeNull();
  });
});

describe('restoreAnchor', () => {
  const anchor = { view: 'feed', key: 'c', plannedFrom: startOf('c'), offset: -20 } as const;

  test('scrolls so the row sits where it was', () => {
    const area = listOf('a', 'b', 'c', 'd', 'e');

    expect(restoreAnchor(area, anchor)).toBe(true);
    expect(area.scrollTop).toBe(2 * ROW_HEIGHT + 20);
  });

  test('finds the same view again when rows have been added above', () => {
    const area = listOf('new-1', 'new-2', 'a', 'b', 'c', 'd', 'e');

    restoreAnchor(area, anchor);

    expect(area.scrollTop).toBe(4 * ROW_HEIGHT + 20);
    expect(findAnchor(area, 'feed')).toEqual(anchor);
  });

  test('leaves the list alone when the row is not in it', () => {
    const area = listOf('a', 'b');

    expect(restoreAnchor(area, anchor)).toBe(false);
    expect(area.scrollTop).toBe(0);
  });
});

describe('the saved position', () => {
  const anchor = { view: 'feed', key: 'c', plannedFrom: startOf('c'), offset: -20 } as const;

  test('is nothing in a tab opened afresh', () => {
    expect(readScrollAnchor()).toBeNull();
  });

  test('is kept for the tab, in sessionStorage', () => {
    writeScrollAnchor(anchor);

    expect(readScrollAnchor()).toEqual(anchor);
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test('is forgotten when null is written', () => {
    writeScrollAnchor(anchor);

    writeScrollAnchor(null);

    expect(readScrollAnchor()).toBeNull();
  });

  test.each([
    ['text that is not JSON', '{oops'],
    ['an unknown view', JSON.stringify({ ...anchor, view: 'settings' })],
    ['a missing offset', JSON.stringify({ view: 'feed', key: 'c', plannedFrom: 1 })],
  ])('ignores %s in storage', (_description, stored) => {
    sessionStorage.setItem(STORAGE_KEY, stored);

    expect(readScrollAnchor()).toBeNull();
  });
});
