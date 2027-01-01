/**
 * Checks official scholarship pages and updates data/scholarships.json.
 *
 *   npm run scrape -- --dry-run          fetch pages and say what would happen; no Groq calls, nothing written
 *   npm run scrape -- --only chevening   only these ids, separated by commas
 *   npm run scrape -- --limit 5          at most this many pages sent to Groq
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { scholarshipList, type Scholarship } from '../shared/schema.ts';
import { LIMITS, MAX_EXTRACTIONS, MAX_PAGE_CHARS, RECHECK_DAYS } from './config.ts';
import { createExtractor, DailyLimitError } from './extract.ts';
import { BlockedError, fetchPage } from './fetch.ts';
import { mergeDates } from './merge.ts';
import { renderReport, type Entry } from './report.ts';
import { relevantText } from './text.ts';
import { checkDates } from './validate.ts';

const DATA = 'data/scholarships.json';
const SOURCES = 'data/sources.json';
const WORK = '.scrape';
const STATE = `${WORK}/state.json`;
/** Move "last confirmed" forward this often when nothing changed. Doing it every time would fill the history with noise. */
const CONFIRM_DAYS = 30;

const sourceList = z.array(
  z.strictObject({
    id: z.string(),
    pages: z.array(z.url({ protocol: /^https$/ })).min(1),
    /** "manual" pages refuse bots or can't be read by one. A person has to check them. */
    mode: z.enum(['auto', 'manual']),
    note: z.string(),
  }),
);
const stateSchema = z.record(z.string(), z.object({ hash: z.string(), checkedOn: z.string() }));

const { values: options } = parseArgs({
  options: { 'dry-run': { type: 'boolean', default: false }, only: { type: 'string' }, limit: { type: 'string' } },
});
const dryRun = options['dry-run'];
const only = options.only?.split(',');
const limit = options.limit ? Number(options.limit) : MAX_EXTRACTIONS;
if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit needs a whole number above 0');

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const scholarships = scholarshipList.parse(readJson(DATA));
const sources = sourceList.parse(readJson(SOURCES));
const state = existsSync(STATE) ? stateSchema.parse(readJson(STATE)) : {};

const unknown = only?.filter((id) => !sources.some((source) => source.id === id));
if (unknown?.length) throw new Error(`Unknown id: ${unknown.join(', ')}`);

const apiKey = process.env.GROQ_API_KEY;
if (!dryRun && !apiKey) throw new Error('GROQ_API_KEY is not set. Add it to .env, or use --dry-run.');
const extract = apiKey && !dryRun ? createExtractor(apiKey) : null;

const today = new Date().toISOString().slice(0, 10);
const daysSince = (date: string) => (Date.parse(today) - Date.parse(date)) / 86_400_000;
const checkedOn = (id: string) => state[id]?.checkedOn ?? '';

const due = sources
  .filter(({ id, mode }) => (only ? only.includes(id) : mode === 'auto' && (!state[id] || daysSince(checkedOn(id)) >= RECHECK_DAYS)))
  .sort((a, b) => checkedOn(a.id).localeCompare(checkedOn(b.id)));

// Pages from different sites load side by side. fetchPage keeps requests to one site slow and in order.
const fetched = new Map(
  due.map(({ id, pages }) => {
    const text = Promise.all(pages.map(fetchPage)).then((texts) => texts.join('\n\n'));
    text.catch(() => undefined); // Handled in the loop below.
    return [id, text];
  }),
);

const entries: Entry[] = [];
let sent = 0;
let tokens = 0;
let confirmed = 0;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function replace(next: Scholarship) {
  scholarships[scholarships.findIndex((item) => item.id === next.id)] = next;
}

function confirm(scholarship: Scholarship) {
  if (daysSince(scholarship.confirmedOn) < CONFIRM_DAYS) return;
  replace({ ...scholarship, confirmedOn: today });
  confirmed += 1;
}

for (const { id } of due) {
  const scholarship = scholarships.find((item) => item.id === id);
  if (!scholarship) throw new Error(`${SOURCES} lists ${id}, but ${DATA} does not`);
  const entry: Entry = { id, name: scholarship.name, url: scholarship.officialUrl, changes: [], problems: [] };

  let page: string;
  try {
    page = await fetched.get(id)!;
  } catch (error) {
    entry.error = `${error instanceof BlockedError ? 'Refuses bots' : 'Failed'}: ${(error as Error).message}`;
    entries.push(entry);
    state[id] = { hash: state[id]?.hash ?? '', checkedOn: today };
    console.log(`fail       ${id}: ${entry.error}`);
    continue;
  }

  const hash = createHash('sha256').update(page).digest('hex');
  if (hash === state[id]?.hash && !only) {
    state[id] = { hash, checkedOn: today };
    confirm(scholarship);
    console.log(`unchanged  ${id}`);
    continue;
  }
  if (!extract) {
    console.log(`would read ${id} (${page.length} characters)`);
    continue;
  }
  if (sent >= limit || sent >= LIMITS.requestsPerDay || tokens > LIMITS.tokensPerDay * 0.9) {
    console.log(`later      ${id}: this run's limit is reached`);
    continue;
  }

  const started = Date.now();
  sent += 1;
  try {
    const { result, usage } = await extract(scholarship, relevantText(page, MAX_PAGE_CHARS), today);
    tokens += usage.tokens;
    if (!result.about_this_scholarship) throw new Error('the page no longer seems to describe this scholarship');
    const { dates, problems } = checkDates(result, page, today, scholarship.dates);
    const merged = mergeDates(scholarship, dates, result.cycle, page, today);
    entry.changes = merged.changes;
    entry.problems = problems;
    if (merged.changes.length) replace(merged.scholarship);
    else confirm(scholarship);
    state[id] = { hash, checkedOn: today };
    console.log(`read       ${id}: ${merged.changes.length} changes, ${problems.length} rejected, ${usage.tokens} tokens`);
    const wait = Math.max((usage.tokens / LIMITS.tokensPerMinute) * 60_000, 60_000 / LIMITS.requestsPerMinute);
    if (id !== due.at(-1)?.id && sent < limit) await pause(Math.max(0, wait - (Date.now() - started)));
  } catch (error) {
    if (error instanceof DailyLimitError) {
      console.log(`stopped    ${error.message}. The rest wait for the next run.`);
      break;
    }
    entry.error = (error as Error).message.slice(0, 300);
    state[id] = { hash: state[id]?.hash ?? '', checkedOn: today };
    console.log(`fail       ${id}: ${entry.error}`);
  }
  entries.push(entry);
}

const changed = entries.filter((entry) => entry.changes.length).length;
const failed = entries.filter((entry) => entry.error).length;
console.log(`\n${due.length} due, ${sent} sent to Groq (${tokens} tokens), ${changed} changed, ${failed} failed`);

if (!dryRun) {
  mkdirSync(WORK, { recursive: true });
  writeFileSync(DATA, `${JSON.stringify(scholarshipList.parse(scholarships), null, 2)}\n`);
  writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`);
  writeFileSync(`${WORK}/report.md`, renderReport(entries, confirmed));
}
