import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import data from '../data/scholarships.json';
import type { Scholarship } from '../shared/schema.ts';
import { CountryPanel } from './CountryPanel.tsx';
import { ALL_COUNTRIES, countryName } from './countries.ts';
import { FilterPanel } from './FilterPanel.tsx';
import { countActive, eligibility, localToday, matches, NO_FILTERS, type Filters } from './filters.ts';
import { ScholarshipDetail } from './ScholarshipDetail.tsx';
import { useTheme } from './useTheme.ts';

const Globe = lazy(() => import('./Globe.tsx'));
// tests/data.test.ts checks this file against the schema.
const SCHOLARSHIPS = data as Scholarship[];

const totals = countByCountry(SCHOLARSHIPS);

function countByCountry(list: readonly Scholarship[]) {
  const counts = new Map<string, number>();
  for (const { hostCountry } of list) counts.set(hostCountry, (counts.get(hostCountry) ?? 0) + 1);
  return counts;
}

class GlobeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <p className="globe-message">The globe can’t run in this browser. Pick a country from the list instead.</p>;
  }
}

/** The address holds the place, like #/DEU/kas-international, so pages can be shared and Back works. */
function readPlace() {
  const [, country = '', id = ''] = location.hash.split('/');
  const scholarship = SCHOLARSHIPS.find((item) => item.id === id && item.hostCountry === country);
  return { country: ALL_COUNTRIES.some(({ code }) => code === country) ? country : null, scholarship };
}

function usePlace() {
  const [place, setPlace] = useState(readPlace);
  useEffect(() => {
    const update = () => setPlace(readPlace());
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  return place;
}

const go = (country = '', id = '') => {
  location.hash = country ? `/${country}${id ? `/${id}` : ''}` : '/';
};

export function App() {
  const { theme, toggle } = useTheme();
  const { country, scholarship } = usePlace();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const results = useRef<HTMLElement>(null);
  const today = localToday();

  const visible = useMemo(() => SCHOLARSHIPS.filter((item) => matches(item, filters, today)), [filters, today]);
  const counts = useMemo(() => countByCountry(visible), [visible]);

  const query = search.trim().toLowerCase();
  const listed = useMemo(
    () =>
      ALL_COUNTRIES.filter(({ name }) => (name.toLowerCase().includes(query))).sort(
        (a, b) => Number(counts.has(b.code)) - Number(counts.has(a.code)),
      ),
    [query, counts],
  );

  const place = `${country}/${scholarship?.id}`;
  const firstPlace = useRef(place);
  useEffect(() => {
    if (firstPlace.current === place) return;
    firstPlace.current = '';
    results.current?.scrollTo(0, 0);
    results.current?.querySelector<HTMLElement>('.title')?.focus({ preventScroll: true });
  }, [place]);

  const active = countActive(filters);

  return (
    <div className={`app ${filtersOpen ? 'filters-open' : ''} ${country ? 'has-country' : ''}`}>
      <header>
        <a className="brand" href="#/">ScholarRadar</a>
        <div className="actions">
          <button type="button" className="sheet-only" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            Filters{active > 0 && ` (${active})`}
          </button>
          <button type="button" onClick={toggle}>{theme === 'dark' ? 'Light' : 'Dark'} theme</button>
        </div>
      </header>

      <aside className="side" aria-label="Filters">
        <FilterPanel filters={filters} matching={visible.length} onChange={setFilters} onClose={() => setFiltersOpen(false)} />
      </aside>

      <main>
        <h1 className="sr-only">Find scholarships by country</h1>
        <GlobeBoundary>
          <Suspense fallback={<p className="globe-message">Loading the globe…</p>}>
            <Globe counts={counts} selected={country} theme={theme} onSelect={go} />
          </Suspense>
        </GlobeBoundary>
      </main>

      <section className="results" ref={results} aria-label="Scholarships">
        {scholarship ? (
          <ScholarshipDetail scholarship={scholarship} nationality={filters.nationality} today={today} onBack={() => go(scholarship.hostCountry)} />
        ) : country ? (
          <CountryPanel
            country={country}
            scholarships={visible.filter((item) => item.hostCountry === country)}
            total={totals.get(country) ?? 0}
            filters={filters}
            today={today}
            onOpen={(id) => go(country, id)}
            onBack={() => go()}
            onClear={() => setFilters(NO_FILTERS)}
            abroad={SCHOLARSHIPS.filter((item) => item.hostCountry !== country && eligibility(item, country) === 'yes').length}
            onAbroad={() => {
              setFilters({ ...NO_FILTERS, nationality: country });
              go();
            }}
          />
        ) : (
          <div>
            <h2 className="title" tabIndex={-1}>Where do you want to study?</h2>
            <p className="muted" role="status">
              {visible.length} scholarship{visible.length === 1 ? '' : 's'} in {counts.size} {counts.size === 1 ? 'country' : 'countries'}
              {active > 0 && ' match your filters'}. Pick any country here or on the globe.
            </p>
            <input type="search" placeholder="Search countries" aria-label="Search countries" value={search} onChange={(e) => setSearch(e.target.value)} />
            {visible.length === 0 && !query && (
              <button type="button" className="primary" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
            )}
            {query && listed.length === 0 && <p className="empty">No country matches “{search}”.</p>}
            <ul className="countries">
              {listed.map(({ code }) => (
                <li key={code}>
                  <a href={`#/${code}`}>{countryName(code)}{counts.has(code) && <span>{counts.get(code)}</span>}</a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
