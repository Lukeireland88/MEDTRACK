import type { Medication as ScheduleMedication } from './scheduleUtils';
import { isDue } from './scheduleUtils';
import { fromDateInputValue } from './dateUtils';
import { eachLocalDateKey } from './inferUnrecordedDoses';

export type FlexibleTargetStatus = 'below' | 'met' | 'above';

export type FlexibleTargetProgressRow = {
  id: string;
  doseDate: string;
  medicationId: string;
  medicationName: string;
  loggedCount: number;
  targetCount: number;
  status: FlexibleTargetStatus;
  detail: string;
};

type MedForProgress = ScheduleMedication & {
  dosing_mode: 'time_slots' | 'flexible_daily';
  end_date: string | null;
  target_doses_per_day: number | null;
};

export function flexibleTargetStatus(
  loggedCount: number,
  targetCount: number
): FlexibleTargetStatus {
  if (loggedCount < targetCount) return 'below';
  if (loggedCount > targetCount) return 'above';
  return 'met';
}

export function flexibleTargetDetail(loggedCount: number, targetCount: number): string {
  return `${loggedCount} of ${targetCount} dose${targetCount === 1 ? '' : 's'} logged`;
}

/**
 * Daily target progress for flexible medications that have a configured goal.
 * As-needed flexible meds (no target) are omitted. This is not dose history.
 */
export function buildFlexibleTargetProgressRows(args: {
  from: string;
  toEffective: string;
  medications: MedForProgress[];
  /** Keys: `${medication_id}|${dose_date}` → count of flexible dose events */
  flexibleDoseCounts: Map<string, number>;
  medicationFilterIds: string[];
}): FlexibleTargetProgressRow[] {
  const { from, toEffective, medications, flexibleDoseCounts, medicationFilterIds } = args;
  if (from > toEffective) return [];

  const filter = medicationFilterIds.length > 0 ? new Set(medicationFilterIds) : null;
  const rows: FlexibleTargetProgressRow[] = [];

  for (const dateKey of eachLocalDateKey(from, toEffective)) {
    const dateObj = fromDateInputValue(dateKey);

    for (const med of medications) {
      if (filter && !filter.has(med.id)) continue;
      if (med.dosing_mode !== 'flexible_daily') continue;
      const target = med.target_doses_per_day;
      if (target == null || !Number.isFinite(target) || target < 1) continue;
      if (med.start_date && med.start_date > dateKey) continue;
      if (med.end_date && med.end_date < dateKey) continue;
      if (!isDue(med, dateObj)) continue;

      const loggedCount = flexibleDoseCounts.get(`${med.id}|${dateKey}`) ?? 0;
      const targetCount = Math.floor(target);
      rows.push({
        id: `flex-target-${med.id}-${dateKey}`,
        doseDate: dateKey,
        medicationId: med.id,
        medicationName: med.name,
        loggedCount,
        targetCount,
        status: flexibleTargetStatus(loggedCount, targetCount),
        detail: flexibleTargetDetail(loggedCount, targetCount),
      });
    }
  }

  rows.sort((a, b) => {
    if (a.doseDate !== b.doseDate) return a.doseDate < b.doseDate ? 1 : -1;
    return a.medicationName.localeCompare(b.medicationName);
  });

  return rows;
}
