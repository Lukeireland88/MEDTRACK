import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appShellTabIndex,
  appShellTransitionDirection,
  SIGNED_OUT_PATH,
  historyHrefFromTracker,
  isAppShellPath,
  medicationEditPath,
  readRememberedTrackerDate,
  rememberTrackerDate,
} from './appNav';

describe('app nav helpers', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      clear: () => {
        store.clear();
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds a history link from the remembered tracker date', () => {
    rememberTrackerDate(new Date(2026, 11, 20));
    expect(historyHrefFromTracker()).toBe('/history?date=2026-12-20');
  });

  it('falls back to /history when no tracker date is stored', () => {
    expect(historyHrefFromTracker()).toBe('/history');
  });

  it('treats tracker, history, settings, add, and observe as app-shell routes', () => {
    expect(isAppShellPath('/')).toBe(true);
    expect(isAppShellPath('/history')).toBe(true);
    expect(isAppShellPath('/settings')).toBe(true);
    expect(isAppShellPath('/add')).toBe(true);
    expect(isAppShellPath('/observe')).toBe(true);
    expect(isAppShellPath('/observe/seizure')).toBe(true);
    expect(isAppShellPath('/observe/note')).toBe(true);
    expect(isAppShellPath('/medications/abc/edit')).toBe(true);
    expect(isAppShellPath('/privacy')).toBe(false);
    expect(isAppShellPath('/terms')).toBe(false);
    expect(isAppShellPath(SIGNED_OUT_PATH)).toBe(false);
  });

  it('reads the remembered tracker date for observation pages', () => {
    rememberTrackerDate(new Date(2026, 11, 20));
    expect(readRememberedTrackerDate()).toEqual(new Date(2026, 11, 20));
  });

  it('builds a medication edit path', () => {
    expect(medicationEditPath('med-1')).toBe('/medications/med-1/edit');
  });

  it('slides in the direction of the bottom tabs', () => {
    expect(appShellTabIndex('/')).toBe(0);
    expect(appShellTabIndex('/medications/abc/edit')).toBe(1);
    expect(appShellTabIndex('/observe/note')).toBe(2);
    expect(appShellTransitionDirection('/', '/settings')).toBe('from-right');
    expect(appShellTransitionDirection('/settings', '/history')).toBe('from-left');
    expect(appShellTransitionDirection('/observe', '/observe/seizure')).toBe('fade');
  });
});
