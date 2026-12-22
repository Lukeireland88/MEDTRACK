import type { MedicationWithSlots, SlotDoseState } from '../types';
import { toLocalDateKey } from './dateUtils';
import { isDue } from './scheduleUtils';
import { unloggedSessionStatus } from './sessionReporting';

export type ScheduledDoseProgress = {
  scheduled: number;
  recorded: number;
  taken: number;
  notTaken: number;
  awaiting: number;
  pending: number;
  notRecorded: number;
};

export function scheduledDoseKey(medicationId: string, timeSlotId: string): string {
  return `${medicationId}|${timeSlotId}`;
}

/**
 * Day-level progress for scheduled time-slot doses.
 * Flexible doses, paused medications, and medications that are not due are excluded.
 */
export function summarizeScheduledDoseProgress(args: {
  medications: MedicationWithSlots[];
  selectedDate: Date;
  slotIdByName: Record<string, string>;
  daySlotDoses: Record<string, SlotDoseState>;
  now?: Date;
}): ScheduledDoseProgress {
  const { medications, selectedDate, slotIdByName, daySlotDoses, now = new Date() } = args;
  let scheduled = 0;
  let taken = 0;
  let notTaken = 0;

  for (const med of medications) {
    if (med.dosing_mode === 'flexible_daily') continue;
    if (!isDue(med, selectedDate)) continue;

    for (const slotName of med.time_slot_names) {
      scheduled += 1;
      const slotId = slotIdByName[slotName];
      if (!slotId) continue;
      const state = daySlotDoses[scheduledDoseKey(med.id, slotId)];
      if (!state) continue;
      if (state.taken) taken += 1;
      else notTaken += 1;
    }
  }

  const recorded = taken + notTaken;
  const awaiting = Math.max(0, scheduled - recorded);
  const unlogged = unloggedSessionStatus(toLocalDateKey(selectedDate), now);
  return {
    scheduled,
    recorded,
    taken,
    notTaken,
    awaiting,
    pending: unlogged === 'pending' ? awaiting : 0,
    notRecorded: unlogged === 'not_recorded' ? awaiting : 0,
  };
}

/** Outstanding scheduled recordings per session. Flexible doses are excluded. */
export function outstandingRecordingsBySession(args: {
  medications: MedicationWithSlots[];
  selectedDate: Date;
  sessionNames: string[];
  slotIdByName: Record<string, string>;
  daySlotDoses: Record<string, SlotDoseState>;
}): Record<string, number> {
  const { medications, selectedDate, sessionNames, slotIdByName, daySlotDoses } = args;
  const counts: Record<string, number> = {};
  sessionNames.forEach((name) => {
    counts[name] = 0;
  });

  for (const med of medications) {
    if (med.dosing_mode === 'flexible_daily') continue;
    if (!isDue(med, selectedDate)) continue;

    for (const slotName of med.time_slot_names) {
      if (!(slotName in counts)) continue;
      const slotId = slotIdByName[slotName];
      if (!slotId) {
        counts[slotName] += 1;
        continue;
      }
      if (!daySlotDoses[scheduledDoseKey(med.id, slotId)]) {
        counts[slotName] += 1;
      }
    }
  }

  return counts;
}
