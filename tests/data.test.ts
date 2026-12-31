import { expect, it } from 'vitest';
import scholarships from '../data/scholarships.json';
import sources from '../data/sources.json';
import { GROUPS } from '../shared/groups.ts';
import { scholarshipList } from '../shared/schema.ts';
import { countryName } from '../src/countries.ts';

const list = scholarshipList.parse(scholarships);

it('has unique ids', () => {
  expect(new Set(list.map((item) => item.id)).size).toBe(list.length);
});

it('uses only known countries and groups', () => {
  const codes = list.flatMap((item) => [
    item.hostCountry,
    ...item.nationality.countries,
    ...item.dates.flatMap((entry) => entry.countries),
  ]);
  for (const code of [...codes, ...Object.values(GROUPS).flat()]) expect(countryName(code), code).not.toBe(code);
  for (const group of list.flatMap((item) => item.nationality.groups)) expect(GROUPS).toHaveProperty(group);
});

it('backs every exact date with wording from the source', () => {
  for (const item of list) {
    for (const entry of item.dates) expect(entry.date === null ? entry.note : entry.quote, `${item.id}: ${entry.label}`).not.toBe('');
  }
});

it('has one source entry for every scholarship', () => {
  expect(sources.map((source) => source.id).sort()).toEqual(list.map((item) => item.id).sort());
});
