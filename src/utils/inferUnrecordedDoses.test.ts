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

describe('inferUnrecordedDoseRows', () => {
  it('still infers unrecorded time-slot doses', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-20',
      toEffective: '2026-12-20',
      medications: [slotMed],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.detail).toBe('Morning · Not recorded');
    expect(rows[0]?.sessionName).toBe('Morning');
  });

  it('does not mark flexible as-needed medications as unrecorded when no dose was logged', () => {
    const rows = inferUnrecordedDoseRows({
      from: '2026-12-20',
      toEffective: '2026-12-21',
      medications: [flexibleAsNeeded],
      recordedSlotKeys: new Set(),
      medicationFilterIds: [],
    });
    expect(rows).toEqual([]);
  });
});
