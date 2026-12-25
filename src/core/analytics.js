import { inject } from '@vercel/analytics';

/** Counts visits without cookies. Only builds made by Vercel do this, so local play and other hosts are never counted. */
export function countVisits() {
  if (__BUILT_ON_VERCEL__) inject({ mode: 'production' });
}
