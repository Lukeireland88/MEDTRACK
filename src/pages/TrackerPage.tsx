import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { usePageBackgroundProps } from '../contexts/PreferencesContext';
import { useToast } from '../contexts/ToastContext';
import { useConfirm } from '../contexts/ConfirmContext';
import Button from '../components/ui/Button';
import DateNav from '../components/DateNav';
import TimeSlotPicker from '../components/TimeSlotPicker';
import MedTable from '../components/MedTable';
import ScheduledDoseProgressSummary from '../components/ScheduledDoseProgressSummary';
import TrackerScrollArea from '../components/TrackerScrollArea';
import {
  scheduledDoseKey,
  outstandingRecordingsBySession,
  summarizeScheduledDoseProgress,
} from '../utils/scheduledDoseProgress';
import AddMedicationModal, { MedicationFormData } from '../components/AddMedicationModal';
import MedicationHistoryModal from '../components/MedicationHistoryModal';
import AuthModal from '../components/AuthModal';
import MarkNotTakenModal from '../components/MarkNotTakenModal';
import LogSeizureModal from '../components/LogSeizureModal';
import AddEventModal, { AddEventPayload } from '../components/AddEventModal';
import AddLogPickerModal from '../components/AddLogPickerModal';
import {
  observationPresetForAction,
  type ObservationFormPreset,
} from '../utils/observationActions';
import DoseLimitWarningModal from '../components/DoseLimitWarningModal';
import LandingPage from './LandingPage';
import HealthConsentScreen from '../components/HealthConsentScreen';
import { useHealthConsent } from '../hooks/useHealthConsent';
import {
  describeDoseLimitViolations,
  evaluateDoseLimits,
  type DoseLimitViolation,
} from '../utils/doseLimitUtils';
import { medicationEditPath, rememberTrackerDate } from '../utils/appNav';
import { isDue, isPaused } from '../utils/scheduleUtils';
import { isMobileAppLayout } from '../hooks/useMobileAppLayout';
import { deleteMedicationRecord, medicationToFormData, saveMedicationRecord } from '../utils/medicationRecords';
import { saveSeizureRecord, saveTimelineEventRecord } from '../utils/observationRecords';
import { collectMedicationSlotMaps } from '../utils/medicationSlots';

