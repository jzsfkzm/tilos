import { budapest, makeEpisode, NOW } from '../test/fixtures';
import { findOnAir, groupByDay, mergeStarted } from './episodes';

const manaMana = makeEpisode({ show: 'Mana Mana', from: budapest(3, 15), to: budapest(3, 16, 30) });
const optimal = makeEpisode({ show: 'Optimal', from: budapest(4, 0), to: budapest(4, 3) });
const lateShow = makeEpisode({ show: 'Cratesoul', from: budapest(3, 22), to: budapest(4, 0) });
const onAir = makeEpisode({ show: 'Roadmovie', from: budapest(4, 15), to: budapest(4, 16, 30) });
const upcoming = makeEpisode({ show: 'Later', from: budapest(4, 16, 30), to: budapest(4, 18) });

describe('mergeStarted', () => {
  test('merges lists newest first', () => {
    const merged = mergeStarted([[manaMana], [optimal, lateShow]], NOW);

    expect(merged).toEqual([optimal, lateShow, manaMana]);
  });

  test('keeps one copy of an episode that two windows both returned', () => {
    expect(mergeStarted([[optimal, lateShow], [lateShow]], NOW)).toEqual([optimal, lateShow]);
  });

  test('includes what is on air and leaves out what has not started', () => {
    expect(mergeStarted([[upcoming, onAir, optimal]], NOW)).toEqual([onAir, optimal]);
  });
});

describe('groupByDay', () => {
  test('groups by Budapest calendar day with a heading for each', () => {
    const groups = groupByDay([onAir, optimal, lateShow, manaMana], NOW, 'hu');

    expect(groups).toEqual([
      { key: '2026-12-04', label: 'Ma · december 4., péntek', episodes: [onAir, optimal] },
      {
        key: '2026-12-03',
        label: 'Tegnap · december 3., csütörtök',
        episodes: [lateShow, manaMana],
      },
    ]);
  });

  test('gives no groups for no episodes', () => {
    expect(groupByDay([], NOW, 'hu')).toEqual([]);
  });
});

describe('findOnAir', () => {
  test('finds the episode whose slot contains now', () => {
    expect(findOnAir([upcoming, onAir, optimal], NOW)).toBe(onAir);
  });

  test('treats the end of a slot as over', () => {
    expect(findOnAir([onAir], onAir.plannedTo)).toBeUndefined();
  });

  test('finds nothing when the list does not reach now', () => {
    expect(findOnAir([optimal, manaMana], NOW)).toBeUndefined();
  });
});

test('groupByDay words the headings in the language asked for', () => {
  expect(groupByDay([onAir, manaMana], NOW, 'en').map((group) => group.label)).toEqual([
    'Today · Friday 4 December',
    'Yesterday · Thursday 3 December',
  ]);
});
