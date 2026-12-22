import { supabase } from '../lib/supabase';
import type { ConfirmOptions } from '../contexts/ConfirmContext';
import type { MedicationWithSlots } from '../types';
import type { MedicationFormData } from '../components/AddMedicationModal';
import { toLocalDateKey } from './dateUtils';
import { normalizeMedicationIcon } from './medicationIcons';
import { optionalMedicationText } from './medicationDetails';
import { normalizePrescribedTime } from './prescribedTime';

export function medicationToFormData(med: MedicationWithSlots): MedicationFormData {
  return {
    id: med.id,
    name: med.name,
    icon: normalizeMedicationIcon(med.icon),
    dosingMode: med.dosing_mode ?? 'time_slots',
    timeSlots: med.time_slot_names,
    slotTimes: med.slot_times ?? {},
    targetDosesPerDay: med.target_doses_per_day != null ? med.target_doses_per_day : '',
    maxDoses24h: med.max_doses_24h != null ? med.max_doses_24h : '',
    minIntervalMinutes: med.min_interval_minutes != null ? med.min_interval_minutes : '',
    pattern: med.schedule_type,
    daysOfWeek: med.days_of_week || [],
    startDate: med.start_date || '',
    intervalDays: med.interval_days || 1,
    notes: med.notes || '',
    strength: med.strength || '',
    prescribedDose: med.prescribed_dose || '',
    endDate: med.end_date || '',
    pauseStartDate: (med.pause_start_date as string | null) || '',
    pauseEndDate: (med.pause_end_date as string | null) || '',
  };
}

function generateWhenText(formData: MedicationFormData): string {
  if (formData.dosingMode === 'flexible_daily') {
    return 'Flexible';
  }
  if (formData.pattern === 'daily') {
    return 'Daily';
  }
  if (formData.pattern === 'days_of_week') {
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const selectedDays = formData.daysOfWeek.sort().map((day) => dayNames[day - 1]);
    return selectedDays.join(', ');
  }
  return `Every ${formData.intervalDays} day${formData.intervalDays > 1 ? 's' : ''}`;
}

