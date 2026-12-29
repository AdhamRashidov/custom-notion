const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const THIS_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const OTHER_YEAR = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

/** `now`, `5m`, `3h`, `2d`, bir haftadan keyin sana. */
export function relativeTime(iso: string, now: Date): string {
  const date = new Date(iso);
  const passed = now.getTime() - date.getTime();
  if (passed < MINUTE) return 'now';
  if (passed < 60 * MINUTE) return `${Math.floor(passed / MINUTE)}m`;
  if (passed < DAY) return `${Math.floor(passed / (60 * MINUTE))}h`;
  if (passed < 7 * DAY) return `${Math.floor(passed / DAY)}d`;
  return (date.getFullYear() === now.getFullYear() ? THIS_YEAR : OTHER_YEAR).format(date);
}
