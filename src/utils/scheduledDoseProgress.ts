import type { MedicationWithSlots, SlotDoseState } from '../types';
import { isDue } from './scheduleUtils';

export type ScheduledDoseProgress = {
  scheduled: number;
  recorded: number;
  taken: number;
  notTaken: number;
  awaiting: number;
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
}): ScheduledDoseProgress {
  const { medications, selectedDate, slotIdByName, daySlotDoses } = args;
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
  return {
    scheduled,
    recorded,
    taken,
    notTaken,
    awaiting: Math.max(0, scheduled - recorded),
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
