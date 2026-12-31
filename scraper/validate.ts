import { MONTHS } from '../src/labels.ts';
import type { Extraction, ExtractedDate } from './extract.ts';

/** Same wording, ignoring case, spacing, table lines and curly quotes. */
export const normalise = (text: string) =>
  text
    .replace(/[|\u200b\ufeff]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** True if the quote names the date's day and month, and any year it gives includes the date's year. */
export function quoteContainsDate(quote: string, date: string): boolean {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const text = normalise(quote);
  const name = MONTHS[month - 1]!.toLowerCase();
  const names = `(?:${name}|${name.slice(0, 3)}${name === 'september' ? '|sept' : ''})\\.?`;
  const dayPattern = `0?${day}(?:st|nd|rd|th)?`;
  // Ranges share a month or a year: "20 January to 1 February", "Nov. 1 - 30".
  const between = `(?:\\s*(?:-|to|and|until)\\s*\\d{1,2}(?:st|nd|rd|th)?)?`;
  const dayFirst = new RegExp(`(?<!\\d)${dayPattern}${between}(?:\\s+of)?\\s+${names}(?![a-z])`);
  const monthFirst = new RegExp(`(?<![a-z])${names},?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\s*(?:-|to|and)\\s*)?${dayPattern}(?!\\d)`);
  const numeric = new RegExp(`(?<!\\d)(?:${year}[-/.]0?${month}[-/.]0?${day}|0?${day}[/.]0?${month}[/.]${year})(?!\\d)`);
  if (numeric.test(text)) return true;
  if (!dayFirst.test(text) && !monthFirst.test(text)) return false;
  const years = text.match(/(?<!\d)20\d\d(?!\d)/g);
  return !years || years.includes(String(year));
}

export interface Checked {
  dates: ExtractedDate[];
  /** Why dates were rejected, for the report. */
  problems: string[];
}

/** The model sometimes lists these as due dates, even when told not to. */
const ELIGIBILITY = /\bconferred\b|\bborn\b|date of birth|years of age|years old|\bas of\b/i;
const EVENT = /webinar|info(rmation)? session|open day|q&a/i;

const YEAR_MS = 365 * 86_400_000;

/** Keeps only the dates that the page itself supports. */
export function checkDates(extraction: Extraction, pageText: string, today: string): Checked {
  const page = normalise(pageText);
  const problems: string[] = [];
  const dates = extraction.dates.filter((entry) => {
    const reject = (reason: string) => {
      problems.push(`${entry.label} (${entry.date ?? 'no date'}): ${reason}`);
      return false;
    };
    const quote = normalise(entry.quote);
    if (quote.length < 5 || !page.includes(quote)) return reject('the quote is not on the page');
    if (entry.date === null) return true;
    if (EVENT.test(entry.label + entry.quote)) return reject('an event, not an application date');
    if ((entry.type === 'deadline' || entry.type === 'step') && ELIGIBILITY.test(entry.quote)) return reject('an eligibility rule, not a due date');
    if (!quoteContainsDate(entry.quote, entry.date)) return reject('the quote does not contain this date');
    if (Math.abs(Date.parse(entry.date) - Date.parse(today)) > 2 * YEAR_MS) return reject('more than two years away');
    return true;
  });

  const exact = (type: ExtractedDate['type']) => dates.flatMap((entry) => (entry.type === type && entry.date ? [entry.date] : [])).sort();
  const opens = exact('opens')[0];
  const lastDeadline = exact('deadline').at(-1);
  if (opens && lastDeadline && opens > lastDeadline) {
    // Next year's opening can follow this year's deadline, so this is only a warning.
    problems.push(`Applications open (${opens}) after the last deadline (${lastDeadline}). Check that both are for the same round.`);
  }
  return { dates, problems };
}
