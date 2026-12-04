import { act, renderHook } from '@testing-library/react';
import { makeShow } from '../test/fixtures';
import { favoritesStore, toggleFavorite, useFavorites } from './favorites';

const STORAGE_KEY = 'tilos.favorites.v1';
const manaMana = makeShow('Mana Mana');
const optimal = makeShow('Optimal');

function stored(): unknown {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
}

test('there are no favorites to begin with', () => {
  expect(favoritesStore.get()).toEqual([]);
});

test('toggling a show adds it and saves it to localStorage', () => {
  toggleFavorite(manaMana);

  const saved = [{ id: 'id-mana-mana', alias: 'mana-mana', name: 'Mana Mana' }];
  expect(favoritesStore.get()).toEqual(saved);
  expect(stored()).toEqual(saved);
});

test('toggling a favorite again removes it', () => {
  toggleFavorite(manaMana);
  toggleFavorite(optimal);

  toggleFavorite(manaMana);

  expect(favoritesStore.get().map((show) => show.name)).toEqual(['Optimal']);
  expect(stored()).toHaveLength(1);
});

test('favorites stay in the order they were added', () => {
  toggleFavorite(optimal);
  toggleFavorite(manaMana);

  expect(favoritesStore.get().map((show) => show.name)).toEqual(['Optimal', 'Mana Mana']);
});

test('entries in storage that are not shows are dropped', () => {
  const valid = { id: 'id-optimal', alias: 'optimal', name: 'Optimal' };
  localStorage.setItem(STORAGE_KEY, JSON.stringify([valid, null, 'x', { id: 1 }]));
  window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));

  expect(favoritesStore.get()).toEqual([valid]);
});

test('useFavorites re-renders when a show is toggled', () => {
  const { result } = renderHook(() => useFavorites());
  expect(result.current).toEqual([]);

  act(() => toggleFavorite(manaMana));

  expect(result.current.map((show) => show.name)).toEqual(['Mana Mana']);
});