export default function TrackerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const consent = useHealthConsent();
  const pageBg = usePageBackgroundProps();
  const { showError } = useToast();
  const { confirm } = useConfirm();
  const [selectedDate, setSelectedDate] = useState<Date>(toLocalDateOnly(new Date()));
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(getDefaultTimeSlot());
  const [slotDefinitions, setSlotDefinitions] = useState<TimeSlot[]>([]);
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<string>('');
  const [medications, setMedications] = useState<MedicationWithSlots[]>([]);
  const [dayMedications, setDayMedications] = useState<MedicationWithSlots[]>([]);
  const [daySlotDoses, setDaySlotDoses] = useState<Record<string, SlotDoseState>>({});
  const daySlotDoseRef = useRef(daySlotDoses);
  daySlotDoseRef.current = daySlotDoses;
  const selectedSlotId =
    slotDefinitions.find((slot) => slot.name === selectedTimeSlot)?.id ?? selectedTimeSlotId;
  const slotDoseByMedId = useMemo(() => {
    const map: Record<string, SlotDoseState> = {};
    if (!selectedSlotId) return map;
    for (const [key, state] of Object.entries(daySlotDoses)) {
      const sep = key.lastIndexOf('|');
      if (sep < 0) continue;
      if (key.slice(sep + 1) !== selectedSlotId) continue;
      map[key.slice(0, sep)] = state;
    }
    return map;
  }, [daySlotDoses, selectedSlotId]);
  const slotDoseRef = useRef(slotDoseByMedId);
  slotDoseRef.current = slotDoseByMedId;
  const slotIdByName = useMemo(() => {
    const map: Record<string, string> = {};
    slotDefinitions.forEach((slot) => {
      map[slot.name] = slot.id;
    });
    return map;
  }, [slotDefinitions]);
  const scheduledProgress = useMemo(
    () =>
      summarizeScheduledDoseProgress({
        medications: dayMedications,
        selectedDate,
        slotIdByName,
        daySlotDoses,
      }),
    [dayMedications, selectedDate, slotIdByName, daySlotDoses]
  );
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
  const hasLoadedTrackerRef = useRef(false);
  const selectedTimeSlotRef = useRef(selectedTimeSlot);
  selectedTimeSlotRef.current = selectedTimeSlot;
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const [doseStatusReady, setDoseStatusReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [editingMedication, setEditingMedication] = useState<MedicationFormData | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyMedicationId, setHistoryMedicationId] = useState<string>('');
  const [historyMedicationName, setHistoryMedicationName] = useState<string>('');
  const [historyDosingMode, setHistoryDosingMode] = useState<DosingMode>('time_slots');
  const [historyPaused, setHistoryPaused] = useState(false);
  const [historyDue, setHistoryDue] = useState(true);
  const [reorderMode, setReorderMode] = useState(false);
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const outstandingBySession = useMemo(
    () =>
      outstandingRecordingsBySession({
        medications: dayMedications,
        selectedDate,
        sessionNames: availableTimeSlots,
        slotIdByName,
        daySlotDoses,
      }),
    [dayMedications, selectedDate, availableTimeSlots, slotIdByName, daySlotDoses]
  );
  const [addLogPickerOpen, setAddLogPickerOpen] = useState(false);
  const [logSeizureOpen, setLogSeizureOpen] = useState(false);
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [addEventPreset, setAddEventPreset] = useState<ObservationFormPreset | null>(null);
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
      hasLoadedTrackerRef.current = false;
      setMedications([]);
      setDayMedications([]);
      setDaySlotDoses({});
      setFlexibleDoseEvents({});
      setAvailableTimeSlots([]);
      setDoseStatusReady(false);
      setLoading(false);
      return;
    }
    if (!consent.ready || !consent.hasConsent) {
      setMedications([]);
      setDayMedications([]);
      setDaySlotDoses({});
      setFlexibleDoseEvents({});
      setAvailableTimeSlots([]);
      setDoseStatusReady(false);
      setLoading(false);
      return;
    }
    const silent = hasLoadedTrackerRef.current;
    setDoseStatusReady(false);
    if (silent) {
      daySlotDoseRef.current = {};
      setDaySlotDoses({});
    }
    loadMedications({ silent });
    loadTakenStatus();
  }, [user, consent.ready, consent.hasConsent, selectedDate, slotDefinitions]);

  useEffect(() => {
    setMedications(
      dayMedications.filter((med) => {
        if (med.dosing_mode === 'flexible_daily') return true;
        return med.time_slot_names.includes(selectedTimeSlot);
      })
    );
    const slotId = slotDefinitions.find((slot) => slot.name === selectedTimeSlot)?.id;
    if (slotId) setSelectedTimeSlotId(slotId);
  }, [dayMedications, selectedTimeSlot, slotDefinitions]);

  const loadTakenStatus = async () => {
    const epochAtStart = doseStatusEpoch.current;
    const dateString = toLocalDateKey(selectedDate);
    const viewStillCurrent = () => toLocalDateKey(selectedDateRef.current) === dateString;
    const stillCurrent = () =>
      epochAtStart === doseStatusEpoch.current && viewStillCurrent();

    try {

      const { data: dosesTaken } = await supabase
        .from('doses_taken')
        .select('medication_id, time_slot_id, taken, not_taken_reason')
        .eq('dose_date', dateString);

      if (!viewStillCurrent()) return;
      if (!stillCurrent()) {
        setDoseStatusReady(true);
        return;
      }

      const statusMap: Record<string, SlotDoseState> = {};
      dosesTaken?.forEach(
        (dose: {
          medication_id: string;
          time_slot_id: string;
          taken: boolean;
          not_taken_reason: string | null;
        }) => {
          statusMap[scheduledDoseKey(dose.medication_id, dose.time_slot_id)] = {
            taken: dose.taken,
            notTakenReason: dose.not_taken_reason ?? null,
          };
        }
      );

      daySlotDoseRef.current = statusMap;
      setDaySlotDoses(statusMap);
      setDoseStatusReady(true);
    } catch (error) {
      console.error('Error loading taken status:', error);
      if (!viewStillCurrent()) return;
      setDoseStatusReady(true);
      if (!stillCurrent()) return;
      showError('Could not load dose status. Pull to refresh or try again.');
    }
  };

  const loadMedications = async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? hasLoadedTrackerRef.current;
    if (!silent) setLoading(true);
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
        setDayMedications([]);
        setFlexibleDoseEvents({});
        setLoadError('Could not load medications. Please try again.');
        if (!silent) setLoading(false);
        return;
      }

      if (!allMeds || allMeds.length === 0) {
        setMedications([]);
        setDayMedications([]);
        setAvailableTimeSlots([]);
        setFlexibleDoseEvents({});
        hasLoadedTrackerRef.current = true;
        if (!silent) setLoading(false);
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
      const { data: allSlots, error: slotsError } = await supabase
        .from('medication_slots')
        .select(`
          medication_id,
          prescribed_time,
          time_slots (name, id)
        `)
        .in('medication_id', medIds);
      if (slotsError) throw slotsError;

      const slotMaps = collectMedicationSlotMaps(allSlots ?? []);
      const slotsByMed = slotMaps.namesByMed;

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
          slot_times: slotMaps.timesByMed[med.id] ?? {},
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
      const slotForFilter = selectedTimeSlotRef.current;
      const medsForSelectedSlot = allMedsWithSlots.filter((med: any) => {
        if (med.dosing_mode === 'flexible_daily') return true;
        return med.time_slot_names.includes(slotForFilter);
      });

      setDayMedications(allMedsWithSlots);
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
        .eq('name', selectedTimeSlotRef.current)
        .maybeSingle();

      setSelectedTimeSlotId(timeSlot?.id || '');
      hasLoadedTrackerRef.current = true;
    } catch (error) {
      console.error('Error loading medications:', error);
      setLoadError('Could not load medications. Please try again.');
    } finally {
      if (!silent) setLoading(false);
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
    const doseKey = knownTimeSlotId ? scheduledDoseKey(medId, knownTimeSlotId) : '';
    const previous = doseKey ? daySlotDoseRef.current[doseKey] : slotDoseRef.current[medId];
    const newTakenValue = previous?.taken !== true;
    const generation = (doseWriteGeneration.current[medId] ?? 0) + 1;
    doseWriteGeneration.current[medId] = generation;
    doseStatusEpoch.current += 1;

    if (doseKey) {
      const nextDayDoses = { ...daySlotDoseRef.current };
      if (newTakenValue) {
        nextDayDoses[doseKey] = { taken: true, notTakenReason: null };
      } else {
        delete nextDayDoses[doseKey];
      }
      daySlotDoseRef.current = nextDayDoses;
      setDaySlotDoses(nextDayDoses);
    }

    const revert = () => {
      if (doseWriteGeneration.current[medId] !== generation) return;
      if (trackerViewKeyRef.current !== viewKey) return;
      if (!doseKey) return;
      const current = daySlotDoseRef.current;
      const currentState = current[doseKey];
      const stillOptimistic = newTakenValue
        ? currentState?.taken === true && (currentState?.notTakenReason ?? null) === null
        : currentState === undefined;
      if (!stillOptimistic) return;
      const restored = { ...current };
      if (previous) restored[doseKey] = previous;
      else delete restored[doseKey];
      daySlotDoseRef.current = restored;
      setDaySlotDoses(restored);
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

      const doseKey = scheduledDoseKey(medId, timeSlot.id);
      const nextDayDoses = {
        ...daySlotDoseRef.current,
        [doseKey]: { taken: false, notTakenReason: reason },
      };
      daySlotDoseRef.current = nextDayDoses;
      setDaySlotDoses(nextDayDoses);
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
    await saveSeizureRecord({ userId: user.id, payload, showError });
  };

  const handleAddEvent = async (payload: AddEventPayload) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    await saveTimelineEventRecord({ userId: user.id, payload, showError });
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
    const saved = await saveMedicationRecord({
      userId: user.id,
      formData,
      confirm,
      showError,
    });
    if (!saved) return;
    setIsModalOpen(false);
    setEditingMedication(null);
    void refreshSlotDefinitions();
    loadMedications();
  };

  const handleEditMedication = (med: MedicationWithSlots) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    if (isMobileAppLayout()) {
      navigate(medicationEditPath(med.id));
      return;
    }
    setEditingMedication(medicationToFormData(med));
    setIsModalOpen(true);
  };

  const handleAddMedication = () => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    if (isMobileAppLayout()) {
      navigate('/add');
      return;
    }
    setEditingMedication(null);
    setIsModalOpen(true);
  };

  const handleObserve = () => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    if (isMobileAppLayout()) {
      navigate('/observe');
      return;
    }
    setAddLogPickerOpen(true);
  };

  const handleDeleteMedication = async (medicationId: string) => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    const deleted = await deleteMedicationRecord({ medicationId, showError });
    if (!deleted) return;
    setIsModalOpen(false);
    setEditingMedication(null);
    void refreshSlotDefinitions();
    loadMedications();
  };

  const handleShowHistory = (medId: string, medName: string, dosingMode: DosingMode = 'time_slots') => {
    const med = medications.find((item) => item.id === medId) ?? dayMedications.find((item) => item.id === medId);
    setHistoryMedicationId(medId);
    setHistoryMedicationName(medName);
    setHistoryDosingMode(dosingMode);
    setHistoryPaused(med ? isPaused(med, selectedDate) : false);
    setHistoryDue(med ? isDue(med, selectedDate) : true);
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

  /** Open add/observe/edit flows when arriving from Settings or older links. */
  useEffect(() => {
    const state = location.state as {
      editMedicationId?: string;
      openAddMedication?: boolean;
      openObserve?: boolean;
    } | null;
    if (!user || authLoading || !consent.ready || !consent.hasConsent || !state) return;

    if (state.openAddMedication) {
      navigate('.', { replace: true, state: {} });
      handleAddMedication();
      return;
    }

    if (state.openObserve) {
      navigate('.', { replace: true, state: {} });
      handleObserve();
      return;
    }

    const editId = state.editMedicationId;
    if (!editId) return;

    if (isMobileAppLayout()) {
      navigate(medicationEditPath(editId), { replace: true });
      return;
    }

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
  }, [location.state, user, authLoading, consent.ready, consent.hasConsent, slotDefinitions]);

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

  if (!consent.ready) {
    return (
      <div className={`${pageBg.className} app-page flex items-center justify-center`} style={pageBg.style}>
        <div className="text-slate-500 text-sm font-medium animate-pulse">Loading…</div>
      </div>
    );
  }

  if (!consent.hasConsent) {
    return (
      <HealthConsentScreen
        onConsented={() => void consent.refresh()}
        loadError={consent.error}
      />
    );
  }

  return (
    <div className="app-page app-tracker-shell" style={pageBg.style}>
      <div className="app-tracker-column mx-auto flex h-full flex-col px-1 min-[320px]:px-2 sm:px-4">
        <header className="shrink-0 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pb-4 sm:pt-6 lg:pb-2 lg:pt-3">
          <div className="mb-2 flex flex-col gap-3 sm:mb-3 lg:mb-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-2 min-[360px]:gap-3 lg:shrink-0">
              <div
                className="flex h-11 w-11 sm:h-12 sm:w-12 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm"
                aria-hidden
              >
                <Pill className="h-6 w-6 sm:h-7 sm:w-7 lg:h-5 lg:w-5" strokeWidth={2} />
              </div>
              <h1 className="app-page-title min-w-0 whitespace-nowrap text-[clamp(0.98rem,4.6vw,1.35rem)] font-bold leading-tight tracking-tight lg:text-xl">
                My Meds Record
              </h1>
            </div>
            <div className="hidden shrink-0 flex-wrap items-center justify-end gap-2 lg:flex">
              <Link
                to="/settings"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2 text-sm sm:text-base lg:px-3 lg:py-1.5 lg:text-sm font-semibold text-slate-800 hover:bg-slate-50 active:translate-y-px touch-manipulation whitespace-nowrap"
                title="Settings"
              >
                <Settings className="w-4 h-4 sm:w-5 sm:h-5 lg:h-4 lg:w-4 shrink-0" aria-hidden />
                Settings
              </Link>
              <Link
                to={`/history?date=${toDateInputValue(selectedDate)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2 text-sm sm:text-base lg:px-3 lg:py-1.5 lg:text-sm font-semibold text-slate-800 hover:bg-slate-50 active:translate-y-px touch-manipulation whitespace-nowrap"
                title="View history across all medications"
              >
                <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 lg:h-4 lg:w-4 shrink-0" aria-hidden />
                History
              </Link>
              <Button onClick={handleAddMedication} className="whitespace-nowrap lg:px-3 lg:py-1.5 lg:text-sm">
                <Plus className="w-4 h-4 sm:w-5 sm:h-5 lg:h-4 lg:w-4" />
                Add medication
              </Button>
              <Button
                variant="dark"
                onClick={handleObserve}
                title="Add an observation"
                className="whitespace-nowrap lg:px-3 lg:py-1.5 lg:text-sm"
              >
                <NotebookPen className="w-4 h-4 sm:w-5 sm:h-5 lg:h-4 lg:w-4" />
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

        <section className="order-2 mb-1 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl surface-glass lg:order-3 lg:mb-2">
          <div className="shrink-0">
            <TimeSlotPicker
              selectedTimeSlot={selectedTimeSlot}
              onTimeSlotChange={setSelectedTimeSlot}
              availableTimeSlots={availableTimeSlots}
              outstandingBySession={outstandingBySession}
              reorderMode={reorderMode}
              onToggleReorder={() => setReorderMode((v) => !v)}
            />
          </div>
          <TrackerScrollArea key={selectedTimeSlot}>
            <MedTable
              medications={medications}
              selectedDate={selectedDate}
              slotDoseByMedId={slotDoseByMedId}
              doseStatusReady={doseStatusReady}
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
          </TrackerScrollArea>
        </section>

        <div className="order-3 lg:order-2">
          <ScheduledDoseProgressSummary
            progress={scheduledProgress}
            dateLabel={selectedDate.toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          />
        </div>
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
        paused={historyPaused}
        due={historyDue}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
      />

      <AddLogPickerModal
        isOpen={addLogPickerOpen}
        onClose={() => setAddLogPickerOpen(false)}
        onPick={(id) => {
          setAddLogPickerOpen(false);
          if (id === 'seizure') {
            setLogSeizureOpen(true);
            return;
          }
          setAddEventPreset(observationPresetForAction(id));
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
        initialReason={
          markNotTakenMedId ? slotDoseByMedId[markNotTakenMedId]?.notTakenReason ?? null : null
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
        initialPreset={addEventPreset}
        onClose={() => {
          setAddEventOpen(false);
          setAddEventPreset(null);
        }}
        onConfirm={handleAddEvent}
      />
    </div>
  );
}
