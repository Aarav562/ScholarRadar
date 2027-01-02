import { feature, mesh } from 'topojson-client';
import type { MultiPolygon, Polygon, Position } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { ALL_COUNTRIES } from './countries.ts';
import map from './map.json';

/** Points on a sphere of radius 1, as x, y, z triples. */
export type Line = Float32Array;

/** A line with a lighter copy for when the globe is small, and the circle around it, for skipping what is out of view. */
export interface Outline {
  fine: Line;
  coarse: Line;
  center: [number, number, number];
  /** Angle from the centre to the furthest point, in radians. */
  reach: number;
}

interface Shape {
  rings: Outline[];
  /** Flat rings in degrees, for finding the country under the pointer. */
  flat: Position[][];
  /** west, south, east, north */
  box: [number, number, number, number];
}

export interface Place {
  code: string;
  lat: number;
  lng: number;
  /** Width or height of the main piece in degrees, whichever is larger. */
  span: number;
  shapes: Shape[];
  /** Too small to see or hit on the globe, so it is drawn as a dot. */
  dot: boolean;
}

const RAD = Math.PI / 180;
/** Long straight lines would cut through the sphere, so they are split into pieces of at most this many degrees. */
const MAX_STEP = 2;
const DOT_SPAN = 1.2;

export function toVector(lng: number, lat: number): [number, number, number] {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD)];
}

function toLine(points: Position[]): Line {
  const out: number[] = [];
  points.forEach(([lng, lat], i) => {
    const before = points[i - 1];
    if (before) {
      const pieces = Math.ceil(Math.max(Math.abs(lng! - before[0]!), Math.abs(lat! - before[1]!)) / MAX_STEP);
      for (let k = 1; k < pieces; k++) {
        out.push(...toVector(before[0]! + ((lng! - before[0]!) * k) / pieces, before[1]! + ((lat! - before[1]!) * k) / pieces));
      }
    }
    out.push(...toVector(lng!, lat!));
  });
  return new Float32Array(out);
}

/** Details smaller than this many degrees are left out of the light copy. */
export const COARSE_STEP = 0.3;

function toOutline(points: Position[]): Outline {
  const fine = toLine(points);
  const center: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < fine.length; i++) center[i % 3]! += fine[i]!;
  const length = Math.hypot(...center) || 1;
  for (let k = 0; k < 3; k++) center[k]! /= length;

  const coarse: number[] = [];
  const near = Math.cos(COARSE_STEP * RAD);
  let furthest = 1;
  for (let i = 0; i < fine.length; i += 3) {
    const x = fine[i]!, y = fine[i + 1]!, z = fine[i + 2]!;
    furthest = Math.min(furthest, x * center[0] + y * center[1] + z * center[2]);
    const n = coarse.length;
    const skip = n > 0 && i < fine.length - 3 && x * coarse[n - 3]! + y * coarse[n - 2]! + z * coarse[n - 1]! > near;
    if (!skip) coarse.push(x, y, z);
  }
  return { fine, coarse: new Float32Array(coarse), center, reach: Math.acos(Math.max(-1, furthest)) };
}

/** Keeps shapes that cross the 180° line in one piece, by letting longitudes run past 180. */
function unwrap(ring: Position[]): Position[] {
  let before = ring[0]![0]!;
  return ring.map(([lng, lat]) => {
    before = lng! + 360 * Math.round((before - lng!) / 360);
    return [before, lat!];
  });
}

function toShape(rings: Position[][]): Shape {
  const flat = rings.map(unwrap);
  const lngs = flat[0]!.map((point) => point[0]!);
  const lats = flat[0]!.map((point) => point[1]!);
  return { rings: flat.map(toOutline), flat, box: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)] };
}

const size = ({ box: [west, south, east, north] }: Shape) => (east - west) * (north - south) * Math.cos(((north + south) / 2) * RAD);

function inRing(ring: Position[], lng: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i] as [number, number];
    const [x2, y2] = ring[j] as [number, number];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** A point on the land itself: the middle of the shape, or of its widest strip where the middle falls outside it, as in Norway. */
