import iso from 'i18n-iso-countries';

const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** Nobody studies or holds citizenship here. */
const UNINHABITED = new Set(['ATA', 'ATF', 'BVT', 'HMD', 'SGS', 'UMI', 'IOT']);

/** English name for an ISO alpha-3 code. Returns the code itself if it is not a country. */
export function countryName(code: string): string {
  const alpha2 = iso.alpha3ToAlpha2(code);
  return (alpha2 && names.of(alpha2)) || code;
}

export const ALL_COUNTRIES = Object.keys(iso.getAlpha3Codes())
  .filter((code) => !UNINHABITED.has(code))
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));
