import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, NotebookPen, Pill, Settings } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { DosingMode, MedicationDoseEvent, MedicationWithSlots, SlotDoseState, TimeSlot } from '../types';
import {
  getDefaultTimeSlot,
  toDateInputValue,
  toLocalDateKey,
  toLocalDateOnly,
} from '../utils/dateUtils';
import { fetchMedicationWithSlotsById } from '../utils/fetchMedicationWithSlots';
import { normalizeMedicationIcon } from '../utils/medicationIcons';
import {
  getDefaultTimeSlotFromOrder,
  pickDefaultSessionForHour,
  sortMedicationSlotNames,
} from '../utils/timeSlotUtils';
import { useAuth } from '../contexts/AuthContext';
import { useBottomNav } from '../contexts/BottomNavContext';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';
import { useToast } from '../contexts/ToastContext';
import { useConfirm } from '../contexts/ConfirmContext';
import Button from '../components/ui/Button';
import DateNav from '../components/DateNav';
import TimeSlotPicker from '../components/TimeSlotPicker';
import MedTable from '../components/MedTable';
import Notices from '../components/Notices';
import AddMedicationModal, { MedicationFormData } from '../components/AddMedicationModal';
import MedicationHistoryModal from '../components/MedicationHistoryModal';
import AuthModal from '../components/AuthModal';
import MarkNotTakenModal from '../components/MarkNotTakenModal';
import LogSeizureModal from '../components/LogSeizureModal';
import AddEventModal, { AddEventPayload } from '../components/AddEventModal';
import AddLogPickerModal from '../components/AddLogPickerModal';
import DoseLimitWarningModal from '../components/DoseLimitWarningModal';
import LandingPage from './LandingPage';
import {
  describeDoseLimitViolations,
  evaluateDoseLimits,
  type DoseLimitViolation,
} from '../utils/doseLimitUtils';
import { rememberTrackerDate } from '../utils/appNav';

