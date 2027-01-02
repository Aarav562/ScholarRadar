import { Moon, PanelLeftClose, PanelRightClose, PanelRightOpen, Search, SlidersHorizontal, Sun } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import data from '../data/scholarships.json';
import type { Scholarship } from '../shared/schema.ts';
import { ActiveFilters } from './ActiveFilters.tsx';
import { BrowsePanel } from './BrowsePanel.tsx';
import { CountryPanel } from './CountryPanel.tsx';
import { ALL_COUNTRIES, countryName } from './countries.ts';
import { FilterPanel } from './FilterPanel.tsx';
import { countActive, eligibility, localToday, matches, NO_FILTERS, type Filters } from './filters.ts';
import { HomePanel } from './HomePanel.tsx';
import { Mark } from './Mark.tsx';
import { STEPS } from './scale.ts';
import { ScholarshipDetail } from './ScholarshipDetail.tsx';
import { findCountries, findScholarships } from './search.ts';
import { PHONE, useMedia, WIDE } from './useMedia.ts';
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
    return (
      <div className="globe-message" role="alert">
        <h2>The globe didn’t load</h2>
        <p>Your connection may have dropped, or this browser can’t draw it. Every scholarship is also in the list.</p>
        <div>
          <a className="primary" href="#/browse">Browse the list</a>
          <button type="button" className="secondary" onClick={() => location.reload()}>Try again</button>
        </div>
      </div>
    );
  }
}

interface Place {
  browse: boolean;
  country: string | null;
  scholarship: Scholarship | undefined;
}

