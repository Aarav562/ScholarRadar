import type { Nationality, Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { appliesTo, eligibility, SOON_DAYS, status } from './filters.ts';
import { DATE_LABEL, FIELD_LABEL, formatDate, FUNDING_LABEL, LANGUAGE_LABEL, LEVEL_LABEL, statusText } from './labels.ts';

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
  onBack: () => void;
}

export function ScholarshipDetail({ scholarship: item, nationality, today, onBack }: Props) {
  const now = status(item, today, { levels: [], nationality });
  const soon = now.state === 'open' && now.daysLeft <= SOON_DAYS;
  const fits = nationality ? eligibility(item, nationality) : null;
  const who = whoCanApply(item.nationality);

  return (
    <article>
      <button type="button" className="link back" onClick={onBack}>← {countryName(item.hostCountry)}</button>
      <h2 className="title" tabIndex={-1}>{item.name}</h2>
      <p className="muted">{item.provider}</p>
      <p className={`status big ${soon ? 'soon' : now.state}`}>{statusText(now)}</p>
      <p>{item.summary}</p>
      <a className="primary" href={item.officialUrl} target="_blank" rel="noreferrer">Open official page ↗</a>

      <h3>Important dates{item.cycle && <span> for {item.cycle}</span>}</h3>
      <ol className="dates">
        {item.dates.map((entry, i) => {
          const past = entry.date !== null && entry.date < today;
          const next = (now.state === 'open' && entry === now.deadline) || (now.state === 'upcoming' && entry === now.opens);
          return (
            <li key={i} className={`${past ? 'past' : ''} ${next ? 'next' : ''}`}>
              {entry.date && <span className="when">{formatDate(entry.date)}</span>}
              <span className={entry.date ? 'what' : 'when'}>{entry.label}</span>
              {entry.levels.length > 0 && <span className="muted">{entry.levels.map((level) => LEVEL_LABEL[level]).join(', ')}</span>}
              {entry.note && <span className="muted">{entry.note}</span>}
              {nationality && !appliesTo(entry, { levels: [], nationality }) && <span className="muted">Does not apply to your nationality.</span>}
              <span className="sr-only">{past ? 'Past' : ''} {DATE_LABEL[entry.type]}</span>
            </li>
          );
        })}
      </ol>

      <dl className="facts">
        <dt>Levels</dt>
        <dd>{item.levels.map((level) => LEVEL_LABEL[level]).join(', ')}</dd>
        <dt>Funding</dt>
        <dd>
          {FUNDING_LABEL[item.funding]}
          {item.covers.length > 0 && <ul>{item.covers.map((cover) => <li key={cover}>{cover}</li>)}</ul>}
        </dd>
        <dt>Who can apply</dt>
        <dd>
          {who.length > 220 ? <details><summary>{item.nationality.rule === 'only' ? 'Citizens of the listed countries' : 'Everyone except the listed countries'}</summary>{who}</details> : who}
          {item.nationality.note && <span className="muted block">{item.nationality.note}</span>}
          {fits === 'yes' && <span className="fit yes">Open to citizens of {countryName(nationality)}</span>}
          {fits === 'no' && <span className="fit no">Not open to citizens of {countryName(nationality)}</span>}
          {fits === 'check' && <span className="fit">Check whether {countryName(nationality)} is included</span>}
        </dd>
        <dt>Fields</dt>
        <dd>
          {item.fields.length ? item.fields.map((field) => FIELD_LABEL[field]).join(', ') : 'Any, or not stated'}
          {item.fieldsNote && <span className="muted block">{item.fieldsNote}</span>}
        </dd>
        <dt>Language</dt>
        <dd>
          {LANGUAGE_LABEL[item.languageTest]}
          {item.languageNote && <span className="muted block">{item.languageNote}</span>}
        </dd>
      </dl>

      <p className="muted small">
        We last confirmed these details on {formatDate(item.confirmedOn)}. Dates can change, so check the official page before you apply.
      </p>
    </article>
  );
}
