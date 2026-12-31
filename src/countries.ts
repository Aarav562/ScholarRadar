import iso from 'i18n-iso-countries';

const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** English name for an ISO alpha-3 code. Returns the code itself if it is not a country. */
export function countryName(code: string): string {
  const alpha2 = iso.alpha3ToAlpha2(code);
  return (alpha2 && names.of(alpha2)) || code;
}

export const numericToCode = (numeric: string): string | undefined => iso.numericToAlpha3(numeric);

export const ALL_COUNTRIES = Object.keys(iso.getAlpha3Codes())
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));
