import { SOON_DAYS, type Status } from './filters.ts';
import { formatDate } from './labels.ts';

export const CRITICAL_DAYS = 7;

export type Tone = 'critical' | 'soon' | 'open' | 'quiet';

/** How loudly a deadline should be shown. */
export function tone(status: Status): Tone {
  if (status.state !== 'open') return status.state === 'upcoming' ? 'open' : 'quiet';
  if (status.daysLeft <= CRITICAL_DAYS) return 'critical';
  return status.daysLeft <= SOON_DAYS ? 'soon' : 'open';
}

export function daysLeft(days: number): string {
  return days === 0 ? 'Closes today' : days === 1 ? '1 day left' : `${days} days left`;
}

/** The two lines of a list row: the date, and what it means. */
export function deadlineLines(status: Status): [main: string, note: string] {
  switch (status.state) {
    case 'open': return [formatDate(status.deadline.date!), daysLeft(status.daysLeft)];
    case 'upcoming': return [formatDate(status.opens.date!), 'Opens'];
    case 'closed': return [formatDate(status.deadline.date!), 'Closed'];
    case 'unknown': return ['No exact date', 'See details'];
  }
}
