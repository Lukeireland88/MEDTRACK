import { describe, expect, it } from 'vitest';
import { collectMedicationSlotMaps } from './medicationSlots';

describe('collectMedicationSlotMaps', () => {
  it('keeps session names and optional prescribed times', () => {
    expect(
      collectMedicationSlotMaps([
        {
          medication_id: 'med-1',
          prescribed_time: '21:00:00',
          time_slots: { name: 'Night' },
        },
        {
          medication_id: 'med-1',
          prescribed_time: null,
          time_slots: { name: 'Morning' },
        },
      ])
    ).toEqual({
      namesByMed: { 'med-1': ['Night', 'Morning'] },
      timesByMed: { 'med-1': { Night: '21:00' } },
    });
  });
});
