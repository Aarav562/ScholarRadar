import { useSyncExternalStore } from 'react';

/** Keep these in step with the media queries in styles.css. */
export const WIDE = '(min-width: 1180px)';
export const PHONE = '(max-width: 699px)';

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const list = matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => matchMedia(query).matches,
  );
}