export async function saveMedicationRecord({
  userId,
  formData,
  confirm,
  showError,
}: {
  userId: string;
  formData: MedicationFormData;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  showError: (message: string) => void;
}): Promise<boolean> {
  try {
    const whenText = generateWhenText(formData);
    const isFlexible = formData.dosingMode === 'flexible_daily';
    const targetDoses =
      isFlexible && formData.targetDosesPerDay !== '' ? Number(formData.targetDosesPerDay) : null;
    const maxDoses24h = isFlexible && formData.maxDoses24h !== '' ? Number(formData.maxDoses24h) : null;
    const minIntervalMinutes =
      isFlexible && formData.minIntervalMinutes !== '' ? Number(formData.minIntervalMinutes) : null;

    const todayLocal = toLocalDateKey(new Date());
    const pauseStartRaw = formData.pauseStartDate || '';
    const pauseEndRaw = formData.pauseEndDate || '';
    const pauseStart = pauseStartRaw || (pauseEndRaw ? todayLocal : '');
    const pauseEnd = pauseEndRaw || (pauseStartRaw ? pauseStartRaw : '');

    if (pauseStart && pauseEnd && pauseStart > pauseEnd) {
      showError('Pause start date must be on or before the pause end date.');
      return false;
    }

    const medPayload = {
      name: formData.name,
      when_text: whenText,
      schedule_type: formData.pattern,
      days_of_week: formData.pattern === 'days_of_week' ? formData.daysOfWeek : null,
      start_date: formData.startDate || null,
      interval_days: formData.pattern === 'every_n_days_from_start' ? formData.intervalDays : null,
      notes: formData.notes || null,
      strength: optionalMedicationText(formData.strength),
      prescribed_dose: optionalMedicationText(formData.prescribedDose),
      end_date: formData.endDate || null,
      pause_start_date: pauseStart || null,
      pause_end_date: pauseEnd || null,
      dosing_mode: formData.dosingMode,
      target_doses_per_day: isFlexible ? targetDoses : null,
      max_doses_24h: maxDoses24h,
      min_interval_minutes: minIntervalMinutes,
      icon: normalizeMedicationIcon(formData.icon),
      user_id: userId,
    };

    const nameNorm = formData.name.trim().toLowerCase();
    if (nameNorm) {
      const { data: activeForDupCheck, error: dupCheckError } = await supabase
        .from('medications')
        .select('id, name')
        .eq('active', true);

      if (dupCheckError) throw dupCheckError;

      const conflicting = activeForDupCheck?.find(
        (m) => m.name.trim().toLowerCase() === nameNorm && m.id !== formData.id
      );

      if (conflicting) {
        const proceed = await confirm({
          title: 'Duplicate name',
          message: `You already have a medication named "${conflicting.name}". Adding or saving this creates a separate entry and splits dose history.\n\nContinue anyway?`,
          confirmLabel: 'Continue',
          tone: 'default',
        });
        if (!proceed) return false;
      }
    }

    const logRows = formData.coursePeriodLog ?? [];
    const filledPeriods = logRows.filter((r) => r.startDate.trim());
    for (const r of filledPeriods) {
      if (r.endDate.trim() && r.startDate > r.endDate) {
        showError('Course history: end date must be on or after start date for each row.');
        return false;
      }
    }

    let savedMedId: string;

    if (formData.id) {
      if (!pauseStart && !pauseEnd) {
        const { data: freshRow, error: freshErr } = await supabase
          .from('medications')
          .select('pause_start_date, pause_end_date')
          .eq('id', formData.id)
          .single();
        if (freshErr) throw freshErr;

        const prevStart = (freshRow?.pause_start_date as string | null) || null;
        const prevEnd = (freshRow?.pause_end_date as string | null) || null;
        if (prevStart || prevEnd) {
          const startDay = prevStart ?? prevEnd ?? todayLocal;
          const endDay = prevEnd ?? prevStart ?? todayLocal;
          const wasActive = todayLocal >= startDay && todayLocal <= endDay;

          if (wasActive) {
            const pauseEndLogged = prevEnd && prevEnd < todayLocal ? prevEnd : todayLocal;

            const { error: pauseLogError } = await supabase.from('medication_pause_periods').insert({
              medication_id: formData.id,
              pause_start_date: startDay,
              pause_end_date: pauseEndLogged,
              notes: prevEnd && prevEnd > todayLocal ? 'Auto-logged (manual resume early)' : 'Auto-logged (manual resume)',
            });
            if (pauseLogError) throw pauseLogError;
          }
        }
      }

      const { error: medError } = await supabase.from('medications').update(medPayload).eq('id', formData.id);

      if (medError) throw medError;

      const { error: slotDeleteError } = await supabase
        .from('medication_slots')
        .delete()
        .eq('medication_id', formData.id);
      if (slotDeleteError) throw slotDeleteError;

      if (!isFlexible) {
        const { data: timeSlots, error: slotLookupError } = await supabase
          .from('time_slots')
          .select('id, name')
          .in('name', formData.timeSlots);
        if (slotLookupError) throw slotLookupError;

        if (timeSlots?.length) {
          const slots = timeSlots.map((slot) => ({
            medication_id: formData.id,
            time_slot_id: slot.id,
            prescribed_time: normalizePrescribedTime(formData.slotTimes?.[slot.name]),
          }));
          const { error: slotInsertError } = await supabase.from('medication_slots').insert(slots);
          if (slotInsertError) throw slotInsertError;
        }
      }
      savedMedId = formData.id;
    } else {
      const { data: maxRow } = await supabase
        .from('medications')
        .select('sort_order')
        .eq('active', true)
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextSort = (maxRow?.sort_order ?? 0) + 1;

      const { data: newMed, error: medError } = await supabase
        .from('medications')
        .insert({ ...medPayload, sort_order: nextSort })
        .select()
        .single();

      if (medError) throw medError;
      if (!newMed) throw new Error('No medication returned after insert');

      if (!isFlexible) {
        const { data: timeSlots, error: slotLookupError } = await supabase
          .from('time_slots')
          .select('id, name')
          .in('name', formData.timeSlots);
        if (slotLookupError) throw slotLookupError;

        if (timeSlots?.length) {
          const slots = timeSlots.map((slot) => ({
            medication_id: newMed.id,
            time_slot_id: slot.id,
            prescribed_time: normalizePrescribedTime(formData.slotTimes?.[slot.name]),
          }));
          const { error: slotInsertError } = await supabase.from('medication_slots').insert(slots);
          if (slotInsertError) throw slotInsertError;
        }
      }
      savedMedId = newMed.id;
    }

    const { error: delPeriodsError } = await supabase
      .from('medication_course_periods')
      .delete()
      .eq('medication_id', savedMedId);
    if (delPeriodsError) throw delPeriodsError;

    if (filledPeriods.length > 0) {
      const { error: insPeriodsError } = await supabase.from('medication_course_periods').insert(
        filledPeriods.map((r) => ({
          medication_id: savedMedId,
          start_date: r.startDate,
          end_date: r.endDate.trim() ? r.endDate : null,
          notes: r.notes.trim() ? r.notes : null,
        }))
      );
      if (insPeriodsError) throw insPeriodsError;
    }

    return true;
  } catch (error) {
    console.error('Error saving medication:', error);
    showError('Failed to save medication. Please try again.');
    return false;
  }
}

export async function deleteMedicationRecord({
  medicationId,
  showError,
}: {
  medicationId: string;
  showError: (message: string) => void;
}): Promise<boolean> {
  try {
    await supabase.from('medication_slots').delete().eq('medication_id', medicationId);

    const { error } = await supabase.from('medications').delete().eq('id', medicationId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error deleting medication:', error);
    showError('Failed to delete medication. Please try again.');
    return false;
  }
}
