/** Date helpers for display. All inputs are ISO strings from the API. */

const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "17 Dec 2026" */
export function formatDate(iso?: string): string {
  return iso ? dateFormatter.format(new Date(iso)) : '—';
}

/** "17 Dec 2026, 10:30 am" */
export function formatDateTime(iso?: string): string {
  return iso ? dateTimeFormatter.format(new Date(iso)) : '—';
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** "Just now", "5 minutes ago", "yesterday" */
export function formatRelative(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'Just now';
}

/** "2026-12-17" for <input type="date"> */
export function toDateInputValue(iso?: string): string {
  return iso ? iso.slice(0, 10) : '';
}

/** True when the date is before today (an unpaid invoice past this date is overdue). */
export function isPastDate(iso?: string): boolean {
  if (!iso) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(iso).getTime() < today.getTime();
}

/** "Priya Sharma" -> "PS" */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}
