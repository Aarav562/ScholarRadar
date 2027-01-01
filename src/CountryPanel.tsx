import { useState, type ReactNode } from 'react';
import { LEVELS, type Level, type Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { byDeadline, type Filters } from './filters.ts';
import { LEVEL_LABEL } from './labels.ts';
import { ScholarshipCard } from './ScholarshipCard.tsx';

interface Props {
  country: string;
  scholarships: readonly Scholarship[];
  /** How many the country has before filtering. */
  total: number;
  filters: Filters;
  today: string;
  activeFilters: ReactNode;
  onBack: () => void;
  onClear: () => void;
  /** How many scholarships in other countries are open to this country's citizens. */
  abroad: number;
  onAbroad: () => void;
}

export function CountryPanel({ country, scholarships, total, filters, today, activeFilters, onBack, onClear, abroad, onAbroad }: Props) {
  const [chosen, setChosen] = useState<Level | 'all'>('all');
  const offered = LEVELS.filter((level) => scholarships.some((item) => item.levels.includes(level)));
  // A filter can remove the chosen level, so fall back to all.
  const tab = chosen !== 'all' && offered.includes(chosen) ? chosen : 'all';
  const levels = tab === 'all' ? filters.levels : [tab];
  const shown = scholarships
    .filter((item) => tab === 'all' || item.levels.includes(tab))
    .sort(byDeadline(today, { levels, nationality: filters.nationality }));

  return (
    <div>
      <button type="button" className="link back" onClick={onBack}>← All countries</button>
      <h2 className="title" tabIndex={-1}>{countryName(country)}</h2>
      {activeFilters}

      {total === 0 && <p className="empty">We haven’t found a scholarship for studying here that an official page confirms.</p>}
      {total > 0 && scholarships.length === 0 && (
        <div className="empty">
          <p>{total === 1 ? 'The one scholarship here doesn’t match your filters.' : `None of the ${total} scholarships here match your filters.`}</p>
          <button type="button" className="primary" onClick={onClear}>Clear filters</button>
        </div>
      )}

      {offered.length > 1 && (
        <div className="tabs" role="group" aria-label="Study level">
          {(['all', ...offered] as const).map((level) => (
            <button key={level} type="button" aria-pressed={tab === level} onClick={() => setChosen(level)}>
              {level === 'all' ? 'All' : LEVEL_LABEL[level]}{' '}
              <span>{level === 'all' ? scholarships.length : scholarships.filter((item) => item.levels.includes(level)).length}</span>
            </button>
          ))}
        </div>
      )}

      {shown.length > 0 && (
        <ul className="cards">
          {shown.map((item) => <li key={item.id}><ScholarshipCard scholarship={item} filters={filters} levels={levels} today={today} /></li>)}
        </ul>
      )}

      {abroad > 0 && (
        <section className="abroad">
          <h3>From {countryName(country)}?</h3>
          <p className="muted">{abroad} scholarship{abroad === 1 ? '' : 's'} in other countries {abroad === 1 ? 'is' : 'are'} open to you.</p>
          <button type="button" className="secondary" onClick={onAbroad}>Show scholarships abroad</button>
        </section>
      )}
    </div>
  );
}
