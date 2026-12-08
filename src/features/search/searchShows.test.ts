import { makeCatalogueShow } from '../../test/fixtures';
import { normalize, searchShows } from './searchShows';

const names = (...shows: { name: string }[]) => shows.map((show) => show.name);

describe('normalize', () => {
  test('lowers the case and drops accents, the Hungarian long ones included', () => {
    expect(normalize('Rádió')).toBe('radio');
    expect(normalize('É(j)szakás MŰSZAK')).toBe('e(j)szakas muszak');
    expect(normalize('Őrült Ökör')).toBe('orult okor');
  });
});

describe('searchShows', () => {
  const catalogue = [
    makeCatalogueShow('Banditarádió'),
    makeCatalogueShow('Radio Africa'),
    makeCatalogueShow('Egyetemi Rádió'),
    makeCatalogueShow('Rádió Kabaré', { status: 'OLD' }),
    makeCatalogueShow('Mana Mana'),
    makeCatalogueShow('Éjszakás műszak'),
  ];
  const search = (phrase: string) => names(...searchShows(catalogue, phrase));

  test('finds creators without accents and keeps name matches first', () => {
    const creators = { [catalogue[4].id]: ['Rádió Készítő'] };
    expect(names(...searchShows(catalogue, 'keszito', creators))).toEqual(['Mana Mana']);
    expect(names(...searchShows(catalogue, 'radio', creators))).toEqual([
      'Radio Africa',
      'Rádió Kabaré',
      'Egyetemi Rádió',
      'Banditarádió',
      'Mana Mana',
    ]);
  });

  test('finds nothing for an empty phrase', () => {
    expect(search('')).toEqual([]);
    expect(search('   ')).toEqual([]);
  });

  test('finds the shows whose name contains the phrase, whatever the case or accents', () => {
    expect(search('MANA')).toEqual(['Mana Mana']);
    expect(search('muszak')).toEqual(['Éjszakás műszak']);
    expect(search('műsz')).toEqual(['Éjszakás műszak']);
  });

  test('finds nothing when no name contains it', () => {
    expect(search('podcast')).toEqual([]);
  });

  test('puts names beginning with the phrase first, then word beginnings, then the rest', () => {
    expect(search('radio')).toEqual([
      'Radio Africa',
      'Rádió Kabaré',
      'Egyetemi Rádió',
      'Banditarádió',
    ]);
  });

  test('puts running shows before ended ones that match equally well', () => {
    expect(search('r')).toEqual(['Radio Africa', 'Rádió Kabaré', 'Egyetemi Rádió', 'Banditarádió']);
    expect(search('rádió k')).toEqual(['Rádió Kabaré']);
  });

  test('wants every word of the phrase, in any order', () => {
    expect(search('africa radio')).toEqual(['Radio Africa']);
    expect(search('radio mana')).toEqual([]);
  });

  test('ignores extra spaces around and between the words', () => {
    expect(search('  radio   africa ')).toEqual(['Radio Africa']);
  });
});
