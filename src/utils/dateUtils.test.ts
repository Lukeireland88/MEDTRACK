import { describe, expect, it } from 'vitest';
import { formatTrackerHeading, last7DaysRange } from './dateUtils';

describe('last7DaysRange', () => {
  it('includes today and the previous six local calendar days', () => {
    const now = new Date(2026, 11, 22, 15, 30, 0);
    expect(last7DaysRange(now)).toEqual({
      from: '2026-12-16',
      to: '2026-12-22',
    });
  });

  it('spans exactly seven inclusive calendar dates', () => {
    const now = new Date(2026, 11, 22, 8, 0, 0);
    const { from, to } = last7DaysRange(now);
    const start = new Date(2026, 11, 16);
    const end = new Date(2026, 11, 22);
    expect(from).toBe('2026-12-16');
    expect(to).toBe('2026-12-22');
    const dayCount =
      Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    expect(dayCount).toBe(7);
  });

  it('crosses month boundaries using local dates', () => {
    const now = new Date(2026, 2, 3, 0, 5, 0);
    expect(last7DaysRange(now)).toEqual({
      from: '2026-02-25',
      to: '2026-03-03',
    });
  });

  it('uses local calendar dates rather than UTC', () => {
    const now = new Date(2026, 0, 1, 0, 30, 0);
    const range = last7DaysRange(now);
    expect(range.to).toBe('2026-01-01');
    expect(range.from).toBe('2025-12-26');
  });
});

describe('formatTrackerHeading', () => {
  const now = new Date(2026, 11, 22, 15, 0, 0);

  it('uses Today for the current local date', () => {
    expect(formatTrackerHeading(new Date(2026, 11, 22, 8, 0, 0), now)).toBe('Today');
  });

  it('uses a single-line weekday and date for any other day', () => {
    expect(formatTrackerHeading(new Date(2026, 11, 23), now)).toBe('Wednesday 23 December');
    expect(formatTrackerHeading(new Date(2026, 11, 23), now)).not.toMatch(/\n/);
  });

  it('includes the year when the selected day is in another year', () => {
    expect(formatTrackerHeading(new Date(2025, 11, 23), now)).toBe('Tuesday 23 December 2025');
  });
});
