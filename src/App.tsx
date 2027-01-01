import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import data from '../data/scholarships.json';
import type { Scholarship } from '../shared/schema.ts';
import { ActiveFilters } from './ActiveFilters.tsx';
import { CountryPanel } from './CountryPanel.tsx';
import { ALL_COUNTRIES } from './countries.ts';
import { FilterPanel } from './FilterPanel.tsx';
import { countActive, eligibility, localToday, matches, NO_FILTERS, type Filters } from './filters.ts';
import { HomePanel } from './HomePanel.tsx';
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

/** `onLeave` runs just before the page changes, while the old one is still on screen. */
function usePlace(onLeave: () => void) {
  const [place, setPlace] = useState(readPlace);
  const leave = useRef(onLeave);
  useEffect(() => {
    leave.current = onLeave;
  });
  useEffect(() => {
    const update = () => {
      leave.current();
      setPlace(readPlace());
    };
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
  const results = useRef<HTMLElement>(null);
  const lastPlace = useRef<string | null>(null);
  const scrolled = useRef(new Map<string, number>());
  const { country, scholarship } = usePlace(() => scrolled.current.set(lastPlace.current ?? '', results.current?.scrollTop ?? 0));
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const today = localToday();

  const visible = useMemo(() => SCHOLARSHIPS.filter((item) => matches(item, filters, today)), [filters, today]);
  const counts = useMemo(() => countByCountry(visible), [visible]);

  const place = [country, scholarship?.id].filter(Boolean).join('/');
  useEffect(() => {
    const before = lastPlace.current;
    lastPlace.current = place;
    if (before === null || before === place) return;
    // Going back returns to where the list was. Anything else starts at the top.
    const goingBack = place === '' || before.startsWith(`${place}/`);
    results.current?.scrollTo({ top: goingBack ? (scrolled.current.get(place) ?? 0) : 0, behavior: 'instant' });
    results.current?.querySelector<HTMLElement>('.title')?.focus({ preventScroll: true });
  }, [place]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || (event.target as HTMLElement).closest('input, select')) return;
      if (filtersOpen) setFiltersOpen(false);
      else if (scholarship) go(scholarship.hostCountry);
      else if (country) go();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [filtersOpen, scholarship, country]);

  const active = countActive(filters);
  const activeFilters = active > 0 && <ActiveFilters filters={filters} onChange={setFilters} />;

  return (
    <div className={`app ${filtersOpen ? 'filters-open' : ''} ${country ? 'has-country' : ''}`}>
      <header>
        <a className="brand" href="#/">ScholarRadar</a>
        <div className="actions">
          <button type="button" className="sheet-only" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            Filters{active > 0 && ` (${active})`}
          </button>
          <button type="button" onClick={toggle}>{theme === 'dark' ? 'Light' : 'Dark'}<span className="wide-only"> theme</span></button>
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
          <ScholarshipDetail key={scholarship.id} scholarship={scholarship} nationality={filters.nationality} today={today} onBack={() => go(scholarship.hostCountry)} />
        ) : country ? (
          <CountryPanel
            key={country}
            country={country}
            scholarships={visible.filter((item) => item.hostCountry === country)}
            total={totals.get(country) ?? 0}
            filters={filters}
            today={today}
            activeFilters={activeFilters}
            onBack={() => go()}
            onClear={() => setFilters(NO_FILTERS)}
            abroad={SCHOLARSHIPS.filter((item) => item.hostCountry !== country && eligibility(item, country) === 'yes').length}
            onAbroad={() => {
              setFilters({ ...NO_FILTERS, nationality: country });
              go();
            }}
          />
        ) : (
          <HomePanel
            scholarships={visible}
            counts={counts}
            filters={filters}
            today={today}
            search={search}
            activeFilters={activeFilters}
            onSearch={setSearch}
            onClear={() => setFilters(NO_FILTERS)}
          />
        )}
      </section>
    </div>
  );
}
