// Shared by server and browser, so it must not live in a 'use client' file.
import type { Analytics } from './projects';

// Stack order, bottom to top. Status colours; client errors are neutral.
export const OUTCOMES = [
  { key: 'ok', label: 'Successful', color: '#0aac23' },
  { key: 'limited', label: 'Rate limited', color: '#fbb315' },
  { key: 'clientError', label: 'Client errors', color: '#7f8aab' },
  { key: 'serverError', label: 'Server errors', color: '#dc3c3d' },
] as const;

/** All times are UTC, so the server and every viewer agree. */
export function formatTime(iso: string, range: Analytics['range']) {
  return range === '7d' ? `${iso.slice(5, 10)} ${iso.slice(11, 16)}` : iso.slice(11, 16);
}
