import type { Medication as ScheduleMedication } from './scheduleUtils';
import { isDue } from './scheduleUtils';
import { fromDateInputValue, toLocalDateKey } from './dateUtils';
import {
  unloggedSessionLabel,
  unloggedSessionStatus,
  type UnloggedSessionStatus,
} from './sessionReporting';

export type UnrecordedDoseRow = {
  id: string;
  doseDate: string;
  medicationId: string;
  medicationName: string;
  sessionName: string;
  kind: 'slot';
  status: UnloggedSessionStatus;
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

/**
 * Infer time-slot doses that were due but never marked taken / not taken.
 * Flexible medications are as-needed logs: a day with no recorded dose is not
 * treated as unrecorded.
 *
 * Today and future dates stay Pending until the local reporting day ends.
 * Past dates without a recording are Not recorded.
 */
export function inferUnrecordedDoseRows(args: {
  from: string;
  to: string;
  medications: MedForInference[];
  /** Keys: `${medication_id}|${time_slot_id}|${dose_date}` */
  recordedSlotKeys: Set<string>;
  medicationFilterIds: string[];
  now?: Date;
}): UnrecordedDoseRow[] {
  const {
    from,
    to,
    medications,
    recordedSlotKeys,
    medicationFilterIds,
    now = new Date(),
  } = args;

  if (from > to) return [];

  const filter =
    medicationFilterIds.length > 0 ? new Set(medicationFilterIds) : null;
  const rows: UnrecordedDoseRow[] = [];

  for (const dateKey of eachLocalDateKey(from, to)) {
    const dateObj = fromDateInputValue(dateKey);
    const status = unloggedSessionStatus(dateKey, now);
    const statusLabel = unloggedSessionLabel(status);

    for (const med of medications) {
      if (filter && !filter.has(med.id)) continue;
      if (med.dosing_mode === 'flexible_daily') continue;
      if (med.start_date && med.start_date > dateKey) continue;
      if (med.end_date && med.end_date < dateKey) continue;
      if (!isDue(med, dateObj)) continue;

      for (const slot of med.slots) {
        const key = `${med.id}|${slot.id}|${dateKey}`;
        if (recordedSlotKeys.has(key)) continue;
        rows.push({
          id: `${status === 'pending' ? 'pend' : 'unrec'}-${med.id}-${slot.id}-${dateKey}`,
          doseDate: dateKey,
          medicationId: med.id,
          medicationName: med.name,
          sessionName: slot.name,
          kind: 'slot',
          status,
          detail: `${slot.name} · ${statusLabel}`,
        });
      }
    }
  }

  return rows;
}