function middle({ flat, box: [west, south, east, north] }: Shape): [lng: number, lat: number] {
  const ring = flat[0]!;
  const center: [number, number] = [(west + east) / 2, (south + north) / 2];
  if (inRing(ring, ...center)) return center;
  let best = center;
  let widest = 0;
  for (let i = 1; i < 16; i++) {
    const lat = south + ((north - south) * i) / 16;
    const edges = ring
      .flatMap(([x1, y1], k) => {
        const [x2, y2] = ring[(k + 1) % ring.length]!;
        return y1! > lat !== y2! > lat ? [x1! + ((x2! - x1!) * (lat - y1!)) / (y2! - y1!)] : [];
      })
      .sort((a, b) => a - b);
    for (let k = 0; k + 1 < edges.length; k += 2) {
      const width = (edges[k + 1]! - edges[k]!) * Math.cos(lat * RAD);
      if (width > widest) [widest, best] = [width, [(edges[k]! + edges[k + 1]!) / 2, lat]];
    }
  }
  return best;
}

/** Places missing from the map, or drawn there as part of another country. */
const EXTRA: Record<string, [lat: number, lng: number, dot: boolean]> = {
  TUV: [-8.52, 179.2, true], GIB: [36.14, -5.35, true], TKL: [-9.17, -171.83, true], CXR: [-10.49, 105.63, true],
  CCK: [-12.17, 96.83, true], BES: [12.18, -68.25, true], GUF: [4, -53, false], GLP: [16.25, -61.55, false],
  MTQ: [14.64, -61.02, false], MYT: [-12.83, 45.15, false], REU: [-21.13, 55.53, false], SJM: [78.5, 17, false],
};

function build() {
  const topology = map as unknown as Topology<{ countries: GeometryCollection }>;
  const byCode = new Map<string, Shape[]>();
  /** Drawn, but not something to pick: Antarctica and a few empty islands. */
  const unnamed: Shape[] = [];
  const known = new Set(ALL_COUNTRIES.map(({ code }) => code));
  for (const { id, geometry } of feature(topology, topology.objects.countries).features) {
    const shape = geometry as Polygon | MultiPolygon;
    const shapes = (shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates).map(toShape);
    if (!id || !known.has(String(id))) unnamed.push(...shapes);
    else byCode.set(String(id), [...(byCode.get(String(id)) ?? []), ...shapes]);
  }

  const places = new Map<string, Place>();
  for (const [code, shapes] of byCode) {
    // The largest piece stands for the country, so France is not placed near French Guiana.
    const main = shapes.reduce((a, b) => (size(b) > size(a) ? b : a));
    const [west, south, east, north] = main.box;
    const [lng, lat] = middle(main);
    const span = Math.max(east - west, north - south);
    places.set(code, { code, lat, lng: ((lng + 540) % 360) - 180, span, shapes, dot: span < DOT_SPAN });
  }
  for (const [code, [lat, lng, dot]] of Object.entries(EXTRA)) places.set(code, { code, lat, lng, span: 1, shapes: [], dot });

  /** Lines of longitude and latitude, every 30 degrees. */
  const grid: Outline[] = [];
  for (let lng = -180; lng < 180; lng += 30) grid.push(toOutline([[lng, -80], [lng, 0], [lng, 80]]));
  for (let lat = -60; lat <= 60; lat += 30) grid.push(toOutline([[-180, lat], [0, lat], [180, lat]]));

  const borders = mesh(topology, topology.objects.countries, (a, b) => a !== b && (a as { id?: string }).id !== (b as { id?: string }).id);
  return { places, unnamed, grid, borders: borders.coordinates.map((line) => toOutline(unwrap(line))) };
}

export const WORLD = build();

/** The country at a point. A small one within `reach` degrees wins, so islands are easy to pick. */
export function placeAt(lng: number, lat: number, reach: number): Place | undefined {
  const here = toVector(lng, lat);
  let nearest: Place | undefined;
  let closest = reach;
  for (const place of WORLD.places.values()) {
    if (!place.dot) continue;
    const there = toVector(place.lng, place.lat);
    const gap = Math.acos(Math.min(1, here[0] * there[0] + here[1] * there[1] + here[2] * there[2])) / RAD;
    if (gap < closest) [nearest, closest] = [place, gap];
  }
  if (nearest) return nearest;
  for (const place of WORLD.places.values()) {
    for (const { flat, box } of place.shapes) {
      if (lat < box[1] || lat > box[3]) continue;
      for (const x of [lng, lng + 360, lng - 360]) {
        if (x < box[0] || x > box[2]) continue;
        if (inRing(flat[0]!, x, lat) && !flat.slice(1).some((hole) => inRing(hole, x, lat))) return place;
      }
    }
  }
  return undefined;
}
