import { supabase } from '../lib/supabase';
import type { MedicationWithSlots, TimeSlot } from '../types';
import { normalizeMedicationIcon } from './medicationIcons';
import { collectMedicationSlotMaps } from './medicationSlots';
import { sortMedicationSlotNames } from './timeSlotUtils';

/** Load a single active medication with time slot names for edit flows (e.g. deep link from Settings). */
export async function fetchMedicationWithSlotsById(
  medId: string,
  slotDefinitions: TimeSlot[]
): Promise<MedicationWithSlots | null> {
  const legacyOrder = ['Morning', 'Lunch', 'Evening', 'Night'];
  const legacyDefaultHours = [0, 12, 15, 19];
  const orderForSort: TimeSlot[] =
    slotDefinitions.length > 0
      ? slotDefinitions
      : legacyOrder.map((name, i) => ({
          id: '',
          name,
          sort_order: i + 1,
          default_after_hour: legacyDefaultHours[i] ?? 12,
        }));

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('*')
    .eq('id', medId)
    .eq('active', true)
    .maybeSingle();

  if (medErr || !med) return null;

  const { data: slotRows, error: slotsError } = await supabase
    .from('medication_slots')
    .select(`prescribed_time, time_slots (name)`)
    .eq('medication_id', medId);
  if (slotsError) return null;

  const slotMaps = collectMedicationSlotMaps(
    (slotRows ?? []).map((row) => ({
      medication_id: medId,
      prescribed_time: (row as { prescribed_time?: string | null }).prescribed_time ?? null,
      time_slots: (row as { time_slots: { name?: string } | { name?: string }[] | null }).time_slots,
    }))
  );
  const timeSlotNames = sortMedicationSlotNames(slotMaps.namesByMed[medId] ?? [], orderForSort);
  const dosingMode = (med.dosing_mode as MedicationWithSlots['dosing_mode']) ?? 'time_slots';
  const targetDoses = med.target_doses_per_day != null ? Number(med.target_doses_per_day) : null;

  return {
    ...med,
    dosing_mode: dosingMode,
    target_doses_per_day: targetDoses,
    max_doses_24h: med.max_doses_24h != null ? Number(med.max_doses_24h) : null,
    min_interval_minutes:
      med.min_interval_minutes != null ? Number(med.min_interval_minutes) : null,
    icon: normalizeMedicationIcon(med.icon),
    time_slot_names: timeSlotNames,
    slot_times: slotMaps.timesByMed[medId] ?? {},
    is_multiple: dosingMode === 'time_slots' && timeSlotNames.length > 1,
  };
}
