/**
 * Writes src/map.json: the light 110m world map, plus the small countries it leaves out, taken from the 50m map.
 * The full 50m map froze the page for many seconds while it was turned into 3D shapes.
 * Run with: npm run build:map
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { MultiPolygon, Polygon, Position } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

function load(detail: '110m' | '50m') {
  const file = new URL(`../node_modules/world-atlas/countries-${detail}.json`, import.meta.url);
  const topology = JSON.parse(readFileSync(file, 'utf8')) as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  return feature(topology, topology.objects.countries).features;
}

const light = load('110m');
const known = new Set(light.map(({ id }) => id));
const small = load('50m').filter(({ id }) => id !== undefined && !known.has(id));

const round = ([lng, lat]: Position): Position => [Number(lng!.toFixed(2)), Number(lat!.toFixed(2))];

const countries = [...light, ...small].map(({ id, properties, geometry }) => {
  const shape = geometry as Polygon | MultiPolygon;
  const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  return { id: id === undefined ? null : String(id), name: properties.name, polygons: polygons.map((rings) => rings.map((ring) => ring.map(round))) };
});

const target = new URL('../src/map.json', import.meta.url);
writeFileSync(target, JSON.stringify(countries));
console.log(`${countries.length} countries, ${Math.round(readFileSync(target).length / 1024)} KB`);
