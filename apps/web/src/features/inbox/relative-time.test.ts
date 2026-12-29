import { expect, it } from 'vitest';
import { relativeTime } from './relative-time';

const NOW = new Date(2026, 11, 29, 12);
it.each([
  [new Date(2026, 11, 29, 12, 0, 5), 'now'],
  [new Date(2026, 11, 29, 11, 59, 30), 'now'],
  [new Date(2026, 11, 29, 11, 55), '5m'],
  [new Date(2026, 11, 28, 13), '23h'],
  [new Date(2026, 11, 27, 12), '2d'],
  [new Date(2026, 11, 20), 'Dec 20'],
  [new Date(2025, 11, 20), 'Dec 20, 2025'],
])('%s', (date, expected) => {
  expect(relativeTime(date.toISOString(), NOW)).toBe(expected);
});
