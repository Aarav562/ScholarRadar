import type { Scholarship } from '../shared/schema.ts';
import { ALL_COUNTRIES, countryName } from './countries.ts';

/** Lower case without accents, so "turkiye" finds "Türkiye". */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").toLowerCase().trim();

/** Countries whose name contains the text. Names that start with it come first. */
export function findCountries(text: string) {
  const query = plain(text);
  const found = ALL_COUNTRIES.filter(({ name }) => plain(name).includes(query));
  const starts = (name: string) => Number(!plain(name).startsWith(query));
  return query ? found.sort((a, b) => starts(a.name) - starts(b.name)) : found;
}

export function findScholarships(list: readonly Scholarship[], text: string, withCountry = false): Scholarship[] {
  const query = plain(text);
  return list.filter((item) => plain(`${item.name} ${item.provider} ${withCountry ? countryName(item.hostCountry) : ''}`).includes(query));
}
