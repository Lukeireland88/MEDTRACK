import { describe, expect, it } from 'vitest';
import { buildFlexibleTargetProgressRows } from './flexibleTargetProgress';

const targeted = {
  id: 'flex-target',
  name: 'Pain relief',
  when_text: '4 doses per day (flexible times)',
  schedule_type: 'daily' as const,
  days_of_week: null,
  start_date: '2026-12-01',
  interval_days: null,
  pause_start_date: null,
  pause_end_date: null,
  active: true,
  dosing_mode: 'flexible_daily' as const,
  end_date: null,
  target_doses_per_day: 4,
};

const asNeeded = {
  ...targeted,
  id: 'flex-prn',
  name: 'Rescue inhaler',
  target_doses_per_day: null,
};

describe('buildFlexibleTargetProgressRows', () => {
  it('omits as-needed flexible medications with no daily target', () => {
    const rows = buildFlexibleTargetProgressRows({
      from: '2026-12-20',
      toEffective: '2026-12-20',
      medications: [asNeeded],
      flexibleDoseCounts: new Map(),
      medicationFilterIds: [],
    });
    expect(rows).toEqual([]);
  });

  it('reports target progress separately from dose history, including zero-dose days', () => {
    const counts = new Map<string, number>([['flex-target|2026-12-21', 2]]);
    const rows = buildFlexibleTargetProgressRows({
      from: '2026-12-20',
      toEffective: '2026-12-21',
      medications: [targeted],
      flexibleDoseCounts: counts,
      medicationFilterIds: [],
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      doseDate: '2026-12-21',
      loggedCount: 2,
      targetCount: 4,
      status: 'below',
      detail: '2 of 4 doses logged',
    });
    expect(rows[1]).toMatchObject({
      doseDate: '2026-12-20',
      loggedCount: 0,
      targetCount: 4,
      status: 'below',
      detail: '0 of 4 doses logged',
    });
  });

  it('respects the medication filter', () => {
    const rows = buildFlexibleTargetProgressRows({
      from: '2026-12-20',
      toEffective: '2026-12-20',
      medications: [targeted, asNeeded],
      flexibleDoseCounts: new Map(),
      medicationFilterIds: ['flex-prn'],
    });
    expect(rows).toEqual([]);
  });
});
