import { describe, expect, it } from 'vitest';
import { scholarship as schema, type ImportantDate, type Scholarship } from '../shared/schema.ts';
import { byDeadline, eligibility, localToday, matches, NO_FILTERS, status } from '../src/filters.ts';

const TODAY = '2027-01-10';

const date = (type: ImportantDate['type'], day: string | null, levels: ImportantDate['levels'] = []): ImportantDate => ({
  type, date: day, label: type, levels, countries: [], note: '', quote: '',
});

const make = (changes: Partial<Scholarship> = {}): Scholarship => ({
  id: 'sample', name: 'Sample', provider: 'Provider', hostCountry: 'DEU', levels: ['graduate', 'phd'],
  summary: 'Summary', officialUrl: 'https://example.org/', funding: 'full', covers: [],
  nationality: { rule: 'all', countries: [], groups: [], note: '' }, fields: [], fieldsNote: '',
  languageTest: 'unknown', languageNote: '', dates: [], cycle: '', confirmedOn: '2026-12-31', ...changes,
});

const nat = (rule: Scholarship['nationality']['rule'], countries: string[] = [], groups: string[] = []) =>
  make({ nationality: { rule, countries, groups, note: '' } });

describe('eligibility', () => {
  it.each([
    [nat('all'), 'IND', 'yes'],
    [nat('only', ['IND']), 'IND', 'yes'],
    [nat('only', ['IND']), 'FRA', 'no'],
    [nat('except', [], ['EU']), 'FRA', 'no'],
    [nat('except', [], ['EU']), 'IND', 'yes'],
    [nat('only', ['USA'], ['Commonwealth']), 'KEN', 'yes'],
    [nat('unknown'), 'IND', 'check'],
  ] as const)('case %#', (item, country, expected) => expect(eligibility(item, country)).toBe(expected));
});

describe('status', () => {
  it('counts the deadline day itself as open', () => {
    expect(status(make({ dates: [date('deadline', TODAY)] }), TODAY)).toMatchObject({ state: 'open', daysLeft: 0 });
  });
  it('is closed the day after', () => {
    expect(status(make({ dates: [date('deadline', '2027-01-09')] }), TODAY).state).toBe('closed');
  });
  it('is upcoming before the opening date', () => {
    expect(status(make({ dates: [date('opens', '2027-02-01'), date('deadline', '2027-03-01')] }), TODAY).state).toBe('upcoming');
  });
  it('is upcoming between two rounds', () => {
    const dates = [date('opens', '2026-10-01'), date('deadline', '2026-11-01'), date('opens', '2027-02-01'), date('deadline', '2027-03-01')];
    expect(status(make({ dates }), TODAY).state).toBe('upcoming');
  });
  it('is unknown without announced dates', () => {
    expect(status(make({ dates: [date('deadline', null)] }), TODAY).state).toBe('unknown');
  });
  it('uses only the dates for the chosen level', () => {
    const item = make({ dates: [date('deadline', '2026-12-01', ['graduate']), date('deadline', '2027-02-01', ['phd'])] });
    expect(status(item, TODAY, { levels: ['graduate'], nationality: '' }).state).toBe('closed');
    expect(status(item, TODAY, { levels: ['phd'], nationality: '' }).state).toBe('open');
  });
});

describe('dates for some people only', () => {
  it('ignores follow-up steps', () => {
    const item = make({ dates: [date('deadline', '2026-11-01'), date('step', '2027-07-08')] });
    expect(status(item, TODAY).state).toBe('closed');
  });
  it('uses a country-limited deadline only for that country', () => {
    const limited = { ...date('deadline', '2027-01-20'), countries: ['TWN'] };
    const item = make({ dates: [date('deadline', '2026-11-30'), limited] });
    expect(status(item, TODAY).state).toBe('closed');
    expect(status(item, TODAY, { levels: [], nationality: 'IND' }).state).toBe('closed');
    expect(status(item, TODAY, { levels: [], nationality: 'TWN' }).state).toBe('open');
  });
});

describe('matches', () => {
  const check = (item: Scholarship, changes: Partial<typeof NO_FILTERS>) => matches(item, { ...NO_FILTERS, ...changes }, TODAY);

  it('keeps everything without filters', () => expect(check(make(), {})).toBe(true));
  it('filters by level', () => {
    expect(check(make(), { levels: ['undergraduate'] })).toBe(false);
    expect(check(make(), { levels: ['undergraduate', 'phd'] })).toBe(true);
  });
  it('keeps unknown nationality and language rules', () => {
    expect(check(nat('unknown'), { nationality: 'IND', language: 'not_required' })).toBe(true);
  });
  it('removes the opposite language rule', () => {
    expect(check(make({ languageTest: 'required' }), { language: 'not_required' })).toBe(false);
  });
  it('treats an empty field list as any field', () => {
    expect(check(make(), { field: 'law' })).toBe(true);
    expect(check(make({ fields: ['arts'] }), { field: 'law' })).toBe(false);
  });
  it('separates closing soon from open', () => {
    const item = make({ dates: [date('deadline', '2027-03-15')] });
    expect(check(item, { deadline: 'open' })).toBe(true);
    expect(check(item, { deadline: 'soon' })).toBe(false);
    expect(check(item, { deadline: 'month-3' })).toBe(true);
    expect(check(item, { deadline: 'month-4' })).toBe(false);
  });
  it('requires every filter to match', () => {
    const item = make({ dates: [date('deadline', '2027-01-20')], funding: 'partial' });
    expect(check(item, { deadline: 'soon', funding: ['partial'], levels: ['phd'] })).toBe(true);
    expect(check(item, { deadline: 'soon', funding: ['full'], levels: ['phd'] })).toBe(false);
  });
});

describe('schema', () => {
  it('accepts a valid record', () => expect(schema.safeParse(make()).success).toBe(true));
  it.each([
    ['impossible date', make({ confirmedOn: '2027-02-30' })],
    ['http link', make({ officialUrl: 'http://example.org' })],
    ['"only" without countries', nat('only')],
    ['date for a level not offered', make({ dates: [date('deadline', TODAY, ['undergraduate'])] })],
  ])('rejects %s', (_name, item) => expect(schema.safeParse(item).success).toBe(false));
});

it('uses the local calendar day', () => {
  expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
});

it('sorts by what needs attention first', () => {
  const closed = make({ name: 'closed', dates: [date('deadline', '2026-12-01')] });
  const unknown = make({ name: 'unknown', dates: [date('deadline', null)] });
  const upcoming = make({ name: 'upcoming', dates: [date('opens', '2027-02-01'), date('deadline', '2027-02-02')] });
  const later = make({ name: 'later', dates: [date('deadline', '2027-06-01')] });
  const sooner = make({ name: 'sooner', dates: [date('deadline', '2027-02-01')] });
  const order = [closed, unknown, upcoming, later, sooner].sort(byDeadline(TODAY)).map((item) => item.name);
  expect(order).toEqual(['sooner', 'later', 'upcoming', 'unknown', 'closed']);
});
