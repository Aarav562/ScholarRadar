import type { ReactNode } from 'react';
import type { Scholarship } from '../shared/schema.ts';
import { ALL_COUNTRIES } from './countries.ts';
import { byDeadline, status, type Filters } from './filters.ts';
import { ScholarshipCard } from './ScholarshipCard.tsx';

const SOONEST = 3;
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

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").toLowerCase();

export function HomePanel({ scholarships, counts, filters, today, search, activeFilters, onSearch, onClear }: Props) {
  const query = plain(search.trim());
  const order = byDeadline(today, filters);
  const countries = ALL_COUNTRIES.filter(({ name }) => plain(name).includes(query));
  const withSome = countries.filter(({ code }) => counts.has(code));
  const without = countries.filter(({ code }) => !counts.has(code));
  const found = query ? scholarships.filter((item) => plain(`${item.name} ${item.provider}`).includes(query)).sort(order) : [];
  const soonest = query ? [] : scholarships.filter((item) => status(item, today, filters).state === 'open').sort(order).slice(0, SOONEST);

  const cards = (items: Scholarship[]) => (
    <ul className="cards">
      {items.map((item) => <li key={item.id}><ScholarshipCard scholarship={item} filters={filters} levels={filters.levels} today={today} showCountry /></li>)}
    </ul>
  );
  const links = (items: typeof countries) => (
    <ul className="countries">
      {items.map(({ code, name }) => (
        <li key={code}><a href={`#/${code}`}>{name}{counts.has(code) && <span>{counts.get(code)}</span>}</a></li>
      ))}
    </ul>
  );

  return (
    <div>
      <h2 className="title" tabIndex={-1}>Where do you want to study?</h2>
      <p className="muted" role="status">
        {scholarships.length} scholarship{scholarships.length === 1 ? '' : 's'} in {counts.size} {counts.size === 1 ? 'country' : 'countries'}
        {activeFilters ? ' match your filters' : ''}. Pick any country here or on the globe.
      </p>
      <input type="search" placeholder="Search countries or scholarships" aria-label="Search countries or scholarships" value={search} onChange={(e) => onSearch(e.target.value)} />
      {activeFilters}

      {scholarships.length === 0 && !query && <button type="button" className="primary" onClick={onClear}>Clear filters</button>}
      {query && countries.length + found.length === 0 && <p className="empty">Nothing matches “{search.trim()}”. Check the spelling, or remove a filter.</p>}

      {soonest.length > 0 && <section><h3>Closing soonest</h3>{cards(soonest)}</section>}
      {query && countries.length > 0 && <section><h3>Countries</h3>{links([...withSome, ...without])}</section>}
      {found.length > 0 && (
        <section>
          <h3>Scholarships <span>{found.length}</span></h3>
          {cards(found.slice(0, MAX_FOUND))}
          {found.length > MAX_FOUND && <p className="muted small">Showing the first {MAX_FOUND}. Type more to narrow it down.</p>}
        </section>
      )}
      {!query && withSome.length > 0 && <section><h3>Countries with scholarships</h3>{links(withSome)}</section>}
      {!query && (
        <details className="more"><summary>{without.length} more countries and territories</summary>{links(without)}</details>
      )}
    </div>
  );
}
