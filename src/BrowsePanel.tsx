import type { ReactNode } from 'react';
import type { Scholarship } from '../shared/schema.ts';
import { byDeadline, status, type Filters, type Status } from './filters.ts';
import { ScholarshipRow } from './ScholarshipRow.tsx';
import { findScholarships } from './search.ts';
import { SearchField } from './SearchField.tsx';

interface Props {
  scholarships: readonly Scholarship[];
  /** The one whose details are open. */
  current: string | undefined;
  filters: Filters;
  today: string;
  search: string;
  activeFilters: ReactNode;
  /** Opens the filters. */
  tools: ReactNode;
  onSearch: (text: string) => void;
  onClear: () => void;
}

const GROUPS: [state: Status['state'], title: string][] = [
  ['open', 'Open, closing soonest first'],
  ['upcoming', 'Opening later'],
  ['unknown', 'No exact deadline published'],
  ['closed', 'Closed for this round'],
];

/** Every matching scholarship in one list, without the globe. */
export function BrowsePanel({ scholarships, current, filters, today, search, activeFilters, tools, onSearch, onClear }: Props) {
  const found = findScholarships(scholarships, search, true).sort(byDeadline(today, filters));
  return (
    <div className="browse-page">
      <div className="browse-head">
        {tools}
        <div>
          <h1 className="title" tabIndex={-1}>Browse scholarships</h1>
          <p className="lede" role="status">{found.length} scholarship{found.length === 1 ? '' : 's'}{(activeFilters || search.trim()) && ' found'}</p>
        </div>
        <SearchField value={search} placeholder="Search name, provider or country" onChange={onSearch} />
      </div>
      {activeFilters}
      {found.length === 0 && (
        <div className="empty">
          <h2>{search.trim() ? `Nothing matches “${search.trim()}”` : 'No scholarship fits all of these filters'}</h2>
          <p>{activeFilters ? 'Remove a filter to see more.' : 'Check the spelling, or try the country’s name.'}</p>
          <button type="button" className="secondary" onClick={() => { onClear(); onSearch(''); }}>Show all scholarships</button>
        </div>
      )}
      {GROUPS.map(([state, title]) => {
        const items = found.filter((item) => status(item, today, filters).state === state);
        return items.length > 0 && (
          <section className="block" key={state}>
            <h2>{title} <span>{items.length}</span></h2>
            <ul className="rows">
              {items.map((item) => (
                <li key={item.id}>
                  <ScholarshipRow scholarship={item} filters={filters} levels={filters.levels} today={today} showCountry href={`#/browse/${item.id}`} current={item.id === current} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
