import { describe, expect, it } from 'vitest';
import type { MedicationWithSlots } from '../types';
import {
  outstandingRecordingsBySession,
  scheduledDoseKey,
  summarizeScheduledDoseProgress,
} from './scheduledDoseProgress';

const selectedDate = new Date(2026, 11, 22);
const now = new Date(2026, 11, 22, 9, 0, 0);

function med(partial: Partial<MedicationWithSlots> & Pick<MedicationWithSlots, 'id' | 'name'>): MedicationWithSlots {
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

describe('summarizeScheduledDoseProgress', () => {
  const slotIdByName = { Morning: 'slot-m', Evening: 'slot-e' };

  it('counts taken, not taken, and awaiting scheduled doses', () => {
    const medications = [
      med({ id: 'a', name: 'A', time_slot_names: ['Morning', 'Evening'], is_multiple: true }),
      med({ id: 'b', name: 'B', time_slot_names: ['Morning'] }),
    ];
    const daySlotDoses = {
      [scheduledDoseKey('a', 'slot-m')]: { taken: true, notTakenReason: null },
      [scheduledDoseKey('a', 'slot-e')]: { taken: false, notTakenReason: 'Asleep' },
    };

    expect(
      summarizeScheduledDoseProgress({
        medications,
        selectedDate,
        slotIdByName,
        daySlotDoses,
        now,
      })
    ).toEqual({
      scheduled: 3,
      recorded: 2,
      taken: 1,
      notTaken: 1,
      awaiting: 1,
      pending: 1,
      notRecorded: 0,
    });
  });

  it('treats unlogged doses on a past day as not recorded', () => {
    expect(
      summarizeScheduledDoseProgress({
        medications: [med({ id: 'due', name: 'Due' })],
        selectedDate: new Date(2026, 11, 21),
        slotIdByName,
        daySlotDoses: {},
        now,
      })
    ).toEqual({
      scheduled: 1,
      recorded: 0,
      taken: 0,
      notTaken: 0,
      awaiting: 1,
      pending: 0,
      notRecorded: 1,
    });
  });

  it('excludes flexible, paused, and not-due medications', () => {
    const medications = [
      med({
        id: 'flex',
        name: 'Flexible',
        dosing_mode: 'flexible_daily',
        time_slot_names: [],
        target_doses_per_day: 4,
      }),
      med({
        id: 'paused',
        name: 'Paused',
        pause_start_date: '2026-12-22',
        pause_end_date: '2026-12-22',
      }),
      med({
        id: 'weekly',
        name: 'Weekly',
        schedule_type: 'days_of_week',
        days_of_week: [1],
      }),
      med({ id: 'due', name: 'Due' }),
    ];

    expect(
      summarizeScheduledDoseProgress({
        medications,
        selectedDate,
        slotIdByName,
        daySlotDoses: {},
        now,
      })
    ).toEqual({
      scheduled: 1,
      recorded: 0,
      taken: 0,
      notTaken: 0,
      awaiting: 1,
      pending: 1,
      notRecorded: 0,
    });
  });

  it('counts outstanding recordings per session and ignores flexible doses', () => {
    const medications = [
      med({ id: 'a', name: 'A', time_slot_names: ['Morning', 'Evening'], is_multiple: true }),
      med({ id: 'b', name: 'B', time_slot_names: ['Morning'] }),
      med({
        id: 'flex',
        name: 'Flexible',
        dosing_mode: 'flexible_daily',
        time_slot_names: [],
        target_doses_per_day: 3,
      }),
    ];
    const daySlotDoses = {
      [scheduledDoseKey('a', 'slot-m')]: { taken: true, notTakenReason: null },
    };

    expect(
      outstandingRecordingsBySession({
        medications,
        selectedDate,
        sessionNames: ['Morning', 'Evening'],
        slotIdByName,
        daySlotDoses,
      })
    ).toEqual({
      Morning: 1,
      Evening: 1,
    });
  });
});
