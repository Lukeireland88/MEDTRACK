import { toDateInputValue } from './dateUtils';

const TRACKER_DATE_KEY = 'medtrack-tracker-date';
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function rememberTrackerDate(date: Date): void {
  try {
    sessionStorage.setItem(TRACKER_DATE_KEY, toDateInputValue(date));
  } catch {
    /* ignore quota / private-mode failures */
  }
}

export function historyHrefFromTracker(): string {
  try {
    const stored = sessionStorage.getItem(TRACKER_DATE_KEY);
    if (stored && DATE_KEY_RE.test(stored)) {
      return `/history?date=${stored}`;
    }
  } catch {
    /* ignore */
  }
  return '/history';
}

export function isAppShellPath(pathname: string): boolean {
  return pathname === '/' || pathname === '/history' || pathname === '/settings';
}
