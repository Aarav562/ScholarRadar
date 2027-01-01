import { GROUPS } from '../shared/groups.ts';
import type { Field, Funding, ImportantDate, Level, Scholarship } from '../shared/schema.ts';

export type DeadlineFilter = 'any' | 'open' | 'soon' | `month-${number}`;

export interface Filters {
  levels: Level[];
  /** ISO alpha-3 code, or '' for no choice. */
  nationality: string;
  funding: Funding[];
  field: Field | '';
  deadline: DeadlineFilter;
  language: 'any' | 'not_required' | 'required';
}

export const NO_FILTERS: Filters = {
  levels: [],
  nationality: '',
  funding: [],
  field: '',
  deadline: 'any',
  language: 'any',
};

export const SOON_DAYS = 30;

export type Eligibility = 'yes' | 'no' | 'check';

export function eligibility(scholarship: Scholarship, country: string): Eligibility {
  const { rule, countries, groups } = scholarship.nationality;
  if (rule === 'unknown') return 'check';
  if (rule === 'all') return 'yes';
  const listed = countries.includes(country) || groups.some((group) => GROUPS[group]?.includes(country));
  return listed === (rule === 'only') ? 'yes' : 'no';
}

/** Today's calendar date where the visitor is, as YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export type Status =
  | { state: 'open'; deadline: ImportantDate; daysLeft: number; opensKnown: boolean }
  | { state: 'upcoming'; opens: ImportantDate }
  | { state: 'closed'; deadline: ImportantDate }
  | { state: 'unknown' };

/** Who the dates are for. Dates limited to some citizenships count only when the visitor has chosen one of them. */
export interface Audience {
  levels: readonly Level[];
  nationality: string;
}

const EVERYONE: Audience = { levels: [], nationality: '' };

export const appliesTo = (entry: ImportantDate, { levels, nationality }: Audience) =>
  (levels.length === 0 || entry.levels.length === 0 || entry.levels.some((level) => levels.includes(level))) &&
  (entry.countries.length === 0 || entry.countries.includes(nationality));

type Dated = ImportantDate & { date: string };

function dated(scholarship: Scholarship, type: ImportantDate['type'], audience: Audience): Dated[] {
  return scholarship.dates
    .filter((entry): entry is Dated => entry.type === type && entry.date !== null && appliesTo(entry, audience))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Where the scholarship stands today. */
export function status(scholarship: Scholarship, today: string, audience: Audience = EVERYONE): Status {
  const deadlines = dated(scholarship, 'deadline', audience);
  const opens = dated(scholarship, 'opens', audience);
  const next = deadlines.find((entry) => entry.date >= today);
  const nextOpening = opens.find((entry) => entry.date > today);

  if (next) {
    // An opening date belongs to this round only if no earlier deadline sits after it.
    const previous = deadlines.filter((entry) => entry.date < today).at(-1);
    const started = opens.some((entry) => entry.date <= today && (!previous || entry.date > previous.date));
    if (nextOpening && nextOpening.date <= next.date && !started) return { state: 'upcoming', opens: nextOpening };
    return { state: 'open', deadline: next, daysLeft: daysBetween(today, next.date), opensKnown: started };
  }
  if (nextOpening) return { state: 'upcoming', opens: nextOpening };
  const last = deadlines.at(-1);
  return last ? { state: 'closed', deadline: last } : { state: 'unknown' };
}

/** Sorts by what needs attention first: closing soonest, then opening next, then no exact date, then closed. */
export function byDeadline(today: string, audience: Audience = EVERYONE) {
  const rank = { open: 0, upcoming: 1, unknown: 2, closed: 3 };
  const key = (item: Scholarship): [number, string] => {
    const now = status(item, today, audience);
    const date = now.state === 'open' ? now.deadline.date : now.state === 'upcoming' ? now.opens.date : null;
    return [rank[now.state], date ?? ''];
  };
  return (a: Scholarship, b: Scholarship) => {
    const [rankA, dateA] = key(a);
    const [rankB, dateB] = key(b);
    return rankA - rankB || dateA.localeCompare(dateB) || a.name.localeCompare(b.name);
  };
}

function matchesDeadline(scholarship: Scholarship, filters: Filters, today: string): boolean {
  if (filters.deadline === 'any') return true;
  if (filters.deadline.startsWith('month-')) {
    const month = Number(filters.deadline.slice('month-'.length));
    return dated(scholarship, 'deadline', filters).some(
      (entry) => entry.date >= today && Number(entry.date.slice(5, 7)) === month,
    );
  }
  const now = status(scholarship, today, filters);
  if (now.state !== 'open') return false;
  return filters.deadline === 'open' || now.daysLeft <= SOON_DAYS;
}

export function matches(scholarship: Scholarship, filters: Filters, today: string): boolean {
  if (filters.levels.length && !filters.levels.some((level) => scholarship.levels.includes(level))) return false;
  if (filters.nationality && eligibility(scholarship, filters.nationality) === 'no') return false;
  if (filters.funding.length && !filters.funding.includes(scholarship.funding)) return false;
  if (filters.field && scholarship.fields.length && !scholarship.fields.includes(filters.field)) return false;
  if (filters.language !== 'any') {
    const opposite = filters.language === 'required' ? 'not_required' : 'required';
    if (scholarship.languageTest === opposite) return false;
  }
  return matchesDeadline(scholarship, filters, today);
}

export function countActive(filters: Filters): number {
  return (
    Number(filters.levels.length > 0) +
    Number(filters.nationality !== '') +
    Number(filters.funding.length > 0) +
    Number(filters.field !== '') +
    Number(filters.deadline !== 'any') +
    Number(filters.language !== 'any')
  );
}
