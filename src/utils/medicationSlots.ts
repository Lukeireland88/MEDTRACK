import { normalizePrescribedTime } from './prescribedTime';

type SlotJoinRow = {
  medication_id: string;
  prescribed_time?: string | null;
  time_slots:
    | { id?: string; name?: string }
    | { id?: string; name?: string }[]
    | null;
};

export type MedicationSlotMaps = {
  namesByMed: Record<string, string[]>;
  timesByMed: Record<string, Record<string, string>>;
};

function slotNameFromJoin(row: SlotJoinRow): string | null {
  const slot = Array.isArray(row.time_slots) ? row.time_slots[0] : row.time_slots;
  return slot?.name ?? null;
}

/** Group medication-session links into names and optional prescribed times. */
export function collectMedicationSlotMaps(rows: SlotJoinRow[] | null | undefined): MedicationSlotMaps {
  const namesByMed: Record<string, string[]> = {};
  const timesByMed: Record<string, Record<string, string>> = {};

  rows?.forEach((row) => {
    const name = slotNameFromJoin(row);
    if (!name) return;
    const names = namesByMed[row.medication_id] ?? [];
    if (!names.includes(name)) names.push(name);
    namesByMed[row.medication_id] = names;

    const time = normalizePrescribedTime(row.prescribed_time);
    if (!time) return;
    timesByMed[row.medication_id] = {
      ...(timesByMed[row.medication_id] ?? {}),
      [name]: time,
    };
  });

  return { namesByMed, timesByMed };
}
