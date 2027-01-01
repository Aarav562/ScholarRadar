/**
 * Writes src/map.json: a detailed world map, lightly simplified, with ISO alpha-3 codes as ids.
 * Run with: npm run build:map
 */
import { readFileSync, writeFileSync } from 'node:fs';
import iso from 'i18n-iso-countries';
import { quantize } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import type { GeometryCollection, Topology } from 'topojson-specification';

/** Shapes the source map leaves without a code. */
const CODES: Record<string, string> = { Kosovo: 'XKK', Somaliland: 'SOM', 'N. Cyprus': 'CYP' };

const file = new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url);
const source = JSON.parse(readFileSync(file, 'utf8')) as Topology<{ countries: GeometryCollection<{ name: string }> }>;

// Detail smaller than about 0.05 degrees is invisible even at full zoom.
const light = simplify(presimplify(source), 0.0025);
const map = quantize(light, 30_000) as typeof source;
map.objects = { countries: map.objects.countries };
for (const shape of map.objects.countries.geometries) {
  const { name } = shape.properties as { name: string };
  shape.id = CODES[name] ?? (shape.id === undefined ? undefined : iso.numericToAlpha3(String(shape.id)));
  delete shape.properties;
}

const target = new URL('../src/map.json', import.meta.url);
writeFileSync(target, JSON.stringify(map));
const points = map.arcs.reduce((sum, arc) => sum + arc.length, 0);
console.log(`${map.objects.countries.geometries.length} shapes, ${points} points, ${Math.round(readFileSync(target).length / 1024)} KB`);
