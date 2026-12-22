export function toLocalDateOnly(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local calendar day as `YYYY-MM-DD` (never UTC-shifted). */
export function toLocalDateKey(date: Date): string {
  return toDateInputValue(toLocalDateOnly(date));
}

/**
 * Inclusive local calendar range for "Last 7 days": today plus the previous six days.
 * Uses the user's local timezone (not UTC).
 */
export function last7DaysRange(now: Date = new Date()): { from: string; to: string } {
  const end = toLocalDateOnly(now);
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  return { from: toDateInputValue(start), to: toDateInputValue(end) };
}

/**
 * Normalize a Postgres `date` or ISO timestamp string from the API to `YYYY-MM-DD`
 * so inserts and comparisons match `<input type="date" />` values.
 */
export function toDateKeyFromDb(value: string | null | undefined): string | null {
  if (value == null || value === '') return null;
  const s = String(value).trim();
  if (s.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.slice(0, 10);
  }
  return s || null;
}

export function fromDateInputValue(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Tracker heading: "Today", or a single-line day such as "Wednesday 23 December". */
export function formatTrackerHeading(date: Date, now: Date = new Date()): string {
  if (toLocalDateKey(date) === toLocalDateKey(now)) return 'Today';
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' });
  const month = date.toLocaleDateString('en-GB', { month: 'long' });
  const heading = `${weekday} ${date.getDate()} ${month}`;
  return date.getFullYear() === now.getFullYear() ? heading : `${heading} ${date.getFullYear()}`;
}

/** Shift a local calendar date by whole days without UTC conversion. */
export function addLocalDays(date: Date, days: number): Date {
  const next = toLocalDateOnly(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Date selector heading: Today, Yesterday, Tomorrow, or the full weekday name. */
export function formatDateNavHeading(date: Date, now: Date = new Date()): string {
  const selectedKey = toLocalDateKey(date);
  if (selectedKey === toLocalDateKey(now)) return 'Today';
  if (selectedKey === toLocalDateKey(addLocalDays(now, -1))) return 'Yesterday';
  if (selectedKey === toLocalDateKey(addLocalDays(now, 1))) return 'Tomorrow';
  return date.toLocaleDateString('en-GB', { weekday: 'long' });
}

/** Date selector subtitle, e.g. "Tue, 22 December 2026". */
export function formatDateNavDateLine(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Narrow-screen date selector subtitle, e.g. "Tue, 22 Dec 2026". */
export function formatDateNavDateLineCompact(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getDefaultTimeSlot(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning';
  if (hour < 15) return 'Lunch';
  if (hour < 19) return 'Evening';
  return 'Night';
}

/** `HH:mm` for `<input type="time" />` in local time */
export function toTimeInputValue(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Calendar day from `date` at `timeHHMM` (`HH:mm`), returned as ISO string for storage */
export function combineLocalDateWithTime(date: Date, timeHHMM: string): string {
  const base = toLocalDateOnly(date);
  const parts = timeHHMM.split(':');
  const h = parseInt(parts[0] ?? '0', 10);
  const m = parseInt(parts[1] ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) {
    return base.toISOString();
  }
  base.setHours(h, m, 0, 0);
  // If logging "now" on today, keep real seconds so rapid logs aren't identical timestamps.
  const now = new Date();
  if (
    toLocalDateKey(base) === toLocalDateKey(now) &&
    now.getHours() === h &&
    now.getMinutes() === m
  ) {
    base.setSeconds(now.getSeconds(), now.getMilliseconds());
  }
  return base.toISOString();
}
