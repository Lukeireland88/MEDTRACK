import type { Medication as ScheduleMedication } from './scheduleUtils';
import { isDue } from './scheduleUtils';
import { combineLocalDateWithTime, fromDateInputValue, toLocalDateKey } from './dateUtils';

export type UnrecordedDoseRow = {
  id: string;
  at: string;
  doseDate: string;
  medicationId: string;
  medicationName: string;
  sessionName: string;
  kind: 'slot';
  detail: string;
};

type SlotInfo = {
  id: string;
  name: string;
};

type MedForInference = ScheduleMedication & {
  dosing_mode: 'time_slots' | 'flexible_daily';
  end_date: string | null;
  slots: SlotInfo[];
};

/** Inclusive local YYYY-MM-DD keys from `from` through `to`. */
export function eachLocalDateKey(from: string, to: string): string[] {
  const keys: string[] = [];
  if (from > to) return keys;
  const cur = fromDateInputValue(from);
  const end = fromDateInputValue(to);
  while (cur <= end) {
    keys.push(toLocalDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return keys;
}

export function noonLocalIso(dateKey: string): string {
  return combineLocalDateWithTime(fromDateInputValue(dateKey), '12:00');
}

/**
 * Infer time-slot doses that were due but never marked taken / not taken.
 * Flexible medications are as-needed logs: a day with no recorded dose is not
 * treated as unrecorded.
 */
export function inferUnrecordedDoseRows(args: {
  from: string;
  toEffective: string;
  medications: MedForInference[];
  /** Keys: `${medication_id}|${time_slot_id}|${dose_date}` */
  recordedSlotKeys: Set<string>;
  medicationFilterIds: string[];
}): UnrecordedDoseRow[] {
  const {
    from,
    toEffective,
    medications,
    recordedSlotKeys,
    medicationFilterIds,
  } = args;

  if (from > toEffective) return [];

  const filter =
    medicationFilterIds.length > 0 ? new Set(medicationFilterIds) : null;
  const rows: UnrecordedDoseRow[] = [];

  for (const dateKey of eachLocalDateKey(from, toEffective)) {
    const dateObj = fromDateInputValue(dateKey);

    for (const med of medications) {
      if (filter && !filter.has(med.id)) continue;
      if (med.dosing_mode === 'flexible_daily') continue;
      if (med.start_date && med.start_date > dateKey) continue;
      if (med.end_date && med.end_date < dateKey) continue;
      if (!isDue(med, dateObj)) continue;

      // Today included: all due sessions show as Not recorded until logged
      // (no wait for session default_after_hour).
      for (const slot of med.slots) {
        const key = `${med.id}|${slot.id}|${dateKey}`;
        if (recordedSlotKeys.has(key)) continue;
        rows.push({
          id: `unrec-${med.id}-${slot.id}-${dateKey}`,
          at: noonLocalIso(dateKey),
          doseDate: dateKey,
          medicationId: med.id,
          medicationName: med.name,
          sessionName: slot.name,
          kind: 'slot',
          detail: `${slot.name} · Not recorded`,
        });
      }
    }
  }

  return rows;
}