/** The address holds the place, like #/DEU/kas-international or #/browse, so pages can be shared and Back works. */
function readPlace(): Place {
  const [, first = '', id = ''] = location.hash.split('/');
  const scholarship = SCHOLARSHIPS.find((item) => item.id === id);
  if (first === 'browse') return { browse: true, country: null, scholarship };
  return {
    browse: false,
    country: ALL_COUNTRIES.some(({ code }) => code === first) ? first : null,
    scholarship: scholarship?.hostCountry === first ? scholarship : undefined,
  };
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

const go = (first = '', id = '') => {
  location.hash = first ? `/${first}${id ? `/${id}` : ''}` : '/';
};

/** How much of a phone's screen the results take. */
type Sheet = 'peek' | 'half' | 'full';
const SHEETS: readonly Sheet[] = ['peek', 'half', 'full'];

export function App() {
  const { theme, toggle } = useTheme();
  const wide = useMedia(WIDE);
  const phone = useMedia(PHONE);
  const app = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const lastPlace = useRef<string | null>(null);
  const scrolled = useRef(new Map<string, number>());
  const { browse, country, scholarship } = usePlace(() => scrolled.current.set(lastPlace.current ?? '', results.current?.scrollTop ?? 0));
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  // On a wide screen the filters are a column that starts open. Otherwise they slide over the page.
  const [columnOpen, setColumnOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(() => (scholarship ? 'full' : country ? 'half' : 'peek'));
  const [wantSearch, setWantSearch] = useState(false);
  const today = localToday();

  const drawer = !wide && drawerOpen;
  const filtersOpen = wide ? columnOpen : drawerOpen;
  const setFiltersOpen = wide ? setColumnOpen : setDrawerOpen;
  const showResults = browse ? scholarship !== undefined : phone || resultsOpen;

  const visible = useMemo(() => SCHOLARSHIPS.filter((item) => matches(item, filters, today)), [filters, today]);
  const counts = useMemo(() => countByCountry(visible), [visible]);

  // While someone searches, the globe turns to the first match once they pause.
  const [focused, setFocused] = useState<string | null>(null);
  useEffect(() => {
    const query = search.trim();
    const timer = setTimeout(() => {
      setFocused(query.length < 2 ? null : (findCountries(query)[0]?.code ?? findScholarships(visible, query)[0]?.hostCountry ?? null));
    }, 350);
    return () => clearTimeout(timer);
  }, [search, visible]);

  const place = [browse ? 'browse' : country, scholarship?.id].filter(Boolean).join('/');
  useEffect(() => {
    const before = lastPlace.current;
    lastPlace.current = place;
    if (before === null || before === place) return;
    if (!browse) {
      if (country) setResultsOpen(true);
      setSheet(scholarship ? 'full' : 'half');
    }
    // Going back returns to where the list was, on the row that was opened. Anything else starts at the top.
    const goingBack = !browse && before !== 'browse' && (place === '' || before.startsWith(`${place}/`));
    results.current?.scrollTo({ top: goingBack ? (scrolled.current.get(place) ?? 0) : 0, behavior: 'instant' });
    const row = app.current?.querySelector<HTMLElement>(`main a[href="#/${before}"], .results a[href="#/${before}"]`);
    const title = app.current?.querySelector<HTMLElement>(scholarship || !browse ? '.results .title' : 'main .title');
    (row ?? title)?.focus({ preventScroll: true });
  }, [place, browse, country, scholarship]);

  useEffect(() => {
    if (!wantSearch) return;
    const field = document.getElementById('search');
    if (!field || field.closest('[inert]')) return;
    field.focus();
    setWantSearch(false);
  }, [wantSearch, place, showResults]);

  const openSearch = () => {
    if (!browse) {
      if (country) go();
      setResultsOpen(true);
    }
    setDrawerOpen(false);
    setWantSearch(true);
  };

  // A drawer takes the focus while it is open, and gives it back.
  useEffect(() => {
    if (!drawer) return;
    const button = filterButton.current;
    side.current?.querySelector<HTMLElement>('h2')?.focus();
    return () => button?.focus();
  }, [drawer]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input:not([type=checkbox], [type=radio]), select')) return;
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        openSearch();
      }
      if (event.key !== 'Escape') return;
      if (drawer) setDrawerOpen(false);
      else if (scholarship) go(browse ? 'browse' : scholarship.hostCountry);
      else if (country) go();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // The phone sheet follows the finger, then settles at the nearest height.
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  const sheetHeight = () => results.current!.parentElement!.getBoundingClientRect().height;
  const handle = {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { y: event.clientY, height: sheetHeight(), moved: false };
    },
    onPointerMove: (event: PointerEvent) => {
      const start = drag.current;
      if (!start) return;
      const by = start.y - event.clientY;
      if (Math.abs(by) > 5) start.moved = true;
      if (!start.moved) return;
      app.current!.dataset.dragging = '';
      app.current!.style.setProperty('--sheet', `${Math.max(90, start.height + by)}px`);
    },
    onPointerUp: () => {
      const start = drag.current;
      drag.current = null;
      if (!start?.moved) return setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek');
      const room = app.current!.clientHeight;
      const at = sheetHeight() / room;
      const change = at - start.height / room;
      // A clear swipe moves at least one step, even if it is short.
      const nearest = at < 0.36 ? 0 : at < 0.74 ? 1 : 2;
      const from = SHEETS.indexOf(sheet);
      const next = nearest === from && Math.abs(change) > 0.06 ? from + Math.sign(change) : nearest;
      delete app.current!.dataset.dragging;
      app.current!.style.removeProperty('--sheet');
      setSheet(SHEETS[Math.min(2, Math.max(0, next))]!);
    },
    onPointerCancel: () => {
      drag.current = null;
      delete app.current!.dataset.dragging;
      app.current!.style.removeProperty('--sheet');
    },
    // Keyboards and screen readers press without a pointer.
    onClick: (event: { detail: number }) => event.detail === 0 && setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek'),
  };

  const active = countActive(filters);
  const activeFilters = active > 0 && <ActiveFilters filters={filters} onChange={setFilters} />;
  const filterToggle = (
    <button ref={filterButton} type="button" className="tool" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen(!filtersOpen)}>
      {wide && filtersOpen ? <PanelLeftClose size={16} aria-hidden="true" /> : <SlidersHorizontal size={16} aria-hidden="true" />}
      {wide && filtersOpen ? 'Hide filters' : 'Filters'}
      {!filtersOpen && active > 0 && <span className="count">{active}</span>}
    </button>
  );

  return (
    <div
      ref={app}
      className={`app ${browse ? 'browsing' : 'exploring'}`}
      data-sheet={sheet}
      style={{ '--left': wide && columnOpen ? 'var(--side-width)' : '0px', '--right': showResults ? 'var(--results-width)' : '0px' } as CSSProperties}
    >
      <header>
        <a className="brand" href="#/"><Mark /><span>ScholarRadar</span></a>
        <nav aria-label="Main">
          <a href="#/" aria-current={browse ? undefined : 'page'}>Explore</a>
          <a href="#/browse" aria-current={browse ? 'page' : undefined}>Browse<span className="not-phone">&nbsp;scholarships</span></a>
        </nav>
        <div className="header-end">
          <button type="button" className="search-button not-phone" onClick={openSearch}><Search size={16} aria-hidden="true" /> Search <kbd>/</kbd></button>
          <button type="button" className="icon-button theme" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} data-tip={`${theme === 'dark' ? 'Light' : 'Dark'} theme`} onClick={toggle}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <aside id="filters" className={`side ${filtersOpen ? 'open' : ''}`} ref={side} aria-label="Filters" inert={!filtersOpen}>
        <FilterPanel scholarships={SCHOLARSHIPS} filters={filters} matching={visible.length} today={today} drawer={!wide} onChange={setFilters} onClose={() => setDrawerOpen(false)} />
      </aside>
      {drawer && <div className="scrim" onClick={() => setDrawerOpen(false)} />}

      <main inert={drawer}>
        {browse ? (
          <BrowsePanel
            scholarships={visible}
            current={scholarship?.id}
            filters={filters}
            today={today}
            search={search}
            activeFilters={activeFilters}
            tools={filterToggle}
            onSearch={setSearch}
            onClear={() => setFilters(NO_FILTERS)}
          />
        ) : (
          <>
            <h1 className="sr-only">Find scholarships by country</h1>
            <GlobeBoundary>
              <Suspense fallback={<div className="globe-message" role="status"><span className="globe-outline" />Loading the globe…</div>}>
                <Globe filtered={active > 0} counts={counts} selected={country} focused={country ? null : focused} theme={theme} onSelect={go} />
              </Suspense>
            </GlobeBoundary>
            <div className="map-tools">
              {filterToggle}
              <button type="button" className="tool not-phone" aria-expanded={resultsOpen} onClick={() => setResultsOpen(!resultsOpen)}>
                {resultsOpen ? 'Hide results' : 'Results'}
                {resultsOpen ? <PanelRightClose size={16} aria-hidden="true" /> : <PanelRightOpen size={16} aria-hidden="true" />}
              </button>
            </div>
            <div className="map-info">
              <p className="not-phone">
                {active > 0 ? <><strong>{visible.length}</strong> of {SCHOLARSHIPS.length} scholarships match{visible.length === 1 && 'es'}</> : <><strong>{SCHOLARSHIPS.length}</strong> scholarships</>}, <strong>{counts.size}</strong> {counts.size === 1 ? 'country' : 'countries'}
              </p>
              <dl>
                <dt>Per country</dt>
                {STEPS.map(({ from, label }, i) => <dd key={from}><span className={`swatch step-${i + 1}`}><i /></span>{label}</dd>)}
                <dd><span className="swatch step-0" />None</dd>
              </dl>
            </div>
          </>
        )}
      </main>

      <section className="results" aria-label={browse ? 'Scholarship details' : 'Scholarships'} inert={!showResults || drawer}>
        <button
          type="button"
          className="handle"
          aria-label={sheet === 'full' ? 'Shrink the list' : 'Expand the list'}
          {...handle}
        />
        <div className="results-scroll" ref={results} onFocus={(event) => phone && event.target.id === 'search' && setSheet('full')}>
          {scholarship ? (
            <ScholarshipDetail
              key={scholarship.id}
              scholarship={scholarship}
              nationality={filters.nationality}
              today={today}
              backLabel={browse ? 'Back to the list' : countryName(scholarship.hostCountry)}
              onBack={() => go(browse ? 'browse' : scholarship.hostCountry)}
            />
          ) : browse ? null : country ? (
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
        </div>
      </section>
    </div>
  );
}
