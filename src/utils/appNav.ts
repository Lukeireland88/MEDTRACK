import { fromDateInputValue, toDateInputValue, toLocalDateOnly } from './dateUtils';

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

export function readRememberedTrackerDate(): Date {
  try {
    const stored = sessionStorage.getItem(TRACKER_DATE_KEY);
    if (stored && DATE_KEY_RE.test(stored)) {
      return fromDateInputValue(stored);
    }
  } catch {
    /* ignore */
  }
  return toLocalDateOnly(new Date());
}

export function medicationEditPath(medicationId: string): string {
  return `/medications/${medicationId}/edit`;
}

export const SIGNED_OUT_PATH = '/signed-out';

export function isAppShellPath(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/history' ||
    pathname === '/settings' ||
    pathname === '/add' ||
    pathname === '/observe' ||
    pathname.startsWith('/observe/') ||
    /^\/medications\/[^/]+\/edit$/.test(pathname)
  );
}

export function appShellTabIndex(pathname: string): number | null {
  if (pathname === '/') return 0;
  if (pathname === '/add' || pathname.startsWith('/medications/')) return 1;
  if (pathname === '/observe' || pathname.startsWith('/observe/')) return 2;
  if (pathname === '/history') return 3;
  if (pathname === '/settings') return 4;
  return null;
}

export type AppShellTransition = 'none' | 'from-left' | 'from-right' | 'fade';

export function appShellTransitionDirection(from: string, to: string): AppShellTransition {
  if (from === to) return 'none';
  const fromIndex = appShellTabIndex(from);
  const toIndex = appShellTabIndex(to);
  if (fromIndex == null || toIndex == null) return 'fade';
  if (fromIndex === toIndex) return 'fade';
  return toIndex > fromIndex ? 'from-right' : 'from-left';
}
