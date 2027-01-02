import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { LEVELS, type Level, type Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { byDeadline, type Filters } from './filters.ts';
import { Flag } from './Flag.tsx';
import { LEVEL_LABEL } from './labels.ts';
import { ScholarshipRow } from './ScholarshipRow.tsx';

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
  const name = countryName(country);

  return (
    <div>
      <button type="button" className="back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> All countries</button>
      <div className="country-head">
        <Flag code={country} size={42} />
        <div>
          <h2 className="title" tabIndex={-1}>{name}</h2>
          <p className="lede" role="status">
            {activeFilters && total > 0
              ? `${scholarships.length} of ${total} scholarship${total === 1 ? '' : 's'} match${scholarships.length === 1 ? 'es' : ''} your filters`
              : total === 0 ? 'No scholarships listed' : `${total} scholarship${total === 1 ? '' : 's'}`}
          </p>
        </div>
      </div>
      {activeFilters}

      {total === 0 && <div className="empty"><p>We haven’t found a scholarship for studying here that an official page confirms.</p></div>}
      {total > 0 && scholarships.length === 0 && (
        <div className="empty">
          <h3>{total === 1 ? 'The one scholarship here doesn’t fit your filters' : `None of the ${total} scholarships here fit your filters`}</h3>
          <button type="button" className="secondary" onClick={onClear}>Clear filters</button>
        </div>
      )}

      {scholarships.length > 1 && offered.length > 1 && (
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
        <ul className="rows">
          {shown.map((item) => <li key={item.id}><ScholarshipRow scholarship={item} filters={filters} levels={levels} today={today} /></li>)}
        </ul>
      )}

      {abroad > 0 && (
        <section className="block abroad">
          <h3>Are you from {name}?</h3>
          <p>{abroad} scholarship{abroad === 1 ? '' : 's'} in other countries accept{abroad === 1 ? 's' : ''} your nationality.</p>
          <button type="button" className="secondary" onClick={onAbroad}>Show scholarships abroad</button>
        </section>
      )}
    </div>
  );
}