export default function TrackerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { setAction: setBottomNavAction } = useBottomNav();
  const pageBg = usePageBackgroundProps();
  const { showError } = useToast();
  const { confirm } = useConfirm();
  const [selectedDate, setSelectedDate] = useState<Date>(toLocalDateOnly(new Date()));
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(getDefaultTimeSlot());
  const [slotDefinitions, setSlotDefinitions] = useState<TimeSlot[]>([]);
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<string>('');
  const [medications, setMedications] = useState<MedicationWithSlots[]>([]);
  const [slotDoseByMedId, setSlotDoseByMedId] = useState<Record<string, SlotDoseState>>({});
  const slotDoseRef = useRef(slotDoseByMedId);
  slotDoseRef.current = slotDoseByMedId;
  /** Bumped on an optimistic dose toggle so an in-flight status reload cannot paint over it. */
  const doseStatusEpoch = useRef(0);
  const doseWriteChain = useRef<Record<string, Promise<void>>>({});
  const doseWriteGeneration = useRef<Record<string, number>>({});
  const trackerViewKeyRef = useRef('');
  trackerViewKeyRef.current = `${user?.id ?? ''}|${selectedTimeSlot}|${toLocalDateKey(selectedDate)}`;
  const [markNotTakenMedId, setMarkNotTakenMedId] = useState<string | null>(null);
  const [flexibleDoseEvents, setFlexibleDoseEvents] = useState<
    Record<string, Pick<MedicationDoseEvent, 'id' | 'taken_at'>[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [editingMedication, setEditingMedication] = useState<MedicationFormData | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyMedicationId, setHistoryMedicationId] = useState<string>('');
  const [historyMedicationName, setHistoryMedicationName] = useState<string>('');
  const [historyDosingMode, setHistoryDosingMode] = useState<DosingMode>('time_slots');
  const [reorderMode, setReorderMode] = useState(false);
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const [addLogPickerOpen, setAddLogPickerOpen] = useState(false);
  const [logSeizureOpen, setLogSeizureOpen] = useState(false);
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [doseLimitPrompt, setDoseLimitPrompt] = useState<{
    medId: string;
    medicationName: string;
    takenAtIso: string;
    messages: string[];
  } | null>(null);
  const [doseLimitContinuing, setDoseLimitContinuing] = useState(false);

  const refreshSlotDefinitions = useCallback(async () => {
    if (!user) {
      setSlotDefinitions([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('time_slots')
        .select('id, name, sort_order, default_after_hour')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      const defs = (data as TimeSlot[]) ?? [];
      setSlotDefinitions(defs);
      const names = defs.map((d) => d.name);
      if (names.length > 0) {
        setSelectedTimeSlot((prev) => {
          if (names.includes(prev)) return prev;
          return pickDefaultSessionForHour(defs, names);
        });
      }
    } catch (e) {
      console.error('Error loading time slots:', e);
    }
  }, [user]);

  useEffect(() => {
    void refreshSlotDefinitions();
  }, [refreshSlotDefinitions]);

  useEffect(() => {
    if (!user) {
      setMedications([]);
      setSlotDoseByMedId({});
      setFlexibleDoseEvents({});
      setAvailableTimeSlots([]);
      setLoading(false);
      return;
    }
    loadMedications();
    loadTakenStatus();
  }, [user, selectedTimeSlot, selectedDate, slotDefinitions]);

  const loadTakenStatus = async () => {
    const epochAtStart = doseStatusEpoch.current;
    const viewKeyAtStart = trackerViewKeyRef.current;
    const stillCurrent = () =>
      epochAtStart === doseStatusEpoch.current && viewKeyAtStart === trackerViewKeyRef.current;

    try {
      const { data: timeSlot } = await supabase
        .from('time_slots')
        .select('id')
        .eq('name', selectedTimeSlot)
        .maybeSingle();

      if (!stillCurrent()) return;

      if (!timeSlot) {
        setSlotDoseByMedId({});
        return;
      }

      const dateString = toLocalDateKey(selectedDate);

      const { data: dosesTaken } = await supabase
        .from('doses_taken')
        .select('medication_id, taken, not_taken_reason')
        .eq('time_slot_id', timeSlot.id)
        .eq('dose_date', dateString);

      if (!stillCurrent()) return;

      const statusMap: Record<string, SlotDoseState> = {};
      dosesTaken?.forEach((dose: { medication_id: string; taken: boolean; not_taken_reason: string | null }) => {
        statusMap[dose.medication_id] = {
          taken: dose.taken,
          notTakenReason: dose.not_taken_reason ?? null,
        };
      });

      setSlotDoseByMedId(statusMap);
    } catch (error) {
      console.error('Error loading taken status:', error);
      if (!stillCurrent()) return;
      showError('Could not load dose status. Pull to refresh or try again.');
    }
  };

  const loadMedications = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setLoadError(null);
    try {
      // Load ALL active medications
      const { data: allMeds, error: medsError } = await supabase
        .from('medications')
        .select('*')
        .eq('active', true);

      if (medsError) {
        console.error('Error loading medications:', medsError);
        setMedications([]);
        setFlexibleDoseEvents({});
        setLoadError('Could not load medications. Please try again.');
        if (!opts?.silent) setLoading(false);
        return;
      }

      if (!allMeds || allMeds.length === 0) {
        setMedications([]);
        setAvailableTimeSlots([]);
        setFlexibleDoseEvents({});
        if (!opts?.silent) setLoading(false);
        return;
      }

      // Auto-log ended pauses (pause-until has passed) and clear pause fields so we don't log repeatedly.
      // This runs opportunistically on load (client-side) since we don't have a server scheduler here.
      const todayLocal = toLocalDateKey(new Date());
      const endedPauseMeds = allMeds.filter((m: any) => {
        const end = (m.pause_end_date as string | null) || null;
        const start = (m.pause_start_date as string | null) || null;
        if (!end) return false;
        // Pause ended before today (i.e. should be resumed now)
        if (end >= todayLocal) return false;
        // Needs at least one pause boundary to be meaningful
        return Boolean(start || end);
      });

      for (const med of endedPauseMeds) {
        try {
          const prevStart = (med.pause_start_date as string | null) || null;
          const prevEnd = (med.pause_end_date as string | null) || null;
          if (!prevEnd) continue;

          const startDay = prevStart ?? prevEnd;
          const endDay = prevEnd;

          const { error: pauseLogError } = await supabase.from('medication_pause_periods').insert({
            medication_id: med.id,
            pause_start_date: startDay,
            pause_end_date: endDay,
            notes: 'Auto-logged (pause ended)',
          });
          if (pauseLogError) throw pauseLogError;

          const { error: clearPauseError } = await supabase
            .from('medications')
            .update({ pause_start_date: null, pause_end_date: null })
            .eq('id', med.id);
          if (clearPauseError) throw clearPauseError;

          // Keep local list consistent for this load cycle.
          med.pause_start_date = null;
          med.pause_end_date = null;
        } catch (e) {
          console.error('Error auto-logging ended pause:', e);
          // Non-fatal: continue loading meds even if auto-log fails for one.
        }
      }

      const medIds = allMeds.map(m => m.id);

      // Load all time slots for all medications
      const { data: allSlots } = await supabase
        .from('medication_slots')
        .select(`
          medication_id,
          time_slots (name, id)
        `)
        .in('medication_id', medIds);

      const slotsByMed: Record<string, string[]> = {};
      allSlots?.forEach((slot: any) => {
        const medId = slot.medication_id;
        const slotName = slot.time_slots?.name;
        if (!slotsByMed[medId]) {
          slotsByMed[medId] = [];
        }
        if (slotName && !slotsByMed[medId].includes(slotName)) {
          slotsByMed[medId].push(slotName);
        }
      });

      const viewingDate = toLocalDateKey(selectedDate);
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

      // Create medication objects with time slots (before hiding ended / future-start)
      const mappedWithSlots: MedicationWithSlots[] = allMeds.map((med: any) => {
        const timeSlotNames = sortMedicationSlotNames(slotsByMed[med.id] || [], orderForSort);

        const dosingMode = (med.dosing_mode as MedicationWithSlots['dosing_mode']) ?? 'time_slots';
        const targetDoses =
          med.target_doses_per_day != null ? Number(med.target_doses_per_day) : null;

        return {
          ...med,
          dosing_mode: dosingMode,
          target_doses_per_day: targetDoses,
          max_doses_24h:
            med.max_doses_24h != null ? Number(med.max_doses_24h) : null,
          min_interval_minutes:
            med.min_interval_minutes != null ? Number(med.min_interval_minutes) : null,
          icon: normalizeMedicationIcon(med.icon),
          time_slot_names: timeSlotNames,
          is_multiple: dosingMode === 'time_slots' && timeSlotNames.length > 1,
        };
      });

      const allMedsWithSlots: MedicationWithSlots[] = mappedWithSlots
        .filter((med: any) => {
          if (med.start_date && med.start_date > viewingDate) return false;
          if (med.end_date && med.end_date < viewingDate) return false;
          return true;
        })
        .map((med) => ({
          ...med,
          sort_order: typeof med.sort_order === 'number' ? med.sort_order : 0,
        }))
        .sort((a, b) => {
          if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
          return a.name.localeCompare(b.name);
        });

      // Tabs: only sessions that have at least one medication (hide empty sessions).
      // If only flexible-daily meds exist, show all configured sessions so tabs stay usable.
      const activeTimeSlots = new Set<string>();
      allMedsWithSlots.forEach((med: any) => {
        med.time_slot_names.forEach((slot: string) => activeTimeSlots.add(slot));
      });
      const hasFlexibleDaily = allMedsWithSlots.some(
        (m: MedicationWithSlots) => m.dosing_mode === 'flexible_daily'
      );
      const orderNames =
        slotDefinitions.length > 0
          ? slotDefinitions.map((s) => s.name)
          : legacyOrder;
      let sortedSlots = orderNames.filter((slot) => activeTimeSlots.has(slot));
      if (sortedSlots.length === 0 && hasFlexibleDaily) {
        sortedSlots = [...orderNames];
      }
      setAvailableTimeSlots(sortedSlots);

      // Reset selected tab if hidden; otherwise pick default by time of day (configurable per session).
      if (sortedSlots.length > 0 && !sortedSlots.includes(selectedTimeSlot)) {
        setSelectedTimeSlot(
          slotDefinitions.length > 0
            ? pickDefaultSessionForHour(slotDefinitions, sortedSlots)
            : getDefaultTimeSlotFromOrder(sortedSlots)
        );
      }

      // Time-slot meds for this tab; flexible meds appear on every tab
      const medsForSelectedSlot = allMedsWithSlots.filter((med: any) => {
        if (med.dosing_mode === 'flexible_daily') return true;
        return med.time_slot_names.includes(selectedTimeSlot);
      });

      setMedications(medsForSelectedSlot);

      const flexibleIds = allMedsWithSlots
        .filter((m: MedicationWithSlots) => m.dosing_mode === 'flexible_daily')
        .map((m: MedicationWithSlots) => m.id);

      if (flexibleIds.length > 0) {
        const { data: doseRows } = await supabase
          .from('medication_dose_events')
          .select('id, medication_id, taken_at')
          .in('medication_id', flexibleIds)
          .eq('dose_date', viewingDate)
          .order('taken_at', { ascending: true });

        const byMed: Record<string, Pick<MedicationDoseEvent, 'id' | 'taken_at'>[]> = {};
        flexibleIds.forEach((id) => {
          byMed[id] = [];
        });
        doseRows?.forEach((row: { id: string; medication_id: string; taken_at: string }) => {
          if (!byMed[row.medication_id]) byMed[row.medication_id] = [];
          byMed[row.medication_id].push({ id: row.id, taken_at: row.taken_at });
        });
        setFlexibleDoseEvents(byMed);
      } else {
        setFlexibleDoseEvents({});
      }

      // Update selectedTimeSlotId for the current time slot
      const { data: timeSlot } = await supabase
        .from('time_slots')
        .select('id')
        .eq('name', selectedTimeSlot)
        .maybeSingle();

      setSelectedTimeSlotId(timeSlot?.id || '');
    } catch (error) {
      console.error('Error loading medications:', error);
      setLoadError('Could not load medications. Please try again.');
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  const handleToggleTaken = (medId: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }

    const viewKey = trackerViewKeyRef.current;
    const dateString = toLocalDateKey(selectedDate);
    const knownTimeSlotId =
      slotDefinitions.find((slot) => slot.name === selectedTimeSlot)?.id ?? '';
    const previous = slotDoseRef.current[medId];
    const newTakenValue = previous?.taken !== true;
    const generation = (doseWriteGeneration.current[medId] ?? 0) + 1;
    doseWriteGeneration.current[medId] = generation;
    doseStatusEpoch.current += 1;

    const nextDoses = { ...slotDoseRef.current };
    if (newTakenValue) {
      nextDoses[medId] = { taken: true, notTakenReason: null };
    } else {
      delete nextDoses[medId];
    }
    slotDoseRef.current = nextDoses;
    setSlotDoseByMedId(nextDoses);

    const revert = () => {
      if (doseWriteGeneration.current[medId] !== generation) return;
      if (trackerViewKeyRef.current !== viewKey) return;
      const current = slotDoseRef.current;
      const stillOptimistic = newTakenValue
        ? current[medId]?.taken === true && (current[medId]?.notTakenReason ?? null) === null
        : current[medId] === undefined;
      if (!stillOptimistic) return;
      const restored = { ...current };
      if (previous) restored[medId] = previous;
      else delete restored[medId];
      slotDoseRef.current = restored;
      setSlotDoseByMedId(restored);
    };

    const persist = async () => {
      let timeSlotId = knownTimeSlotId;
      if (!timeSlotId) {
        const { data: timeSlot, error: timeSlotError } = await supabase
          .from('time_slots')
          .select('id')
          .eq('name', selectedTimeSlot)
          .maybeSingle();
        if (timeSlotError) throw timeSlotError;
        timeSlotId = timeSlot?.id ?? '';
      }
      if (!timeSlotId) {
        revert();
        return;
      }

      if (newTakenValue) {
        const { error: upsertError } = await supabase
          .from('doses_taken')
          .upsert(
            {
              medication_id: medId,
              time_slot_id: timeSlotId,
              dose_date: dateString,
              taken: true,
              not_taken_reason: null,
              taken_at: new Date().toISOString(),
            },
            {
              onConflict: 'medication_id,time_slot_id,dose_date',
            }
          );
        if (upsertError) throw upsertError;

        const { error: clearLogsError } = await supabase
          .from('medication_logs')
          .delete()
          .eq('medication_id', medId)
          .eq('time_slot_id', timeSlotId)
          .eq('dose_date', dateString);
        if (clearLogsError) throw clearLogsError;

        const { error: logError } = await supabase.from('medication_logs').insert({
          medication_id: medId,
          time_slot_id: timeSlotId,
          dose_date: dateString,
          action: 'checked',
        });
        if (logError) throw logError;
      } else {
        const { error: delDoseError } = await supabase
          .from('doses_taken')
          .delete()
          .eq('medication_id', medId)
          .eq('time_slot_id', timeSlotId)
          .eq('dose_date', dateString);
        if (delDoseError) throw delDoseError;

        const { error: clearLogsError } = await supabase
          .from('medication_logs')
          .delete()
          .eq('medication_id', medId)
          .eq('time_slot_id', timeSlotId)
          .eq('dose_date', dateString);
        if (clearLogsError) throw clearLogsError;
      }
    };

    const prevChain = doseWriteChain.current[medId] ?? Promise.resolve();
    doseWriteChain.current[medId] = prevChain.then(persist).catch((error) => {
      console.error('Error toggling taken status:', error);
      if (doseWriteGeneration.current[medId] !== generation) return;
      revert();
      showError('Failed to update status. Please try again.');
    });
  };

  const handleMarkNotTaken = async (medId: string, reason: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    try {
      const { data: timeSlot } = await supabase
        .from('time_slots')
        .select('id')
        .eq('name', selectedTimeSlot)
        .maybeSingle();

      if (!timeSlot) return;

      const dateString = toLocalDateKey(selectedDate);

      const { error: upsertError } = await supabase
        .from('doses_taken')
        .upsert(
          {
            medication_id: medId,
            time_slot_id: timeSlot.id,
            dose_date: dateString,
            taken: false,
            not_taken_reason: reason,
            taken_at: new Date().toISOString(),
          },
          {
            onConflict: 'medication_id,time_slot_id,dose_date',
          }
        );
      if (upsertError) throw upsertError;

      const { error: clearLogsError } = await supabase
        .from('medication_logs')
        .delete()
        .eq('medication_id', medId)
        .eq('time_slot_id', timeSlot.id)
        .eq('dose_date', dateString);
      if (clearLogsError) throw clearLogsError;

      const { error: logError } = await supabase.from('medication_logs').insert({
        medication_id: medId,
        time_slot_id: timeSlot.id,
        dose_date: dateString,
        action: 'unchecked',
        reason,
      });
      if (logError) throw logError;

      setSlotDoseByMedId((prev) => ({
        ...prev,
        [medId]: { taken: false, notTakenReason: reason },
      }));
    } catch (error) {
      console.error('Error marking not taken:', error);
      showError('Failed to save. Please try again.');
      throw error;
    }
  };

  const handleLogSeizure = async (payload: { occurredAtIso: string; eventDate: string; durationSeconds: number; notes: string | null }) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    try {
      const { error } = await supabase.from('symptom_events').insert({
        event_type: 'seizure',
        occurred_at: payload.occurredAtIso,
        event_date: payload.eventDate,
        duration_seconds: payload.durationSeconds,
        notes: payload.notes,
        user_id: user.id,
      });
      if (error) throw error;
    } catch (error) {
      console.error('Error logging seizure:', error);
      showError('Failed to save seizure log. Please try again.');
      throw error;
    }
  };

  const handleAddEvent = async (payload: AddEventPayload) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    try {
      const { error } = await supabase.from('timeline_events').insert({
        event_type: payload.eventType,
        measurement_type: payload.measurementType,
        occurred_at: payload.occurredAtIso,
        event_date: payload.eventDate,
        title: payload.title,
        value_text: payload.valueText,
        notes: payload.notes,
        user_id: user.id,
      });
      if (error) throw error;
    } catch (error) {
      console.error('Error adding event:', error);
      showError('Failed to save event. Please try again.');
      throw error;
    }
  };

  const insertFlexibleDose = async (medId: string, takenAtIso: string) => {
    const dateString = toLocalDateKey(new Date(takenAtIso));
    const { data: row, error } = await supabase
      .from('medication_dose_events')
      .insert({
        medication_id: medId,
        dose_date: dateString,
        taken_at: takenAtIso,
      })
      .select('id, taken_at')
      .single();

    if (error) throw error;

    setFlexibleDoseEvents((prev) => {
      const next = { ...prev };
      const list = [...(next[medId] || [])];
      if (row) list.push({ id: row.id, taken_at: row.taken_at });
      list.sort(
        (a, b) => new Date(a.taken_at).getTime() - new Date(b.taken_at).getTime()
      );
      next[medId] = list;
      return next;
    });
  };

  const handleLogFlexibleDose = async (medId: string, takenAtIso: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }

    try {
      // Prefer live limits from DB so we don't miss a just-saved setting.
      let maxDoses24h: number | null =
        medications.find((m) => m.id === medId)?.max_doses_24h ?? null;
      let minIntervalMinutes: number | null =
        medications.find((m) => m.id === medId)?.min_interval_minutes ?? null;
      const medName =
        medications.find((m) => m.id === medId)?.name ?? 'Medication';

      const { data: limitRow, error: limitErr } = await supabase
        .from('medications')
        .select('name, max_doses_24h, min_interval_minutes')
        .eq('id', medId)
        .maybeSingle();
      if (limitErr) throw limitErr;
      if (limitRow) {
        maxDoses24h =
          limitRow.max_doses_24h != null ? Number(limitRow.max_doses_24h) : null;
        minIntervalMinutes =
          limitRow.min_interval_minutes != null
            ? Number(limitRow.min_interval_minutes)
            : null;
      }

      if (maxDoses24h != null || minIntervalMinutes != null) {
        const proposedMs = new Date(takenAtIso).getTime();
        const windowStartIso = new Date(proposedMs - 24 * 60 * 60 * 1000).toISOString();

        // Include equal timestamps: logging several doses at the same HH:mm
        // (seconds truncated to :00) must still count toward the max.
        const { data: priorRows, error: priorErr } = await supabase
          .from('medication_dose_events')
          .select('taken_at')
          .eq('medication_id', medId)
          .lte('taken_at', takenAtIso)
          .gte('taken_at', windowStartIso)
          .order('taken_at', { ascending: false });

        if (priorErr) throw priorErr;

        let priorTakenAtMs = (priorRows ?? []).map((r) => new Date(r.taken_at).getTime());

        // Merge in-memory events for this day (covers race before refetch).
        for (const ev of flexibleDoseEvents[medId] ?? []) {
          const t = new Date(ev.taken_at).getTime();
          if (t >= proposedMs - 24 * 60 * 60 * 1000 && t <= proposedMs) {
            priorTakenAtMs.push(t);
          }
        }
        priorTakenAtMs = [...new Set(priorTakenAtMs)];

        if (minIntervalMinutes != null) {
          const latestInList =
            priorTakenAtMs.length > 0 ? Math.max(...priorTakenAtMs) : null;
          if (latestInList == null) {
            const { data: lastRow, error: lastErr } = await supabase
              .from('medication_dose_events')
              .select('taken_at')
              .eq('medication_id', medId)
              .lte('taken_at', takenAtIso)
              .order('taken_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (lastErr) throw lastErr;
            if (lastRow?.taken_at) {
              priorTakenAtMs = [new Date(lastRow.taken_at).getTime()];
            }
          }
        }

        const violations: DoseLimitViolation[] = evaluateDoseLimits({
          proposedTakenAtMs: proposedMs,
          priorTakenAtMs,
          maxDoses24h,
          minIntervalMinutes,
        });

        if (violations.length > 0) {
          setDoseLimitPrompt({
            medId,
            medicationName: (limitRow?.name as string) || medName,
            takenAtIso,
            messages: describeDoseLimitViolations(violations),
          });
          return;
        }
      }

      await insertFlexibleDose(medId, takenAtIso);
    } catch (error) {
      console.error('Error logging dose:', error);
      showError('Failed to log dose. Please try again.');
      throw error;
    }
  };

  const handleDoseLimitCancel = () => {
    if (doseLimitContinuing) return;
    setDoseLimitPrompt(null);
  };

  const handleDoseLimitContinue = async () => {
    if (!doseLimitPrompt) return;
    setDoseLimitContinuing(true);
    try {
      await insertFlexibleDose(doseLimitPrompt.medId, doseLimitPrompt.takenAtIso);
      setDoseLimitPrompt(null);
    } catch (error) {
      console.error('Error logging dose:', error);
      showError('Failed to log dose. Please try again.');
    } finally {
      setDoseLimitContinuing(false);
    }
  };

  const handleRemoveLastFlexibleDose = async (medId: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    const events = flexibleDoseEvents[medId];
    if (!events?.length) return;
    const last = events[events.length - 1];
    try {
      const { error } = await supabase.from('medication_dose_events').delete().eq('id', last.id);
      if (error) throw error;

      setFlexibleDoseEvents((prev) => {
        const next = { ...prev };
        const list = [...(next[medId] || [])].slice(0, -1);
        next[medId] = list;
        return next;
      });
    } catch (error) {
      console.error('Error removing dose:', error);
      showError('Failed to remove dose. Please try again.');
    }
  };

  const handleSaveMedication = async (formData: MedicationFormData) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    try {
      const whenText = generateWhenText(formData);
      const isFlexible = formData.dosingMode === 'flexible_daily';
      const targetDoses =
        isFlexible && formData.targetDosesPerDay !== ''
          ? Number(formData.targetDosesPerDay)
          : null;
      const maxDoses24h =
        isFlexible && formData.maxDoses24h !== '' ? Number(formData.maxDoses24h) : null;
      const minIntervalMinutes =
        isFlexible && formData.minIntervalMinutes !== ''
          ? Number(formData.minIntervalMinutes)
          : null;

      const todayLocal = toLocalDateKey(new Date());
      const pauseStartRaw = formData.pauseStartDate || '';
      const pauseEndRaw = formData.pauseEndDate || '';
      const pauseStart =
        pauseStartRaw || (pauseEndRaw ? todayLocal : '');
      const pauseEnd =
        pauseEndRaw || (pauseStartRaw ? pauseStartRaw : '');

      if (pauseStart && pauseEnd && pauseStart > pauseEnd) {
        showError('Pause start date must be on or before the pause end date.');
        return;
      }

      const medPayload = {
        name: formData.name,
        when_text: whenText,
        schedule_type: formData.pattern,
        days_of_week: formData.pattern === 'days_of_week' ? formData.daysOfWeek : null,
        start_date: formData.startDate || null,
        interval_days: formData.pattern === 'every_n_days_from_start' ? formData.intervalDays : null,
        notes: formData.notes || null,
        end_date: formData.endDate || null,
        pause_start_date: pauseStart || null,
        pause_end_date: pauseEnd || null,
        dosing_mode: formData.dosingMode,
        target_doses_per_day: isFlexible ? targetDoses : null,
        max_doses_24h: maxDoses24h,
        min_interval_minutes: minIntervalMinutes,
        icon: normalizeMedicationIcon(formData.icon),
        user_id: user.id,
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
          if (!proceed) return;
        }
      }

      const logRows = formData.coursePeriodLog ?? [];
      const filledPeriods = logRows.filter((r) => r.startDate.trim());
      for (const r of filledPeriods) {
        if (r.endDate.trim() && r.startDate > r.endDate) {
          showError('Course history: end date must be on or after start date for each row.');
          return;
        }
      }

      let savedMedId: string;

      if (formData.id) {
        // If the user clears an active pause, preserve it as a historical pause window.
        // (Auto-logs the *previous* pause range; the update below clears pause_start/end.)
        if (!pauseStart && !pauseEnd) {
          const { data: freshRow, error: freshErr } = await supabase
            .from('medications')
            .select('pause_start_date, pause_end_date')
            .eq('id', formData.id)
            .single();
          if (freshErr) throw freshErr;

          const prevStart = (freshRow?.pause_start_date as string | null) || null;
          const prevEnd = (freshRow?.pause_end_date as string | null) || null;
          // Only log if there actually was a pause on the saved row.
          if (prevStart || prevEnd) {
            const startDay = prevStart ?? prevEnd ?? todayLocal;
            const endDay = prevEnd ?? prevStart ?? todayLocal;
            const wasActive = todayLocal >= startDay && todayLocal <= endDay;

            if (wasActive) {
              // If the user resumes early, cap the pause end at the manual clear date.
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

        const { error: medError } = await supabase
          .from('medications')
          .update(medPayload)
          .eq('id', formData.id);

        if (medError) throw medError;

        await supabase.from('medication_slots').delete().eq('medication_id', formData.id);

        if (!isFlexible) {
          const { data: timeSlots } = await supabase
            .from('time_slots')
            .select('id, name')
            .in('name', formData.timeSlots);

          if (timeSlots?.length) {
            const slots = timeSlots.map((slot) => ({
              medication_id: formData.id,
              time_slot_id: slot.id,
            }));
            await supabase.from('medication_slots').insert(slots);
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
          const { data: timeSlots } = await supabase
            .from('time_slots')
            .select('id, name')
            .in('name', formData.timeSlots);

          if (timeSlots?.length) {
            const slots = timeSlots.map((slot) => ({
              medication_id: newMed.id,
              time_slot_id: slot.id,
            }));
            await supabase.from('medication_slots').insert(slots);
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
        const { error: insPeriodsError } = await supabase
          .from('medication_course_periods')
          .insert(
            filledPeriods.map((r) => ({
              medication_id: savedMedId,
              start_date: r.startDate,
              end_date: r.endDate.trim() ? r.endDate : null,
              notes: r.notes.trim() ? r.notes : null,
            }))
          );
        if (insPeriodsError) throw insPeriodsError;
      }

      setIsModalOpen(false);
      setEditingMedication(null);
      void refreshSlotDefinitions();
      loadMedications();
    } catch (error) {
      console.error('Error saving medication:', error);
      showError('Failed to save medication. Please try again.');
    }
  };

  const generateWhenText = (formData: MedicationFormData): string => {
    if (formData.dosingMode === 'flexible_daily') {
      return 'Flexible';
    }
    if (formData.pattern === 'daily') {
      return 'Daily';
    } else if (formData.pattern === 'days_of_week') {
      const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const selectedDays = formData.daysOfWeek
        .sort()
        .map((day) => dayNames[day - 1]);
      return selectedDays.join(', ');
    } else {
      return `Every ${formData.intervalDays} day${formData.intervalDays > 1 ? 's' : ''}`;
    }
  };

  const handleEditMedication = (med: MedicationWithSlots) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    setEditingMedication({
      id: med.id,
      name: med.name,
      icon: normalizeMedicationIcon(med.icon),
      dosingMode: med.dosing_mode ?? 'time_slots',
      timeSlots: med.time_slot_names,
      targetDosesPerDay:
        med.target_doses_per_day != null ? med.target_doses_per_day : '',
      maxDoses24h: med.max_doses_24h != null ? med.max_doses_24h : '',
      minIntervalMinutes:
        med.min_interval_minutes != null ? med.min_interval_minutes : '',
      pattern: med.schedule_type,
      daysOfWeek: med.days_of_week || [],
      startDate: med.start_date || '',
      intervalDays: med.interval_days || 1,
      notes: med.notes || '',
      endDate: med.end_date || '',
      pauseStartDate: (med.pause_start_date as string | null) || '',
      pauseEndDate: (med.pause_end_date as string | null) || '',
    });
    setIsModalOpen(true);
  };

  const handleAddMedication = () => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    setEditingMedication(null);
    setIsModalOpen(true);
  };

  const handleDeleteMedication = async (medicationId: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    try {
      await supabase
        .from('medication_slots')
        .delete()
        .eq('medication_id', medicationId);

      const { error } = await supabase
        .from('medications')
        .delete()
        .eq('id', medicationId);

      if (error) throw error;

      setIsModalOpen(false);
      setEditingMedication(null);
      void refreshSlotDefinitions();
      loadMedications();
    } catch (error) {
      console.error('Error deleting medication:', error);
      showError('Failed to delete medication. Please try again.');
    }
  };

  const handleShowHistory = (medId: string, medName: string, dosingMode: DosingMode = 'time_slots') => {
    setHistoryMedicationId(medId);
    setHistoryMedicationName(medName);
    setHistoryDosingMode(dosingMode);
    setHistoryModalOpen(true);
  };

  const handleReorderMedications = async (visibleOrderedIds: string[]) => {
    if (!user || visibleOrderedIds.length === 0) return;

    const { data: allRows, error: loadError } = await supabase
      .from('medications')
      .select('id, sort_order')
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (loadError) throw loadError;

    const allIds = (allRows ?? []).map((r) => r.id as string);
    const visibleSet = new Set(visibleOrderedIds);
    const queue = [...visibleOrderedIds];
    const nextIds = allIds.map((id) => (visibleSet.has(id) ? queue.shift()! : id));

    // Any ids only in the visible list (shouldn't happen) append at end
    while (queue.length) nextIds.push(queue.shift()!);

    const updates = nextIds.map((id, index) =>
      supabase.from('medications').update({ sort_order: index + 1 }).eq('id', id)
    );
    const results = await Promise.all(updates);
    const failed = results.find((r) => r.error);
    if (failed?.error) throw failed.error;

    await loadMedications({ silent: true });
  };

  useEffect(() => {
    rememberTrackerDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (!user) return;
    document.documentElement.classList.add('tracker-shell-active');
    return () => document.documentElement.classList.remove('tracker-shell-active');
  }, [user]);

  useEffect(() => {
    if (isModalOpen && !editingMedication) {
      setBottomNavAction('add');
      return;
    }
    if (addLogPickerOpen || logSeizureOpen || addEventOpen) {
      setBottomNavAction('observe');
      return;
    }
    setBottomNavAction(null);
  }, [
    isModalOpen,
    editingMedication,
    addLogPickerOpen,
    logSeizureOpen,
    addEventOpen,
    setBottomNavAction,
  ]);

  useEffect(() => {
    return () => setBottomNavAction(null);
  }, [setBottomNavAction]);

  /** Open add/observe/edit flows when arriving from the bottom bar or Settings. */
  useEffect(() => {
    const state = location.state as {
      editMedicationId?: string;
      openAddMedication?: boolean;
      openObserve?: boolean;
    } | null;
    if (!user || authLoading || !state) return;

    if (state.openAddMedication) {
      navigate('.', { replace: true, state: {} });
      handleAddMedication();
      return;
    }

    if (state.openObserve) {
      navigate('.', { replace: true, state: {} });
      setAddLogPickerOpen(true);
      return;
    }

    const editId = state.editMedicationId;
    if (!editId) return;

    let cancelled = false;
    (async () => {
      const med = await fetchMedicationWithSlotsById(editId, slotDefinitions);
      if (cancelled) return;
      navigate('.', { replace: true, state: {} });
      if (med) {
        handleEditMedication(med);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot from navigation state
  }, [location.state, user, authLoading, slotDefinitions]);

  if (authLoading || (user && loading)) {
    return (
      <div className={`${pageBg.className} app-page flex items-center justify-center`} style={pageBg.style}>
        <div className="text-slate-500 text-sm font-medium animate-pulse">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          onSignIn={() => {
            setAuthModalMode('signin');
            setAuthModalOpen(true);
          }}
          onCreateAccount={() => {
            setAuthModalMode('signup');
            setAuthModalOpen(true);
          }}
        />
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          initialMode={authModalMode}
        />
      </>
    );
  }

  return (
    <div className="app-page app-tracker-shell" style={pageBg.style}>
      <div className="app-tracker-column mx-auto flex h-full max-w-4xl flex-col px-2 sm:px-4">
        <header className="shrink-0 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-4 sm:pt-6">
          <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div
                className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm"
                aria-hidden
              >
                <Pill className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h1 className="app-page-title text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
                  {toLocalDateKey(selectedDate) === toLocalDateKey(new Date())
                    ? "Today's medications"
                    : 'Medications'}
                </h1>
              </div>
            </div>
            <div className="hidden shrink-0 flex-wrap items-center justify-end gap-2 lg:flex lg:flex-nowrap">
              <Link
                to="/settings"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2 text-sm sm:text-base font-semibold text-slate-800 hover:bg-slate-50 active:translate-y-px touch-manipulation whitespace-nowrap"
                title="Settings"
              >
                <Settings className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden />
                Settings
              </Link>
              <Link
                to={`/history?date=${toDateInputValue(selectedDate)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2 text-sm sm:text-base font-semibold text-slate-800 hover:bg-slate-50 active:translate-y-px touch-manipulation whitespace-nowrap"
                title="View history across all medications"
              >
                <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden />
                History
              </Link>
              <Button onClick={handleAddMedication} className="whitespace-nowrap">
                <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
                Add medication
              </Button>
              <Button
                variant="dark"
                onClick={() => setAddLogPickerOpen(true)}
                title="Add an observation"
                className="whitespace-nowrap"
              >
                <NotebookPen className="w-4 h-4 sm:w-5 sm:h-5" />
                Observations
              </Button>
            </div>
          </div>
          <DateNav selectedDate={selectedDate} onDateChange={setSelectedDate} />
        </header>

        {loadError && (
          <div
            className="mb-3 shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-900 flex flex-wrap items-center justify-between gap-2"
            role="alert"
          >
            <span>{loadError}</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadMedications()}
            >
              Retry
            </Button>
          </div>
        )}

        <section className="mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl surface-glass sm:mb-6">
          <div className="shrink-0">
            <TimeSlotPicker
              selectedTimeSlot={selectedTimeSlot}
              onTimeSlotChange={setSelectedTimeSlot}
              availableTimeSlots={availableTimeSlots}
              reorderMode={reorderMode}
              onToggleReorder={() => setReorderMode((v) => !v)}
            />
          </div>
          <div className="app-tracker-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <Notices
              medications={medications}
              selectedDate={selectedDate}
              selectedTimeSlot={selectedTimeSlot}
              firstSessionName={availableTimeSlots[0] ?? ''}
            />
            <MedTable
              medications={medications}
              selectedDate={selectedDate}
              slotDoseByMedId={slotDoseByMedId}
              flexibleDoseEvents={flexibleDoseEvents}
              onToggleTaken={handleToggleTaken}
              onOpenMarkNotTaken={setMarkNotTakenMedId}
              onLogFlexibleDose={handleLogFlexibleDose}
              onRemoveLastFlexibleDose={handleRemoveLastFlexibleDose}
              onEditMedication={handleEditMedication}
              onShowHistory={handleShowHistory}
              onReorderMedications={handleReorderMedications}
              reorderMode={reorderMode}
              onReorderModeChange={setReorderMode}
              onAddMedication={handleAddMedication}
              sessionLabel={availableTimeSlots.length > 0 ? selectedTimeSlot : ''}
            />
          </div>
        </section>
      </div>

      <AddMedicationModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingMedication(null);
        }}
        onSave={handleSaveMedication}
        onDelete={handleDeleteMedication}
        editingMedication={editingMedication}
        sessionOptions={slotDefinitions.map((s) => s.name)}
      />

      <MedicationHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        medicationId={historyMedicationId}
        medicationName={historyMedicationName}
        dosingMode={historyDosingMode}
        timeSlotId={selectedTimeSlotId}
        timeSlotName={selectedTimeSlot}
        doseDate={toLocalDateKey(selectedDate)}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
      />

      <AddLogPickerModal
        isOpen={addLogPickerOpen}
        onClose={() => setAddLogPickerOpen(false)}
        onPickSeizure={() => {
          setAddLogPickerOpen(false);
          setLogSeizureOpen(true);
        }}
        onPickNote={() => {
          setAddLogPickerOpen(false);
          setAddEventOpen(true);
        }}
      />

      <MarkNotTakenModal
        isOpen={markNotTakenMedId !== null}
        medicationName={
          markNotTakenMedId
            ? medications.find((m) => m.id === markNotTakenMedId)?.name ?? 'Medication'
            : ''
        }
        onClose={() => setMarkNotTakenMedId(null)}
        onConfirm={async (reason) => {
          if (!markNotTakenMedId) return;
          await handleMarkNotTaken(markNotTakenMedId, reason);
        }}
      />

      <DoseLimitWarningModal
        isOpen={doseLimitPrompt !== null}
        medicationName={doseLimitPrompt?.medicationName ?? ''}
        messages={doseLimitPrompt?.messages ?? []}
        onCancel={handleDoseLimitCancel}
        onContinue={() => void handleDoseLimitContinue()}
        continuing={doseLimitContinuing}
      />

      <LogSeizureModal
        isOpen={logSeizureOpen}
        selectedDate={selectedDate}
        onClose={() => setLogSeizureOpen(false)}
        onConfirm={handleLogSeizure}
      />

      <AddEventModal
        isOpen={addEventOpen}
        selectedDate={selectedDate}
        onClose={() => setAddEventOpen(false)}
        onConfirm={handleAddEvent}
      />
    </div>
  );
}
