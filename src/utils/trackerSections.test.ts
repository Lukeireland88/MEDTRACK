import { describe, expect, it } from 'vitest';
import type { MedicationWithSlots } from '../types';
import { groupTrackerMedications, trackerSectionTitle } from './trackerSections';

const selectedDate = new Date(2026, 11, 22);
const now = new Date(2026, 11, 22, 9, 0, 0);

function med(
  partial: Partial<MedicationWithSlots> & Pick<MedicationWithSlots, 'id' | 'name'>
): MedicationWithSlots {
  return {
    when_text: 'Daily',
    schedule_type: 'daily',
    days_of_week: null,
    start_date: '2026-12-01',
    interval_days: null,
    notes: null,
    end_date: null,
    pause_start_date: null,
    pause_end_date: null,
    active: true,
    dosing_mode: 'time_slots',
    target_doses_per_day: null,
    max_doses_24h: null,
    min_interval_minutes: null,
    sort_order: 0,
    icon: 'pill',
    time_slot_names: ['Morning'],
    is_multiple: false,
    ...partial,
  };
}

describe('groupTrackerMedications', () => {
  it('places each medication in one section and keeps sort_order within a section', () => {
    const medications = [
      med({ id: 'later', name: 'Later', sort_order: 3 }),
      med({ id: 'taken', name: 'Taken', sort_order: 2 }),
      med({ id: 'flex', name: 'Flex', dosing_mode: 'flexible_daily', sort_order: 4, time_slot_names: [] }),
      med({
        id: 'weekly',
        name: 'Weekly',
        schedule_type: 'days_of_week',
        days_of_week: [1],
        sort_order: 5,
      }),
      med({
        id: 'paused',
        name: 'Paused',
        pause_start_date: '2026-12-22',
        pause_end_date: '2026-12-23',
        sort_order: 6,
      }),
      med({ id: 'first', name: 'First', sort_order: 1 }),
    ];

    const sections = groupTrackerMedications({
      medications: [...medications].sort((a, b) => a.sort_order - b.sort_order),
      selectedDate,
      slotDoseByMedId: {
        taken: { taken: true, notTakenReason: null },
      },
      now,
    });

    expect(sections.map((s) => s.id)).toEqual([
      'awaiting',
      'recorded',
      'flexible',
      'not_due',
      'paused',
    ]);
    expect(sections[0]?.medications.map((m) => m.id)).toEqual(['first', 'later']);
    expect(sections[1]?.medications.map((m) => m.id)).toEqual(['taken']);
    expect(sections[2]?.medications.map((m) => m.id)).toEqual(['flex']);
    expect(sections[3]?.medications.map((m) => m.id)).toEqual(['weekly']);
    expect(sections[4]?.medications.map((m) => m.id)).toEqual(['paused']);
    expect(sections[0]?.title).toBe('Pending');
  });

  it('labels unlogged past-day doses as not recorded', () => {
    expect(trackerSectionTitle('awaiting', new Date(2026, 11, 21), now)).toBe('Not recorded');
    expect(trackerSectionTitle('not_due', selectedDate, now)).toBe('Not due today');
    expect(trackerSectionTitle('paused', selectedDate, now)).toBe('Paused');
  });
});
