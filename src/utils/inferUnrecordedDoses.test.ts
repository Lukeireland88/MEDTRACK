import { describe, expect, it } from 'vitest';
import { inferUnrecordedDoseRows } from './inferUnrecordedDoses';

const slotMed = {
  id: 'slot-1',
  name: 'Morning tablet',
  when_text: 'Daily',
  schedule_type: 'daily' as const,
  days_of_week: null,
  start_date: '2026-12-01',
  interval_days: null,
  pause_start_date: null,
  pause_end_date: null,
  active: true,
  dosing_mode: 'time_slots' as const,
  end_date: null,
  slots: [{ id: 'slot-morning', name: 'Morning' }],
};

const flexibleAsNeeded = {
  id: 'flex-prn',
  name: 'Rescue inhaler',
  when_text: 'Flexible daily (log each dose)',
  schedule_type: 'daily' as const,
  days_of_week: null,
  start_date: '2026-12-01',
  interval_days: null,
  pause_start_date: null,
  pause_end_date: null,
  active: true,
  dosing_mode: 'flexible_daily' as const,
  end_date: null,
  slots: [],
};

const pausedMed = {
  ...slotMed,
  id: 'paused-1',
  name: 'Paused tablet',
  pause_start_date: '2026-12-20',
  pause_end_date: '2026-12-22',
};

describe('inferUnrecordedDoseRows', () => {
  const now = new Date(2026, 11, 22, 9, 0, 0);

  it('marks a past unlogged time-slot dose as not recorded', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-20',
      to: '2026-12-20',
      medications: [slotMed],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
      now,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe('not_recorded');
    expect(rows[0]?.detail).toBe('Morning · Not recorded');
    expect(rows[0]?.sessionName).toBe('Morning');
    expect(rows[0]?.doseDate).toBe('2026-12-20');
  });

  it('marks today and future unlogged sessions as pending', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-22',
      to: '2026-12-23',
      medications: [slotMed],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
      now,
    });
    expect(rows.map((row) => row.status)).toEqual(['pending', 'pending']);
    expect(rows[0]?.detail).toBe('Morning · Pending');
  });

  it('does not mark flexible as-needed medications as unrecorded when no dose was logged', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-20',
      to: '2026-12-21',
      medications: [flexibleAsNeeded],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
      now,
    });
    expect(rows).toEqual([]);
  });

  it('does not infer pending or not recorded rows for paused medications', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-20',
      to: '2026-12-22',
      medications: [pausedMed],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
      now,
    });
    expect(rows).toEqual([]);
  });
});
