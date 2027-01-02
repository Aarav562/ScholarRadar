import { ChevronRight } from 'lucide-react';
import { LEVELS, type Level, type Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { deadlineLines, tone } from './deadline.ts';
import { eligibility, status, type Filters } from './filters.ts';
import { Flag } from './Flag.tsx';
import { FUNDING_LABEL, LEVEL_LABEL } from './labels.ts';

interface Props {
  scholarship: Scholarship;
  filters: Filters;
  /** Levels whose dates count. Empty means all. */
  levels: readonly Level[];
  today: string;
  /** Leave out the country where the whole list is about one. */
  showCountry?: boolean;
  /** Where the details open. */
  href?: string;
  current?: boolean;
}

export function ScholarshipRow({ scholarship: item, filters, levels, today, showCountry, href, current }: Props) {
  const now = status(item, today, { levels, nationality: filters.nationality });
  const [date, note] = deadlineLines(now);
  const check = filters.nationality !== '' && eligibility(item, filters.nationality) === 'check';
  return (
    <a className={`row ${showCountry ? 'with-flag' : ''}`} href={href ?? `#/${item.hostCountry}/${item.id}`} aria-current={current || undefined}>
      {showCountry && <Flag code={item.hostCountry} />}
      <span className="row-main">
        <strong>{item.name}</strong>
        <span>{showCountry && <>{countryName(item.hostCountry)}<i aria-hidden="true"> · </i></>}{item.provider}</span>
      </span>
      <span className="row-meta">
        <span className={item.funding === 'full' ? 'full' : undefined}>{FUNDING_LABEL[item.funding]}</span>
        <span>{LEVELS.filter((level) => item.levels.includes(level)).map((level) => LEVEL_LABEL[level]).join(', ')}</span>
        {check && <span className="row-check">Check if {countryName(filters.nationality)} is eligible</span>}
      </span>
      <span className={`row-date ${tone(now)}`}>
        <span>{date}</span>
        <span>{note}</span>
      </span>
      <ChevronRight className="row-go" size={16} aria-hidden="true" />
    </a>
  );
}
