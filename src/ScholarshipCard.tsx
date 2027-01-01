import { LEVELS, type Level, type Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { eligibility, SOON_DAYS, status, type Filters } from './filters.ts';
import { FUNDING_LABEL, LEVEL_LABEL, statusText } from './labels.ts';

interface Props {
  scholarship: Scholarship;
  filters: Filters;
  /** Levels whose dates count. Empty means all. */
  levels: readonly Level[];
  today: string;
  showCountry?: boolean;
}

export function ScholarshipCard({ scholarship: item, filters, levels, today, showCountry }: Props) {
  const now = status(item, today, { levels, nationality: filters.nationality });
  const soon = now.state === 'open' && now.daysLeft <= SOON_DAYS;
  return (
    <a className="card" href={`#/${item.hostCountry}/${item.id}`}>
      <strong>{item.name}</strong>
      <span>{showCountry ? countryName(item.hostCountry) : item.provider}</span>
      <span className={`status ${soon ? 'soon' : now.state}`}>{statusText(now)}</span>
      <span className="tags">
        <b>{FUNDING_LABEL[item.funding]}</b>
        {LEVELS.filter((level) => item.levels.includes(level)).map((level) => <b key={level}>{LEVEL_LABEL[level]}</b>)}
      </span>
      {filters.nationality && eligibility(item, filters.nationality) === 'check' && (
        <span>Check eligibility for {countryName(filters.nationality)}</span>
      )}
    </a>
  );
}
