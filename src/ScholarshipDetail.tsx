import { ArrowLeft, ArrowUpRight, CircleAlert, CircleCheck, CircleHelp } from 'lucide-react';
import type { Nationality, Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { daysLeft, tone } from './deadline.ts';
import { appliesTo, eligibility, status } from './filters.ts';
import { Flag } from './Flag.tsx';
import { DATE_LABEL, FIELD_LABEL, formatDate, FUNDING_LABEL, LANGUAGE_LABEL, LEVEL_LABEL } from './labels.ts';

function whoCanApply({ rule, countries, groups }: Nationality): string {
  if (rule === 'unknown') return 'Depends on your country';
  if (rule === 'all') return 'All nationalities';
  const parts = [...groups.map((group) => (group === 'Africa' ? 'African countries' : `${group} countries`)), ...countries.map(countryName).sort()];
  return `${rule === 'only' ? 'Citizens of' : 'Everyone except citizens of'} ${new Intl.ListFormat('en').format(parts)}`;
}

interface Props {
  scholarship: Scholarship;
  nationality: string;
  today: string;
  /** Where the back button goes. */
  backLabel: string;
  onBack: () => void;
}

export function ScholarshipDetail({ scholarship: item, nationality, today, backLabel, onBack }: Props) {
  const now = status(item, today, { levels: [], nationality });
  const fits = nationality ? eligibility(item, nationality) : null;
  const who = whoCanApply(item.nationality);
  const [when, note] =
    now.state === 'open' ? [`Closes ${formatDate(now.deadline.date!)}`, daysLeft(now.daysLeft)]
    : now.state === 'upcoming' ? [`Opens ${formatDate(now.opens.date!)}`, '']
    : now.state === 'closed' ? [`Closed ${formatDate(now.deadline.date!)}`, 'No date yet for the next round']
    : ['No exact deadline published', ''];

  return (
    <article>
      <button type="button" className="back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> {backLabel}</button>
      <p className="detail-place"><Flag code={item.hostCountry} /> {countryName(item.hostCountry)}</p>
      <h2 className="title" tabIndex={-1}>{item.name}</h2>
      <p className="lede">{item.provider}</p>

      <div className={`detail-status ${tone(now)}`}>
        <p><strong>{when}</strong>{note && <span>{note}</span>}</p>
        <a className="primary" href={item.officialUrl} target="_blank" rel="noreferrer">Official page <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
      </div>

      {fits === 'yes' && <p className="fit yes"><CircleCheck size={16} aria-hidden="true" /> Open to citizens of {countryName(nationality)}</p>}
      {fits === 'no' && <p className="fit no"><CircleAlert size={16} aria-hidden="true" /> Not open to citizens of {countryName(nationality)}</p>}
      {fits === 'check' && <p className="fit"><CircleHelp size={16} aria-hidden="true" /> Check whether {countryName(nationality)} is included</p>}

      <p className="summary">{item.summary}</p>

      <section className="block">
        <h3>Important dates{item.cycle && <span> {item.cycle}</span>}</h3>
        {item.dates.length === 0 && <p className="hint">The official page gives no dates yet.</p>}
        <ol className="dates">
          {item.dates.map((entry, i) => {
            const past = entry.date !== null && entry.date < today;
            const next = (now.state === 'open' && entry === now.deadline) || (now.state === 'upcoming' && entry === now.opens);
            return (
              <li key={i} className={`${past ? 'past' : ''} ${next ? `next ${tone(now)}` : ''}`}>
                <span className="when">{entry.date ? formatDate(entry.date) : 'No exact date'}</span>
                <span className="what">{entry.label}</span>
                {entry.levels.length > 0 && <span className="aside">{entry.levels.map((level) => LEVEL_LABEL[level]).join(', ')}</span>}
                {entry.note && <span className="aside">{entry.note}</span>}
                {nationality && !appliesTo(entry, { levels: [], nationality }) && <span className="aside">Does not apply to your nationality.</span>}
                <span className="sr-only">{past ? 'Past' : ''} {DATE_LABEL[entry.type]}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="block">
        <h3>Details</h3>
        <dl className="facts">
          <dt>Levels</dt>
          <dd>{item.levels.map((level) => LEVEL_LABEL[level]).join(', ')}</dd>
          <dt>Funding</dt>
          <dd>
            <span className={item.funding === 'full' ? 'full' : undefined}>{FUNDING_LABEL[item.funding]}</span>
            {item.covers.length > 0 && <ul>{item.covers.map((cover) => <li key={cover}>{cover}</li>)}</ul>}
          </dd>
          <dt>Who can apply</dt>
          <dd>
            {who.length > 220 ? <details><summary>{item.nationality.rule === 'only' ? 'Citizens of the listed countries' : 'Everyone except the listed countries'}</summary>{who}</details> : who}
            {item.nationality.note && <span className="aside">{item.nationality.note}</span>}
          </dd>
          <dt>Fields</dt>
          <dd>
            {item.fields.length ? item.fields.map((field) => FIELD_LABEL[field]).join(', ') : 'Any, or not stated'}
            {item.fieldsNote && <span className="aside">{item.fieldsNote}</span>}
          </dd>
          <dt>Language</dt>
          <dd>
            {LANGUAGE_LABEL[item.languageTest]}
            {item.languageNote && <span className="aside">{item.languageNote}</span>}
          </dd>
        </dl>
      </section>

      <p className="hint confirmed">
        We last confirmed these details on {formatDate(item.confirmedOn)}. Dates can change, so check the official page before you apply.
      </p>
    </article>
  );
}
