import { describe, expect, it } from 'vitest';
import data from '../data/scholarships.json';
import type { ImportantDate, Scholarship } from '../shared/schema.ts';
import { CRITICAL_DAYS, deadlineLines, tone } from '../src/deadline.ts';
import { SOON_DAYS, type Status } from '../src/filters.ts';
import { stepOf } from '../src/scale.ts';
import { findCountries, findScholarships } from '../src/search.ts';
import { placeAt, WORLD } from '../src/world.ts';

const scholarships = data as Scholarship[];
const deadline: ImportantDate = { type: 'deadline', date: '2027-01-31', label: 'Deadline', levels: [], countries: [], note: '', quote: '' };
const open = (daysLeft: number): Status => ({ state: 'open', deadline, daysLeft, opensKnown: true });

describe('deadline urgency', () => {
  it('rises as the deadline gets closer', () => {
    expect([0, CRITICAL_DAYS, CRITICAL_DAYS + 1, SOON_DAYS, SOON_DAYS + 1].map((days) => tone(open(days)))).toEqual(['critical', 'critical', 'soon', 'soon', 'open']);
  });

  it('is never urgent without an open deadline', () => {
    expect(tone({ state: 'closed', deadline })).toBe('quiet');
    expect(tone({ state: 'unknown' })).toBe('quiet');
  });

  it('says what the date means', () => {
    expect(deadlineLines(open(0))).toEqual(['31 Jan 2027', 'Closes today']);
    expect(deadlineLines(open(1))[1]).toBe('1 day left');
    expect(deadlineLines({ state: 'unknown' })[0]).toBe('No exact date');
  });
});

describe('search', () => {
  it('ignores accents and case', () => {
    expect(findCountries('TURKIYE')[0]?.code).toBe('TUR');
  });

  it('puts names that start with the text first', () => {
    expect(findCountries('ind')[0]?.code).toBe('IND');
  });

  it('finds scholarships by country only when asked', () => {
    expect(findScholarships(scholarships, 'Rwanda', true).length).toBeGreaterThan(findScholarships(scholarships, 'Rwanda').length);
  });
});

describe('globe markers', () => {
  it('step up with the number of scholarships', () => {
    expect([0, 1, 2, 3, 4, 10].map(stepOf)).toEqual([0, 1, 2, 2, 3, 3]);
  });

  it('stand on their own country', () => {
    const astray = [...new Set(scholarships.map((item) => item.hostCountry))].filter((code) => {
      const place = WORLD.places.get(code)!;
      return !place.dot && placeAt(place.lng, place.lat, 0)?.code !== code;
    });
    expect(astray).toEqual([]);
  });
});
