import { useEffect, useMemo, useRef, useState } from 'react';
import GlobeGL, { type GlobeMethods } from 'react-globe.gl';
import type { MultiPolygon, Position } from 'geojson';
import { MeshLambertMaterial } from 'three';
import { countryName, numericToCode } from './countries.ts';
import map from './map.json';
import type { Theme } from './useTheme.ts';

interface Country {
  code: string | undefined;
  name: string;
  geometry: MultiPolygon;
  lat: number;
  lng: number;
  area: number;
}

function bounds(ring: Position[]) {
  const lngs = ring.map((point) => point[0]!);
  const lats = ring.map((point) => point[1]!);
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  return { lng: (west + east) / 2, lat: (south + north) / 2, area: (east - west) * (north - south) };
}

const COUNTRIES: Country[] = (map as { id: string | null; name: string; polygons: Position[][][] }[]).map(({ id, name, polygons }) => {
  // The largest piece stands for the country, so France is not placed near French Guiana.
  const main = polygons.map((rings) => bounds(rings[0]!)).reduce((a, b) => (b.area > a.area ? b : a));
  const code = id === null ? undefined : numericToCode(id);
  const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: polygons };
  return { code, name: code ? countryName(code) : name, geometry, ...main };
});

/** The main shape for each code. Some small territories share their country's code. */
const BY_CODE = new Map<string, Country>();
for (const country of COUNTRIES) {
  if (country.code && country.area > (BY_CODE.get(country.code)?.area ?? 0)) BY_CODE.set(country.code, country);
}

/** Smaller than this (in square degrees), a country needs a marker to be clickable. */
const TINY = 1;

const PALETTE = {
  light: { sea: '#cfe0e6', empty: '#f7f9f8', border: '#9fb3ba', ramp: ['#9fd0c6', '#4fa79d', '#1b7f7b', '#0b5457'], selected: '#e8702a', air: '#7fb3c4' },
  dark: { sea: '#0b1b2b', empty: '#22364a', border: '#3d556b', ramp: ['#1f6f73', '#2b9a95', '#4fc7b6', '#a2f0dc'], selected: '#ffa94d', air: '#4fb8d8' },
};

const step = (count: number) => (count <= 1 ? 0 : count <= 3 ? 1 : count <= 5 ? 2 : 3);

const HOME = { lat: 38, lng: 15, altitude: 2 };
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  counts: ReadonlyMap<string, number>;
  selected: string | null;
  theme: Theme;
  onSelect: (code: string) => void;
}

export default function Globe({ counts, selected, theme, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeMethods | undefined>(undefined);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hovered, setHovered] = useState<Country | null>(null);
  const colors = PALETTE[theme];

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = selected ? BY_CODE.get(selected) : undefined;
    if (target) {
      const altitude = Math.min(globe.current?.pointOfView().altitude ?? 1.6, 1.6);
      globe.current?.pointOfView({ lat: target.lat, lng: target.lng, altitude }, reducedMotion() ? 0 : 900);
    }
  }, [selected]);

  const material = useMemo(() => new MeshLambertMaterial({ color: colors.sea }), [colors.sea]);
  useEffect(() => () => material.dispose(), [material]);

  const markers = useMemo(() => [...BY_CODE].filter(([code, c]) => c.area < TINY && counts.has(code)).map(([, c]) => c), [counts]);

  const color = (country: Country) => {
    if (country.code && country.code === selected) return colors.selected;
    const count = country.code ? (counts.get(country.code) ?? 0) : 0;
    return count ? colors.ramp[step(count)]! : colors.empty;
  };

  const label = (country: Country) => {
    const count = country.code ? (counts.get(country.code) ?? 0) : 0;
    const tip = document.createElement('div');
    tip.className = 'globe-tip';
    const name = document.createElement('strong');
    name.textContent = country.name;
    tip.append(name, count ? `${count} scholarship${count === 1 ? '' : 's'}` : 'None listed');
    return tip.outerHTML;
  };

  const select = (country: Country) => country.code && onSelect(country.code);

  const zoom = (factor: number) => {
    const view = globe.current?.pointOfView();
    if (view) globe.current!.pointOfView({ altitude: Math.min(4, Math.max(0.25, view.altitude * factor)) }, reducedMotion() ? 0 : 250);
  };

  return (
    <div className="globe" ref={box}>
      {size.width > 0 && (
        <GlobeGL
          ref={globe}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={material}
          atmosphereColor={colors.air}
          atmosphereAltitude={theme === 'dark' ? 0.2 : 0.12}
          animateIn={false}
          onGlobeReady={() => {
            const target = selected ? BY_CODE.get(selected) : undefined;
            globe.current?.pointOfView(target ? { lat: target.lat, lng: target.lng, altitude: 1.6 } : HOME);
            const controls = globe.current?.controls();
            if (controls) Object.assign(controls, { minDistance: 118, maxDistance: 520 });
          }}
          polygonsData={COUNTRIES}
          polygonGeoJsonGeometry={(d) => (d as Country).geometry as never}
          polygonCapColor={(d) => color(d as Country)}
          polygonSideColor={() => 'rgba(0,0,0,0)'}
          polygonStrokeColor={() => colors.border}
          polygonAltitude={(d) => (d === hovered || (d as Country).code === selected ? 0.02 : 0.006)}
          polygonsTransitionDuration={reducedMotion() ? 0 : 200}
          polygonLabel={(d) => label(d as Country)}
          onPolygonHover={(d) => setHovered(d as Country | null)}
          onPolygonClick={(d) => select(d as Country)}
          pointsData={markers}
          pointColor={(d) => color(d as Country)}
          pointAltitude={0.03}
          pointRadius={0.9}
          pointLabel={(d) => label(d as Country)}
          onPointClick={(d) => select(d as Country)}
        />
      )}
      <div className="globe-controls" role="group" aria-label="Globe zoom">
        <button type="button" onClick={() => zoom(0.7)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoom(1.4)} aria-label="Zoom out">−</button>
      </div>
      <div className="legend" aria-hidden="true">
        <span>Scholarships</span>
        {['1', '2–3', '4–5', '6+'].map((text, i) => (
          <span key={text}><i style={{ background: colors.ramp[i] }} />{text}</span>
        ))}
      </div>
    </div>
  );
}
