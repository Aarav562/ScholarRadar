import { describe, expect, it } from 'vitest';
import { ALL_COUNTRIES } from '../src/countries.ts';
import { placeAt, WORLD } from '../src/world.ts';

const at = (lng: number, lat: number) => placeAt(lng, lat, 0.5)?.code;

describe('world map', () => {
  it('has a place for every country', () => {
    expect(ALL_COUNTRIES.filter(({ code }) => !WORLD.places.has(code)).map(({ code }) => code)).toEqual([]);
  });

  it('finds the country at a point', () => {
    expect(at(37, 0.5)).toBe('KEN');
    expect(at(10, 51)).toBe('DEU');
    expect(at(21, 42.6)).toBe('XKK');
    expect(at(28.2, -29.5)).toBe('LSO');
    expect(at(-30, 30)).toBeUndefined();
    expect(at(0, -85)).toBeUndefined();
  });

  it('finds land on both sides of the 180° line', () => {
    expect(at(170, 67)).toBe('RUS');
    expect(at(-175, 66.5)).toBe('RUS');
  });

  it('prefers a small country close to the point', () => {
    expect(placeAt(104.1, 1.5, 1)?.code).toBe('SGP');
  });

  it('has no shape wrapped around the whole world', () => {
    for (const { code, shapes } of WORLD.places.values()) {
      for (const { box } of shapes) expect(box[2] - box[0], code).toBeLessThan(175);
    }
  });
});
