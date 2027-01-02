import { ArrowRight, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Scholarship } from '../shared/schema.ts';
import { ALL_COUNTRIES } from './countries.ts';
import { byDeadline, status, type Filters } from './filters.ts';
import { Flag } from './Flag.tsx';
import { ScholarshipRow } from './ScholarshipRow.tsx';
import { findCountries, findScholarships } from './search.ts';
import { SearchField } from './SearchField.tsx';

const SOONEST = 5;
const MAX_FOUND = 20;

interface Props {
  scholarships: readonly Scholarship[];
  counts: ReadonlyMap<string, number>;
  filters: Filters;
  today: string;
  search: string;
  activeFilters: ReactNode;
  onSearch: (text: string) => void;
  onClear: () => void;
}

export function HomePanel({ scholarships, counts, filters, today, search, activeFilters, onSearch, onClear }: Props) {
  const query = search.trim();
  const order = byDeadline(today, filters);
  const countries = query ? findCountries(query) : ALL_COUNTRIES;
  const withSome = countries.filter(({ code }) => counts.has(code));
  const without = countries.filter(({ code }) => !counts.has(code));
  const found = query ? findScholarships(scholarships, query).sort(order) : [];
  const open = query ? [] : scholarships.filter((item) => status(item, today, filters).state === 'open').sort(order);

  const rows = (items: Scholarship[]) => (
    <ul className="rows">
      {items.map((item) => <li key={item.id}><ScholarshipRow scholarship={item} filters={filters} levels={filters.levels} today={today} showCountry /></li>)}
    </ul>
  );
  const links = (items: typeof countries) => (
    <ul className="countries">
      {items.map(({ code, name }) => (
        <li key={code}><a href={`#/${code}`}><Flag code={code} size={18} /><span>{name}</span>{counts.has(code) && <b>{counts.get(code)}</b>}</a></li>
      ))}
    </ul>
  );

  return (
    <div>
      <h2 className="title" tabIndex={-1}>Explore scholarships</h2>
      <p className="lede" role="status">
        {scholarships.length} scholarship{scholarships.length === 1 ? '' : 's'} in {counts.size} {counts.size === 1 ? 'country' : 'countries'}
        {activeFilters ? ` match${scholarships.length === 1 ? 'es' : ''} your filters` : ''}
      </p>
      <SearchField value={search} placeholder="Search countries or scholarships" onChange={onSearch} />
      {activeFilters}

      {scholarships.length === 0 && !query && (
        <div className="empty">
          <h3>No scholarship fits all of these filters</h3>
          <p>Remove one above, or start again.</p>
          <button type="button" className="secondary" onClick={onClear}>Clear filters</button>
        </div>
      )}
      {query && countries.length + found.length === 0 && (
        <div className="empty">
          <h3>Nothing matches “{query}”</h3>
          <p>{activeFilters ? 'Your filters may be hiding it.' : 'Check the spelling, or try the country’s name.'}</p>
          {activeFilters ? <button type="button" className="secondary" onClick={onClear}>Clear filters</button> : <button type="button" className="secondary" onClick={() => onSearch('')}>Clear search</button>}
        </div>
      )}

      {open.length > 0 && (
        <section className="block">
          <div className="block-head">
            <h3>Upcoming deadlines</h3>
            <a className="text-button" href="#/browse">Browse all <ArrowRight size={14} aria-hidden="true" /></a>
          </div>
          {rows(open.slice(0, SOONEST))}
        </section>
      )}
      {query && countries.length > 0 && <section className="block"><h3>Countries</h3>{links([...withSome, ...without])}</section>}
      {found.length > 0 && (
        <section className="block">
          <h3>Scholarships <span>{found.length}</span></h3>
          {rows(found.slice(0, MAX_FOUND))}
          {found.length > MAX_FOUND && <p className="hint">Showing the first {MAX_FOUND}. Type more to narrow it down.</p>}
        </section>
      )}
      {!query && withSome.length > 0 && <section className="block"><h3>Countries <span>{withSome.length}</span></h3>{links(withSome)}</section>}
      {!query && (
        <details className="more">
          <summary><ChevronDown size={16} aria-hidden="true" /> {without.length} countries with none {activeFilters ? 'matching' : 'listed'}</summary>
          {links(without)}
        </details>
      )}
    </div>
  );
}
