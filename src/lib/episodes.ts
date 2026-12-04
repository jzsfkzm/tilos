import { newestFirst } from '../api/client';
import type { Episode } from '../api/types';
import type { Language } from '../i18n/messages';
import { dayKey, formatDay } from './dates';

export interface DayGroup {
  key: string;
  label: string;
  episodes: Episode[];
}

/**
 * One newest-first list out of several: duplicates dropped (an episode that straddles two
 * request windows comes back in both) and anything that has not started yet left out.
 */
export function mergeStarted(lists: Episode[][], now: number): Episode[] {
  const byKey = new Map<string, Episode>();
  for (const episode of lists.flat()) {
    if (episode.plannedFrom <= now) byKey.set(episode.key, episode);
  }
  return newestFirst([...byKey.values()]);
}

/** Splits a newest-first list into one group per Budapest calendar day. */
export function groupByDay(episodes: Episode[], now: number, language: Language): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const episode of episodes) {
    const key = dayKey(episode.plannedFrom);
    const last = groups.at(-1);
    if (last?.key === key) last.episodes.push(episode);
    else {
      const label = formatDay(episode.plannedFrom, now, language);
      groups.push({ key, label, episodes: [episode] });
    }
  }
  return groups;
}

/** The episode being broadcast at `now`, if the list has it. */
export function findOnAir(episodes: Episode[], now: number): Episode | undefined {
  return episodes
    .filter((episode) => episode.plannedFrom <= now && now < episode.plannedTo)
    .reduce<Episode | undefined>(
      (latest, episode) => (latest && latest.plannedFrom >= episode.plannedFrom ? latest : episode),
      undefined,
    );
}
