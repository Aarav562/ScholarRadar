import iso from 'i18n-iso-countries';

// Image files, because Windows has no flag emoji. Each is fetched only when its flag is shown.
const files = import.meta.glob<string>('/node_modules/country-flag-icons/3x2/*.svg', { query: '?url&no-inline', import: 'default', eager: true });

/** Decorative: the country's name is always written next to it. */
export function Flag({ code, size = 20 }: { code: string; size?: number }) {
  const src = files[`/node_modules/country-flag-icons/3x2/${iso.alpha3ToAlpha2(code)}.svg`];
  const height = Math.round((size * 2) / 3);
  return src ? <img className="flag" src={src} width={size} height={height} alt="" loading="lazy" /> : <span className="flag" style={{ width: size, height }} />;
}
