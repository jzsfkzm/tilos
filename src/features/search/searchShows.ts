import type { Show } from '../../api/types';

const byName = new Intl.Collator('hu');

/** Lower case with accents removed, so that "radio" finds "Rádió" and "muszak" finds "műszak". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * The shows whose name contains every word of the phrase, best matches first: names that
 * begin with the phrase, then names with a word beginning with it, then the rest. Within
 * each, running shows come before ended ones, and then it is alphabetical. An empty phrase
 * finds nothing.
 */
export function searchShows(
  shows: Show[],
  phrase: string,
  contributors: Record<string, string[]> = {},
): Show[] {
  const terms = normalize(phrase).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const query = terms.join(' ');

  const rank = (name: string): number => {
    if (name.startsWith(query)) return 0;
    if (name.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(terms[0]))) return 1;
    return 2;
  };

  return shows
    .map((show) => ({
      show,
      name: normalize(show.name),
      creators: (contributors[show.id] ?? []).map(normalize),
    }))
    .filter(({ name, creators }) =>
      terms.every(
        (term) => name.includes(term) || creators.some((creator) => creator.includes(term)),
      ),
    )
    .map(({ show, name }) => ({
      show,
      rank: terms.every((term) => name.includes(term)) ? rank(name) : 3,
      ended: show.status === 'ACTIVE' ? 0 : 1,
    }))
    .sort(
      (a, b) => a.rank - b.rank || a.ended - b.ended || byName.compare(a.show.name, b.show.name),
    )
    .map(({ show }) => show);
}
