import { z } from 'zod';

export const LEVELS = ['undergraduate', 'graduate', 'phd'] as const;
export const FUNDING = ['full', 'partial', 'tuition', 'varies'] as const;
export const FIELDS = [
  'engineering', 'computing', 'science', 'medicine', 'business',
  'law', 'social', 'arts', 'education', 'agriculture',
] as const;
export const LANGUAGE_TEST = ['required', 'not_required', 'varies', 'unknown'] as const;
/** "step" is a later due date for people who have already applied, or for a special group. It never makes a scholarship count as open. */
export const DATE_TYPES = ['opens', 'deadline', 'step', 'interview', 'results', 'start'] as const;

export type Level = (typeof LEVELS)[number];
export type Funding = (typeof FUNDING)[number];
export type Field = (typeof FIELDS)[number];
export type LanguageTest = (typeof LANGUAGE_TEST)[number];
export type DateType = (typeof DATE_TYPES)[number];

const isRealDate = (value: string) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate, 'not a real calendar date');

const countryCode = z.string().regex(/^[A-Z]{3}$/);
const httpsUrl = z.url({ protocol: /^https$/ });

export const importantDate = z.strictObject({
  type: z.enum(DATE_TYPES),
  /** null when the date is not announced, or is not a single day. The note says which. */
  date: isoDate.nullable(),
  label: z.string().min(1),
  /** Levels this date applies to. Empty means all of the scholarship's levels. */
  levels: z.array(z.enum(LEVELS)),
  /** Citizenships this date is limited to. Empty means everyone. */
  countries: z.array(countryCode),
  note: z.string(),
  /** Wording on the official page that supports the date. */
  quote: z.string(),
});

export const nationality = z.strictObject({
  rule: z.enum(['all', 'only', 'except', 'unknown']),
  countries: z.array(countryCode),
  /** Names from shared/groups.ts, expanded when filtering. */
  groups: z.array(z.string()),
  note: z.string(),
});

export const scholarship = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name: z.string().min(1),
    provider: z.string().min(1),
    hostCountry: countryCode,
    levels: z.array(z.enum(LEVELS)).min(1),
    summary: z.string().min(1),
    officialUrl: httpsUrl,
    funding: z.enum(FUNDING),
    covers: z.array(z.string()),
    nationality,
    /** Empty means any field. */
    fields: z.array(z.enum(FIELDS)),
    fieldsNote: z.string(),
    languageTest: z.enum(LANGUAGE_TEST),
    languageNote: z.string(),
    dates: z.array(importantDate),
    cycle: z.string(),
    /** The day the details were last confirmed on the official page. */
    confirmedOn: isoDate,
  })
  .superRefine((value, ctx) => {
    const { rule, countries, groups } = value.nationality;
    const listed = countries.length + groups.length > 0;
    if ((rule === 'only' || rule === 'except') !== listed) {
      ctx.addIssue({ code: 'custom', path: ['nationality'], message: `rule "${rule}" does not fit the country list` });
    }
    value.dates.forEach((entry, i) => {
      if (entry.levels.some((level) => !value.levels.includes(level))) {
        ctx.addIssue({ code: 'custom', path: ['dates', i, 'levels'], message: 'level not offered by this scholarship' });
      }
    });
  });

export const scholarshipList = z.array(scholarship);

export type ImportantDate = z.infer<typeof importantDate>;
export type Nationality = z.infer<typeof nationality>;
export type Scholarship = z.infer<typeof scholarship>;
