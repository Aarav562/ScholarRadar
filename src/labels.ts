import type { DateType, Field, Funding, LanguageTest, Level } from '../shared/schema.ts';
import type { Status } from './filters.ts';

export const LEVEL_LABEL: Record<Level, string> = { undergraduate: 'Undergraduate', graduate: 'Graduate', phd: 'PhD' };

export const FUNDING_LABEL: Record<Funding, string> = {
  full: 'Fully funded',
  partial: 'Partly funded',
  tuition: 'Tuition only',
  varies: 'Amount varies',
};

export const FIELD_LABEL: Record<Field, string> = {
  engineering: 'Engineering',
  computing: 'Computing',
  science: 'Natural sciences and maths',
  medicine: 'Medicine and health',
  business: 'Business and economics',
  law: 'Law',
  social: 'Social sciences',
  arts: 'Arts and humanities',
  education: 'Education',
  agriculture: 'Agriculture and environment',
};

export const LANGUAGE_LABEL: Record<LanguageTest, string> = {
  required: 'Language proof required',
  not_required: 'No language test',
  varies: 'Depends on programme or country',
  unknown: 'Not stated. Check the official page.',
};

export const DATE_LABEL: Record<DateType, string> = {
  opens: 'Opens',
  deadline: 'Deadline',
  step: 'Follow-up',
  interview: 'Interviews',
  results: 'Results',
  start: 'Start',
};

export const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2000, i, 1)).toLocaleDateString('en', { month: 'long', timeZone: 'UTC' }),
);

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function statusText(status: Status): string {
  switch (status.state) {
    case 'open': {
      const left = status.daysLeft === 0 ? 'today' : status.daysLeft === 1 ? '1 day left' : `${status.daysLeft} days left`;
      return `Closes ${formatDate(status.deadline.date!)} (${left})`;
    }
    case 'upcoming':
      return `Opens ${formatDate(status.opens.date!)}`;
    case 'closed':
      return `Closed ${formatDate(status.deadline.date!)}`;
    case 'unknown':
      return 'No exact deadline yet';
  }
}
