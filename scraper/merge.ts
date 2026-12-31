import { scholarship as schema, type ImportantDate, type Scholarship } from '../shared/schema.ts';
import type { ExtractedDate } from './extract.ts';
import { normalise } from './validate.ts';

export interface Change {
  kind: 'added' | 'removed';
  entry: ImportantDate;
}

export interface Merged {
  scholarship: Scholarship;
  changes: Change[];
}

/**
 * Combines checked dates with what we already have.
 * Entries the page still supports stay exactly as they are, so a run that finds nothing new changes nothing.
 */
export function mergeDates(current: Scholarship, found: readonly ExtractedDate[], cycle: string, pageText: string, today: string): Merged {
  const page = normalise(pageText);
  const foundDates = new Set(found.flatMap((entry) => entry.date ?? []));
  const knownDates = new Set(current.dates.flatMap((entry) => entry.date ?? []));

  const added: ImportantDate[] = found
    .filter((entry) => entry.date !== null && entry.date >= today && !knownDates.has(entry.date))
    .filter((entry, i, all) => all.findIndex((other) => other.date === entry.date && other.type === entry.type) === i)
    .map((entry) => ({ ...entry, levels: entry.levels.filter((level) => current.levels.includes(level)), countries: [] }));

  const kept = current.dates.filter((entry) => {
    const supported = entry.quote !== '' && page.includes(normalise(entry.quote));
    // A new exact date replaces "not announced yet", but not a vague date that the page still gives.
    if (entry.date === null) return supported || !added.some((other) => other.type === entry.type);
    return supported || foundDates.has(entry.date);
  });

  const changes: Change[] = [
    ...current.dates.filter((entry) => !kept.includes(entry)).map((entry) => ({ kind: 'removed' as const, entry })),
    ...added.map((entry) => ({ kind: 'added' as const, entry })),
  ];
  if (changes.length === 0) return { scholarship: current, changes };

  const dates = [...kept, ...added].sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : 0));
  if (!dates.some((entry) => entry.type === 'deadline')) {
    dates.push({ type: 'deadline', date: null, label: 'Application deadline', levels: [], countries: [], note: 'Not announced yet.', quote: '' });
  }
  const next = { ...current, dates, cycle: cycle || current.cycle, confirmedOn: today };
  return { scholarship: schema.parse(next), changes };
}
