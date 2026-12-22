import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, ClipboardList, Download, LogIn, Pencil, Printer } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { usePageBackgroundProps } from '../contexts/PreferencesContext';
import { useToast } from '../contexts/ToastContext';
import { last7DaysRange, toDateInputValue, toLocalDateKey, toLocalDateOnly } from '../utils/dateUtils';
import { inferUnrecordedDoseRows } from '../utils/inferUnrecordedDoses';
import {
  formatHistoryEventDate,
  formatRecordingTime,
  formatScheduledDate,
  historyCardSupportingText,
  historyDateCaption,
  recordingTimeLabel,
} from '../utils/historyDisplay';
import { unloggedSessionHistoryVariant } from '../utils/sessionReporting';
import { formatPrescribedTimeLabel, normalizePrescribedTime } from '../utils/prescribedTime';
import {
  buildFlexibleTargetProgressRows,
  type FlexibleTargetProgressRow,
  type FlexibleTargetStatus,
} from '../utils/flexibleTargetProgress';
import EditTimelineEventModal, { EditTimelineEventInitial } from '../components/EditTimelineEventModal';
import AuthModal from '../components/AuthModal';
import HealthConsentScreen from '../components/HealthConsentScreen';
import { useHealthConsent } from '../hooks/useHealthConsent';
import {
  buildHistoryPdfReportHtml,
  openPrintableHistoryReport,
  type HistoryPdfEventRow,
} from '../utils/historyPdfReport';

type HistoryEventVariant =
  | 'slot_taken'
  | 'slot_not_taken'
  | 'slot_pending'
  | 'slot_unrecorded'
  | 'flexible_dose'
  | 'seizure'
  | 'timeline_event';

type EventFilter = 'all' | HistoryEventVariant;

type UnifiedRow = {
  id: string;
  doseDate: string;
  medicationId: string;
  medicationName: string;
  kind: 'slot' | 'flexible' | 'symptom' | 'timeline';
  detail: string;
  variant: HistoryEventVariant;
  sessionName: string | null;
  prescribedTimeLabel?: string | null;
  notTakenReason: string | null;
  recordedAt: string | null;
  notes: string | null;
  timeline?: {
    id: string;
    occurredAt: string;
    title: string;
    notes: string | null;
    valueText: string | null;
    eventType: string | null;
    measurementType: string | null;
  };
};

type MedicationLogRow = {
  id: string;
  logged_at: string;
  dose_date: string;
  action: 'checked' | 'unchecked';
  reason: string | null;
  medication_id: string;
  medications: { name: string } | null;
  time_slots: { name: string } | null;
};

type DoseEventRow = {
  id: string;
  taken_at: string;
  dose_date: string;
  medication_id: string;
  medications: { name: string } | null;
};

type SymptomEventRow = {
  id: string;
  occurred_at: string;
  event_date: string;
  duration_seconds: number | null;
  notes: string | null;
  event_type: string;
};

type TimelineEventRow = {
  id: string;
  occurred_at: string;
  event_date: string;
  event_type: string | null;
  measurement_type: string | null;
  title: string | null;
  value_text: string | null;
  notes: string | null;
};

function measurementTypeLabel(t: string | null): string | null {
  if (!t) return null;
  switch (t) {
    case 'spo2':
      return 'SpO₂';
    case 'pulse':
      return 'Pulse';
    case 'bp':
      return 'Blood pressure';
    case 'temp':
      return 'Temperature';
    case 'pain_score':
      return 'Pain score';
    case 'alertness':
      return 'Alertness';
    default:
      return t;
  }
}

function rowVariantBgClass(v: HistoryEventVariant): string {
  switch (v) {
    case 'slot_taken':
      return 'bg-emerald-50/90';
    case 'slot_not_taken':
      return 'bg-rose-50/90';
    case 'slot_pending':
      return 'bg-sky-50/90';
    case 'slot_unrecorded':
      return 'bg-slate-100/90';
    case 'flexible_dose':
      return 'bg-brand-50/90';
    case 'seizure':
      return 'bg-purple-50/90';
    case 'timeline_event':
      return 'bg-amber-50/90';
  }
}

/** Desktop table rows — inset accent (no layout shift from border-l). */
function rowVariantTableClass(v: HistoryEventVariant): string {
  switch (v) {
    case 'slot_taken':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.emerald.500)]`;
    case 'slot_not_taken':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.rose.500)]`;
    case 'slot_pending':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.sky.500)]`;
    case 'slot_unrecorded':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.slate.400)]`;
    case 'flexible_dose':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_rgb(59,130,246)]`;
    case 'seizure':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.purple.500)]`;
    case 'timeline_event':
      return `${rowVariantBgClass(v)} shadow-[inset_4px_0_0_0_theme(colors.amber.500)]`;
  }
}

/** Mobile: solid strip (avoids border-l bugs with divide-y / overflow). */
function variantAccentBarClass(v: HistoryEventVariant): string {
  switch (v) {
    case 'slot_taken':
      return 'bg-emerald-500';
    case 'slot_not_taken':
      return 'bg-rose-500';
    case 'slot_pending':
      return 'bg-sky-500';
    case 'slot_unrecorded':
      return 'bg-slate-400';
    case 'flexible_dose':
      return 'bg-brand-500';
    case 'seizure':
      return 'bg-purple-500';
    case 'timeline_event':
      return 'bg-amber-500';
  }
}

function targetProgressBadge(status: FlexibleTargetStatus): { label: string; className: string } {
  switch (status) {
    case 'below':
      return { label: 'Below target', className: 'bg-slate-200 text-slate-800 ring-1 ring-slate-300/80' };
    case 'met':
      return { label: 'Target met', className: 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200/80' };
    case 'above':
      return { label: 'Above target', className: 'bg-brand-100 text-brand-900 ring-1 ring-brand-200/80' };
  }
}

function variantBadge(v: HistoryEventVariant): { label: string; className: string } {
  switch (v) {
    case 'slot_taken':
      return { label: 'Taken', className: 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200/80' };
    case 'slot_not_taken':
      return { label: 'Not taken', className: 'bg-rose-100 text-rose-900 ring-1 ring-rose-200/80' };
    case 'slot_pending':
      return { label: 'Pending', className: 'bg-sky-100 text-sky-900 ring-1 ring-sky-200/80' };
    case 'slot_unrecorded':
      return { label: 'Not recorded', className: 'bg-slate-200 text-slate-800 ring-1 ring-slate-300/80' };
    case 'flexible_dose':
      return { label: 'Dose logged', className: 'bg-brand-100 text-brand-900 ring-1 ring-brand-200/80' };
    case 'seizure':
      return { label: 'Seizure', className: 'bg-purple-100 text-purple-900 ring-1 ring-purple-200/80' };
    case 'timeline_event':
      return { label: 'Note', className: 'bg-amber-100 text-amber-900 ring-1 ring-amber-200/80' };
  }
}

function csvQuote(value: string): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function downloadTextFile(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function todayRange(): { from: string; to: string } {
  const day = toLocalDateOnly(new Date());
  const v = toDateInputValue(day);
  return { from: v, to: v };
}

function isValidDateKey(v: string | null): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export default function HistoryReportPage() {
  const { user, loading: authLoading } = useAuth();
  const consent = useHealthConsent();
  const pageBg = usePageBackgroundProps();
  const { showError } = useToast();
  const [searchParams] = useSearchParams();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const trackerDate = searchParams.get('date');
  const initial = useMemo(() => {
    if (isValidDateKey(trackerDate)) return { from: trackerDate, to: trackerDate };
    return todayRange();
  }, [trackerDate]);
  const [dateFrom, setDateFrom] = useState(initial.from);
  const [dateTo, setDateTo] = useState(initial.to);
  const [medicationIds, setMedicationIds] = useState<string[]>([]);

  // When opened from the tracker History button, adopt that day's date picker value.
  useEffect(() => {
    if (!isValidDateKey(trackerDate)) return;
    setDateFrom(trackerDate);
    setDateTo(trackerDate);
  }, [trackerDate]);
  const [medications, setMedications] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<UnifiedRow[]>([]);
  const [targetProgress, setTargetProgress] = useState<FlexibleTargetProgressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);
  const loadRequestIdRef = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const queryKey = useMemo(
    () => `${dateFrom}|${dateTo}|${[...medicationIds].sort().join(',')}`,
    [dateFrom, dateTo, medicationIds]
  );
  const resultsLoading = Boolean(user) && (loading || loadedQueryKey !== queryKey);
  const [medPickerOpen, setMedPickerOpen] = useState(false);
  const medTriggerRef = useRef<HTMLButtonElement | null>(null);
  const medPopoverRef = useRef<HTMLDivElement | null>(null);
  const [medPopoverPos, setMedPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const updateMedPopoverPos = useCallback(() => {
    const el = medTriggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 8;
    const margin = 8;
    const maxPopoverH = Math.min(22 * 16, window.innerHeight - margin * 2);
    let top = r.bottom + gap;
    const overflowBottom = top + maxPopoverH - (window.innerHeight - margin);
    if (overflowBottom > 0) {
      top = Math.max(margin, top - overflowBottom);
    }
    setMedPopoverPos({ top, left: r.left, width: r.width });
  }, []);
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [editingNote, setEditingNote] = useState<EditTimelineEventInitial | null>(null);

  const toggleLegendFilter = (v: HistoryEventVariant) => {
    setEventFilter((prev) => (prev === v ? 'all' : v));
  };

  useEffect(() => {
    if (!user || !consent.hasConsent) {
      setMedications([]);
      return;
    }
    (async () => {
      const { data, error: e } = await supabase
        .from('medications')
        .select('id, name')
        .eq('active', true)
        .order('name');
      if (!e && data) setMedications(data);
    })();
  }, [user, consent.hasConsent]);

  useLayoutEffect(() => {
    if (!medPickerOpen) {
      setMedPopoverPos(null);
      return;
    }
    updateMedPopoverPos();
    window.addEventListener('resize', updateMedPopoverPos);
    window.addEventListener('scroll', updateMedPopoverPos, true);
    return () => {
      window.removeEventListener('resize', updateMedPopoverPos);
      window.removeEventListener('scroll', updateMedPopoverPos, true);
    };
  }, [medPickerOpen, updateMedPopoverPos]);

  useEffect(() => {
    if (!medPickerOpen) return;
    const onPointerDown = (ev: PointerEvent) => {
      const node = ev.target;
      if (!(node instanceof Node)) return;
      if (medTriggerRef.current?.contains(node) || medPopoverRef.current?.contains(node)) return;
      setMedPickerOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMedPickerOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [medPickerOpen]);

  const loadReport = useCallback(async () => {
    const requestId = ++loadRequestIdRef.current;
    const requestKey = queryKey;
    if (!user || !consent.hasConsent) {
      setRows([]);
      setTargetProgress([]);
      setLoadedQueryKey(null);
      setLoading(false);
      setError(null);
      return;
    }
    if (!isValidDateKey(dateFrom) || !isValidDateKey(dateTo)) {
      setRows([]);
      setTargetProgress([]);
      setLoadedQueryKey(requestKey);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const from = dateFrom <= dateTo ? dateFrom : dateTo;
      const to = dateFrom <= dateTo ? dateTo : dateFrom;
      const todayLocal = toLocalDateKey(new Date());
      const toEffective = to > todayLocal ? todayLocal : to;

      let logsQuery = supabase
        .from('medication_logs')
        .select(
          `
          id,
          logged_at,
          dose_date,
          action,
          reason,
          medication_id,
          medications!inner(name),
          time_slots!inner(name)
        `
        )
        .gte('dose_date', from)
        .lte('dose_date', to);

      if (medicationIds.length > 0) {
        logsQuery = logsQuery.in('medication_id', medicationIds);
      }

      const { data: logs, error: logsError } = await logsQuery;
      if (logsError) throw logsError;

      let dosesQuery = supabase
        .from('medication_dose_events')
        .select(
          `
          id,
          taken_at,
          dose_date,
          medication_id,
          medications!inner(name)
        `
        )
        .gte('dose_date', from)
        .lte('dose_date', to);

      if (medicationIds.length > 0) {
        dosesQuery = dosesQuery.in('medication_id', medicationIds);
      }

      const { data: doses, error: dosesError } = await dosesQuery;
      if (dosesError) throw dosesError;

      const { data: symptoms, error: symptomsError } = await supabase
        .from('symptom_events')
        .select('id, occurred_at, event_date, duration_seconds, notes, event_type')
        .gte('event_date', from)
        .lte('event_date', to)
        .order('occurred_at', { ascending: false });
      if (symptomsError) throw symptomsError;

      const { data: events, error: eventsError } = await supabase
        .from('timeline_events')
        .select('id, occurred_at, event_date, event_type, measurement_type, title, value_text, notes')
        .gte('event_date', from)
        .lte('event_date', to)
        .order('occurred_at', { ascending: false });
      if (eventsError) throw eventsError;

      const unified: UnifiedRow[] = [];
      const prescribedByMedSession = new Map<string, string>();
      const { data: slotTimeRows, error: slotTimeError } = await supabase
        .from('medication_slots')
        .select('medication_id, prescribed_time, time_slots (name)');
      if (slotTimeError) throw slotTimeError;
      (slotTimeRows ?? []).forEach((row) => {
        const slot = Array.isArray(row.time_slots) ? row.time_slots[0] : row.time_slots;
        const sessionName = (slot as { name?: string } | null)?.name;
        const time = normalizePrescribedTime(
          (row as { prescribed_time?: string | null }).prescribed_time
        );
        if (!sessionName || !time) return;
        prescribedByMedSession.set(`${row.medication_id}|${sessionName}`, time);
      });
      const prescribedLabelFor = (medicationId: string, sessionName: string | null) =>
        sessionName
          ? formatPrescribedTimeLabel(prescribedByMedSession.get(`${medicationId}|${sessionName}`))
          : null;

      const logRows = (logs ?? []) as unknown as MedicationLogRow[];
      logRows.forEach((log) => {
        const med = log.medications;
        const slot = log.time_slots;
        const name = med?.name ?? 'Unknown';
        const slotName = slot?.name ?? '—';
        const actionLabel =
          log.action === 'checked' ? 'Marked taken' : 'Marked not taken';
        const reasonSuffix =
          log.action === 'unchecked' && log.reason ? ` · ${log.reason}` : '';
        unified.push({
          id: `log-${log.id}`,
          doseDate: log.dose_date,
          medicationId: log.medication_id,
          medicationName: name,
          kind: 'slot',
          detail: `${slotName} · ${actionLabel}${reasonSuffix}`,
          variant: log.action === 'checked' ? 'slot_taken' : 'slot_not_taken',
          sessionName: slotName,
          prescribedTimeLabel: prescribedLabelFor(log.medication_id, slotName),
          notTakenReason: log.action === 'unchecked' ? log.reason : null,
          recordedAt: log.logged_at,
          notes: null,
        });
      });

      const doseRows = (doses ?? []) as unknown as DoseEventRow[];
      doseRows.forEach((d) => {
        const med = d.medications;
        unified.push({
          id: `dose-${d.id}`,
          doseDate: d.dose_date,
          medicationId: d.medication_id,
          medicationName: med?.name ?? 'Unknown',
          kind: 'flexible',
          detail: 'Dose logged',
          variant: 'flexible_dose',
          sessionName: 'Flexible',
          notTakenReason: null,
          recordedAt: d.taken_at,
          notes: null,
        });
      });

      const symptomRows = (symptoms ?? []) as SymptomEventRow[];
      symptomRows.forEach((s) => {
        if (s.event_type !== 'seizure') return;
        const dur = Number(s.duration_seconds) || 0;
        const mins = Math.floor(dur / 60);
        const secs = dur % 60;
        const durationLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        const notes = s.notes ?? null;
        unified.push({
          id: `sym-${s.id}`,
          doseDate: s.event_date,
          medicationId: '',
          medicationName: 'Seizure',
          kind: 'symptom',
          detail: `Duration: ${durationLabel}${notes ? ` · ${notes}` : ''}`,
          variant: 'seizure',
          sessionName: null,
          notTakenReason: null,
          recordedAt: s.occurred_at,
          notes: notes ? `Duration: ${durationLabel} · ${notes}` : `Duration: ${durationLabel}`,
        });
      });

      const timelineRows = (events ?? []) as TimelineEventRow[];
      timelineRows.forEach((ev) => {
        const typeLabel = ev.event_type ?? 'event';
        const measurementType = ev.measurement_type ?? null;
        const value = ev.value_text ?? null;
        const notes = ev.notes ?? null;
        const metricLabel = measurementTypeLabel(measurementType);
        const parts = [
          typeLabel,
          metricLabel ? `Metric: ${metricLabel}` : null,
          value ? `Value: ${value}` : null,
          notes ? `Notes: ${notes}` : null,
        ].filter(Boolean);
        unified.push({
          id: `evt-${ev.id}`,
          doseDate: ev.event_date,
          medicationId: '',
          medicationName: ev.title ?? 'Note',
          kind: 'timeline',
          detail: parts.join(' · '),
          variant: 'timeline_event',
          sessionName: null,
          notTakenReason: null,
          recordedAt: ev.occurred_at,
          notes: parts.join(' · '),
          timeline: {
            id: String(ev.id),
            occurredAt: String(ev.occurred_at),
            title: String(ev.title ?? 'Note'),
            notes,
            valueText: value,
            eventType: ev.event_type ?? null,
            measurementType,
          },
        });
      });

      // Infer due time-slot doses that were never marked taken / not taken.
      // Flexible meds are as-needed logs; missing doses are not treated as unrecorded.
      // Today and future dates stay Pending; past dates become Not recorded.
      let nextTargetProgress: FlexibleTargetProgressRow[] = [];
      if (from <= to) {
        const { data: allMeds, error: medsErr } = await supabase
          .from('medications')
          .select(
            'id, name, schedule_type, days_of_week, start_date, interval_days, pause_start_date, pause_end_date, end_date, dosing_mode, target_doses_per_day, active'
          )
          .eq('active', true);
        if (medsErr) throw medsErr;

        const medList = allMeds ?? [];
        const medIds = medList.map((m) => m.id as string);

        type SlotJoin = {
          medication_id: string;
          time_slot_id: string;
          time_slots:
            | { id: string; name: string }
            | { id: string; name: string }[]
            | null;
        };

        let slotLinks: SlotJoin[] = [];
        if (medIds.length > 0) {
          const { data: links, error: linksErr } = await supabase
            .from('medication_slots')
            .select('medication_id, time_slot_id, time_slots (id, name)')
            .in('medication_id', medIds);
          if (linksErr) throw linksErr;
          slotLinks = (links ?? []) as unknown as SlotJoin[];
        }

        const slotsByMed = new Map<string, { id: string; name: string }[]>();
        slotLinks.forEach((row) => {
          const ts = Array.isArray(row.time_slots) ? row.time_slots[0] : row.time_slots;
          if (!ts?.id) return;
          const list = slotsByMed.get(row.medication_id) ?? [];
          list.push({
            id: ts.id,
            name: ts.name,
          });
          slotsByMed.set(row.medication_id, list);
        });

        let takenQuery = supabase
          .from('doses_taken')
          .select('medication_id, time_slot_id, dose_date')
          .gte('dose_date', from)
          .lte('dose_date', to);
        if (medicationIds.length > 0) {
          takenQuery = takenQuery.in('medication_id', medicationIds);
        }
        const { data: takenRows, error: takenErr } = await takenQuery;
        if (takenErr) throw takenErr;

        const recordedSlotKeys = new Set(
          (takenRows ?? []).map(
            (r) => `${r.medication_id}|${r.time_slot_id}|${r.dose_date}`
          )
        );

        const flexibleDoseCounts = new Map<string, number>();
        doseRows.forEach((d) => {
          const key = `${d.medication_id}|${d.dose_date}`;
          flexibleDoseCounts.set(key, (flexibleDoseCounts.get(key) ?? 0) + 1);
        });

        const medsForInference = medList.map((m) => ({
          id: m.id as string,
          name: m.name as string,
          when_text: '',
          schedule_type: m.schedule_type as
            | 'daily'
            | 'days_of_week'
            | 'every_n_days_from_start',
          days_of_week: (m.days_of_week as number[] | null) ?? null,
          start_date: (m.start_date as string | null) ?? null,
          interval_days: (m.interval_days as number | null) ?? null,
          pause_start_date: (m.pause_start_date as string | null) ?? null,
          pause_end_date: (m.pause_end_date as string | null) ?? null,
          end_date: (m.end_date as string | null) ?? null,
          active: true,
          dosing_mode:
            ((m.dosing_mode as string) ?? 'time_slots') === 'flexible_daily'
              ? ('flexible_daily' as const)
              : ('time_slots' as const),
          target_doses_per_day:
            m.target_doses_per_day != null ? Number(m.target_doses_per_day) : null,
          slots: slotsByMed.get(m.id as string) ?? [],
        }));

        const unrecorded = inferUnrecordedDoseRows({
          from,
          to,
          medications: medsForInference,
          recordedSlotKeys,
          medicationFilterIds: medicationIds,
        });

        if (from <= toEffective) {
          nextTargetProgress = buildFlexibleTargetProgressRows({
            from,
            toEffective,
            medications: medsForInference,
            flexibleDoseCounts,
            medicationFilterIds: medicationIds,
          });
        }

        unrecorded.forEach((u) => {
          unified.push({
            id: u.id,
            doseDate: u.doseDate,
            medicationId: u.medicationId,
            medicationName: u.medicationName,
            kind: u.kind,
            detail: u.detail,
            variant: unloggedSessionHistoryVariant(u.status),
            sessionName: u.sessionName,
            prescribedTimeLabel: prescribedLabelFor(u.medicationId, u.sessionName),
            notTakenReason: null,
            recordedAt: null,
            notes:
              u.status === 'pending'
                ? 'This scheduled session can still be recorded'
                : 'No taken or not-taken entry was saved',
          });
        });
      }

      const sortRank = (row: UnifiedRow) => {
        if (row.variant === 'slot_unrecorded') return 2;
        if (row.variant === 'slot_pending') return 1;
        return 0;
      };

      // Logged events first (newest → oldest); Pending, then Not recorded.
      unified.sort((a, b) => {
        const rankDiff = sortRank(a) - sortRank(b);
        if (rankDiff !== 0) return rankDiff;
        if (a.recordedAt && b.recordedAt) {
          return new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime();
        }
        if (a.doseDate !== b.doseDate) return a.doseDate < b.doseDate ? 1 : -1;
        return a.medicationName.localeCompare(b.medicationName);
      });
      if (requestId !== loadRequestIdRef.current) return;
      setRows(unified);
      setTargetProgress(nextTargetProgress);
      setLoadedQueryKey(requestKey);
    } catch (e: unknown) {
      if (requestId !== loadRequestIdRef.current) return;
      console.error(e);
      setError('Could not load history. Check your connection and try again.');
      setRows([]);
      setTargetProgress([]);
      setLoadedQueryKey(requestKey);
    } finally {
      if (requestId === loadRequestIdRef.current) setLoading(false);
    }
  }, [user, consent.hasConsent, dateFrom, dateTo, medicationIds, queryKey]);

  const saveEditedNote = useCallback(
    async (payload: {
      occurredAtIso: string;
      eventDate: string;
      notes: string | null;
      valueText: string | null;
    }) => {
      if (!editingNote) return;
      try {
        const { error: updateError } = await supabase
          .from('timeline_events')
          .update({
            occurred_at: payload.occurredAtIso,
            event_date: payload.eventDate,
            notes: payload.notes,
            value_text: payload.valueText,
          })
          .eq('id', editingNote.id);
        if (updateError) throw updateError;
        await loadReport();
      } catch (e) {
        console.error(e);
        showError('Failed to update note. Please try again.');
        throw e;
      }
    },
    [editingNote, loadReport, showError]
  );

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const setToday = () => {
    const day = toLocalDateOnly(new Date());
    const v = toDateInputValue(day);
    setDateFrom(v);
    setDateTo(v);
  };

  const setYesterday = () => {
    const day = toLocalDateOnly(new Date());
    day.setDate(day.getDate() - 1);
    const v = toDateInputValue(day);
    setDateFrom(v);
    setDateTo(v);
  };

  const setLast7Days = () => {
    const r = last7DaysRange();
    setDateFrom(r.from);
    setDateTo(r.to);
  };

  const selectedMedicationNames = useMemo(() => {
    if (medicationIds.length === 0) return [];
    const byId = new Map(medications.map((m) => [m.id, m.name] as const));
    return medicationIds.map((id) => byId.get(id) ?? 'Unknown');
  }, [medicationIds, medications]);

  const medicationSummary = useMemo(() => {
    if (selectedMedicationNames.length === 0) return 'All medications';
    if (selectedMedicationNames.length <= 2) return selectedMedicationNames.join(', ');
    return `${selectedMedicationNames.slice(0, 2).join(', ')} +${selectedMedicationNames.length - 2} more`;
  }, [selectedMedicationNames]);

  const medicationFilterReportLabel = useMemo(() => {
    if (selectedMedicationNames.length === 0) return 'All medications';
    return selectedMedicationNames.join(', ');
  }, [selectedMedicationNames]);

  const eventFilterSummary = useMemo(() => {
    switch (eventFilter) {
      case 'all':
        return 'All events';
      case 'slot_taken':
        return 'Taken';
      case 'slot_not_taken':
        return 'Not taken';
      case 'slot_pending':
        return 'Pending';
      case 'slot_unrecorded':
        return 'Not recorded';
      case 'flexible_dose':
        return 'Flexible';
      case 'seizure':
        return 'Seizure';
      case 'timeline_event':
        return 'Notes';
      default:
        return 'All events';
    }
  }, [eventFilter]);

  const [filtersExpanded, setFiltersExpanded] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  const formatWhen = (iso: string) => formatRecordingTime(iso);

  const formatDoseDay = (d: string) => formatScheduledDate(d);

  const historyDateText = (row: UnifiedRow) =>
    formatHistoryEventDate(row.kind, row.doseDate, row.sessionName, row.prescribedTimeLabel);

  const filteredRows = useMemo(() => {
    if (eventFilter === 'all') return rows;
    return rows.filter((r) => r.variant === eventFilter);
  }, [rows, eventFilter]);

  const showTargetProgress = eventFilter === 'all' || eventFilter === 'flexible_dose';
  const visibleTargetProgress = showTargetProgress ? targetProgress : [];
  const canExport = filteredRows.length > 0 || visibleTargetProgress.length > 0;

  const periodBounds = () => {
    const from = dateFrom <= dateTo ? dateFrom : dateTo;
    const to = dateFrom <= dateTo ? dateTo : dateFrom;
    return { from, to };
  };

  const exportFilteredCsv = () => {
    if (!canExport) return;

    const { from, to } = periodBounds();
    const filename = `medication-history_${from}_to_${to}.csv`;

    const header = [
      'Date (ISO)',
      'Date',
      'Session',
      'Prescribed time',
      'Medication',
      'Status',
      'Recorded at (ISO)',
      'Recorded at',
      'Type',
      'Detail',
      'Not-taken reason',
    ].map(csvQuote);

    const eventLines = filteredRows.map((row) => {
      const status = variantBadge(row.variant).label;
      const type =
        row.kind === 'flexible'
          ? 'Flexible dose'
          : row.kind === 'symptom'
            ? 'Symptom'
            : row.kind === 'timeline'
              ? 'Note'
              : 'Time slot';
      const recordedAt = row.recordedAt;
      return [
        csvQuote(row.doseDate),
        csvQuote(formatDoseDay(row.doseDate)),
        csvQuote(row.sessionName ?? ''),
        csvQuote(row.kind === 'slot' ? row.prescribedTimeLabel ?? '' : ''),
        csvQuote(row.medicationName),
        csvQuote(status),
        csvQuote(recordedAt ?? ''),
        csvQuote(recordedAt ? formatWhen(recordedAt) : ''),
        csvQuote(type),
        csvQuote(row.detail),
        csvQuote(row.notTakenReason ?? ''),
      ].join(',');
    });

    const progressLines = visibleTargetProgress.map((row) =>
      [
        csvQuote(row.doseDate),
        csvQuote(formatDoseDay(row.doseDate)),
        csvQuote(''),
        csvQuote(''),
        csvQuote(row.medicationName),
        csvQuote(targetProgressBadge(row.status).label),
        csvQuote(''),
        csvQuote(''),
        csvQuote('Daily target'),
        csvQuote(row.detail),
        csvQuote(''),
      ].join(',')
    );

    const csv = `\ufeff${[header.join(','), ...eventLines, ...progressLines].join('\r\n')}`;
    downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
  };

  const printFilteredPdf = () => {
    if (!canExport) return;

    const { from, to } = periodBounds();
    const periodLabel =
      from === to ? formatDoseDay(from) : `${formatDoseDay(from)} to ${formatDoseDay(to)}`;
    const generatedAtLabel = new Date().toLocaleString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    const events: HistoryPdfEventRow[] = filteredRows.map((row) => ({
      doseDayLabel: historyDateText(row),
      medicationName: row.medicationName,
      sessionLabel:
        row.kind === 'slot' && row.prescribedTimeLabel
          ? `${row.sessionName ?? ''} · ${row.prescribedTimeLabel}`.replace(/^ · /, '')
          : row.sessionName ?? '',
      statusLabel: variantBadge(row.variant).label,
      recordedAtLabel: recordingTimeLabel(row.recordedAt),
      notTakenReason: row.notTakenReason ?? '',
      notes: row.notes ?? (row.kind === 'slot' || row.kind === 'flexible' ? '' : row.detail),
      unrecorded: row.variant === 'slot_unrecorded',
      pending: row.variant === 'slot_pending',
    }));

    try {
      const html = buildHistoryPdfReportHtml({
        generatedAtLabel,
        periodLabel,
        medicationFilterLabel: medicationFilterReportLabel,
        eventFilterLabel: eventFilterSummary,
        iconUrl: `${window.location.origin}/icon-192.png`,
        events,
        targetProgress: visibleTargetProgress.map((row) => ({
          doseDayLabel: formatDoseDay(row.doseDate),
          medicationName: row.medicationName,
          statusLabel: targetProgressBadge(row.status).label,
          detail: row.detail,
        })),
      });
      openPrintableHistoryReport(html);
    } catch {
      showError('Could not prepare the printable report. Try again.');
    }
  };

  return (
    <div className="app-page app-shell-page" style={pageBg.style}>
      <div className="app-shell-column mx-auto flex h-full flex-col px-2 sm:px-4">
        <EditTimelineEventModal
          isOpen={Boolean(editingNote)}
          initial={editingNote}
          onClose={() => setEditingNote(null)}
          onConfirm={saveEditedNote}
        />
        <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        <header className="shrink-0 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pb-4 sm:pt-6 lg:pb-3 lg:pt-3">
          <Link
            to="/"
            className={`app-page-link mb-2 items-center gap-2 text-sm font-semibold transition-colors sm:mb-3 ${
              user ? 'hidden lg:inline-flex' : 'inline-flex'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to tracker
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 sm:items-start sm:gap-3">
              <div
                className="flex h-9 w-9 sm:h-12 sm:w-12 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm"
                aria-hidden
              >
                <ClipboardList className="h-5 w-5 sm:h-7 sm:w-7 lg:h-5 lg:w-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h1 className="app-page-title text-xl sm:text-3xl lg:text-2xl font-bold tracking-tight">History report</h1>
              </div>
            </div>
          </div>
          <p className="app-page-muted mt-2 hidden max-w-2xl text-sm sm:block">
            Scheduled sessions, taken and not-taken records, pending doses, flexible logs, and timestamped events in one
            place. Filter by date, medication, and event type.
          </p>
        </header>

        <div className="flex min-h-0 flex-1 flex-col">
        {authLoading ? (
          <div className="rounded-2xl surface-glass p-8 text-center text-sm text-slate-500">
            Loading…
          </div>
        ) : !user ? (
          <div className="rounded-2xl surface-glass p-8 text-center">
            <p className="text-sm text-slate-600">Sign in to view your history report.</p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-brand-sm hover:bg-brand-700"
            >
              <LogIn className="h-4 w-4" />
              Sign in
            </button>
          </div>
        ) : !consent.ready ? (
          <div className="rounded-2xl surface-glass p-8 text-center text-sm text-slate-500">
            Loading…
          </div>
        ) : !consent.hasConsent ? (
          <HealthConsentScreen
            onConsented={() => void consent.refresh()}
            loadError={consent.error}
          />
        ) : (
          <>
        <div
          className="mb-2 flex min-h-0 shrink flex-col overflow-y-auto overscroll-contain rounded-2xl surface-glass sm:mb-3"
        >
          <div className="shrink-0 px-3 pb-2 pt-2.5 sm:px-5 sm:pb-3 sm:pt-4">
            <p className="text-xs font-semibold text-gray-600 mb-1.5">Date range</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-3">
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3 sm:items-end">
                <div className="min-w-0">
                  <label htmlFor="hist-from" className="block text-xs font-semibold text-gray-600 mb-1">
                    From
                  </label>
                  <input
                    id="hist-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-medium sm:min-w-[10.5rem] sm:px-3 sm:py-2"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="hist-to" className="block text-xs font-semibold text-gray-600 mb-1">
                    To
                  </label>
                  <input
                    id="hist-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-medium sm:min-w-[10.5rem] sm:px-3 sm:py-2"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:ml-1 sm:gap-2">
                <button
                  type="button"
                  onClick={setToday}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-800 hover:bg-gray-50 whitespace-nowrap sm:px-3 sm:py-2"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={setYesterday}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-800 hover:bg-gray-50 whitespace-nowrap sm:px-3 sm:py-2"
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={setLast7Days}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-800 hover:bg-gray-50 whitespace-nowrap sm:px-3 sm:py-2"
                >
                  Last 7 days
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            className="flex w-full shrink-0 items-center justify-between gap-3 border-t border-gray-200 px-3 py-2 text-left hover:bg-gray-50 sm:p-3"
            aria-expanded={filtersExpanded}
            aria-controls="history-detail-filters"
            id="history-detail-filters-toggle"
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-gray-900">Filters</div>
              {!filtersExpanded && (
                <p className="mt-0.5 line-clamp-1 text-xs text-gray-600 sm:line-clamp-2">
                  <span className="font-medium text-gray-700">{medicationSummary}</span>
                  <span className="text-gray-400"> · </span>
                  {eventFilterSummary}
                </p>
              )}
            </div>
            <span className="shrink-0 text-gray-700" aria-hidden>
              {filtersExpanded ? (
                <ChevronDown className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </span>
          </button>

          {filtersExpanded && (
            <div
              id="history-detail-filters"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-gray-200 px-4 pb-4 pt-4 sm:px-5 sm:pb-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 md:items-start">
                <div className="flex min-w-0 flex-col">
                  <div className="mb-1 flex min-h-[1.75rem] items-center justify-between gap-2">
                    <label htmlFor="hist-med" className="text-xs font-semibold text-gray-600">
                      Medication
                    </label>
                    <div className="flex shrink-0 justify-end">
                      <button
                        type="button"
                        onClick={() => setMedicationIds([])}
                        className="text-xs font-semibold text-brand-800 hover:text-brand-950 disabled:text-gray-400 disabled:pointer-events-none"
                        disabled={medicationIds.length === 0}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div>
                    <button
                      ref={medTriggerRef}
                      id="hist-med"
                      type="button"
                      onClick={() => setMedPickerOpen((v) => !v)}
                      aria-haspopup="listbox"
                      aria-expanded={medPickerOpen}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium bg-white text-left hover:bg-gray-50 min-h-[42px]"
                    >
                      <span className="block truncate text-gray-900">{medicationSummary}</span>
                    </button>
                    {medPickerOpen &&
                      medPopoverPos &&
                      createPortal(
                        <div
                          ref={medPopoverRef}
                          className="fixed z-[300] flex max-h-[min(22rem,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-xl border border-gray-300 bg-white shadow-xl outline-none"
                          style={{
                            top: medPopoverPos.top,
                            left: medPopoverPos.left,
                            width: medPopoverPos.width,
                          }}
                          role="dialog"
                          aria-label="Select medications"
                        >
                          <div className="shrink-0 border-b border-gray-200 p-2 flex items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-gray-600">
                              Select medication(s)
                            </div>
                            <button
                              type="button"
                              onClick={() => setMedicationIds([])}
                              className="px-2 py-1 text-xs rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                            >
                              Clear
                            </button>
                          </div>
                          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
                            {medications.length === 0 ? (
                              <div className="p-2 text-sm text-gray-500">No medications found.</div>
                            ) : (
                              <ul role="listbox" aria-label="Medications" className="space-y-1">
                                {medications.map((m) => {
                                  const checked = medicationIds.includes(m.id);
                                  return (
                                    <li key={m.id}>
                                      <label className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => {
                                            setMedicationIds((prev) =>
                                              prev.includes(m.id)
                                                ? prev.filter((x) => x !== m.id)
                                                : [...prev, m.id]
                                            );
                                          }}
                                          className="w-4 h-4 accent-brand-600"
                                        />
                                        <span className="text-sm text-gray-900">{m.name}</span>
                                      </label>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                          <div className="shrink-0 border-t border-gray-200 p-2 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => setMedPickerOpen(false)}
                              className="px-3 py-1.5 text-xs rounded-xl bg-brand-600 text-white hover:bg-brand-700 shadow-brand-sm"
                            >
                              Done
                            </button>
                          </div>
                        </div>,
                        document.body
                      )}
                  </div>
                  <p className="mt-1.5 min-h-[2.5rem] text-xs leading-snug text-gray-500">
                    {medicationIds.length === 0
                      ? 'Reporting on all medications.'
                      : `Selected ${medicationIds.length} medication${medicationIds.length !== 1 ? 's' : ''}.`}
                  </p>
                </div>

                <div className="flex min-w-0 flex-col">
                  <div className="mb-1 flex min-h-[1.75rem] items-center justify-between gap-2">
                    <label htmlFor="hist-event" className="text-xs font-semibold text-gray-600">
                      Event type
                    </label>
                    {/* Keeps label row height aligned with Medication + Clear */}
                    <div className="min-w-[2.75rem] shrink-0" aria-hidden />
                  </div>
                  <select
                    id="hist-event"
                    value={eventFilter}
                    onChange={(e) => setEventFilter(e.target.value as EventFilter)}
                    className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium"
                  >
                    <option value="all">All events</option>
                    <option value="slot_taken">Taken (time slot)</option>
                    <option value="slot_not_taken">Not taken (time slot)</option>
                    <option value="slot_pending">Pending</option>
                    <option value="slot_unrecorded">Not recorded</option>
                    <option value="flexible_dose">Flexible dose</option>
                    <option value="seizure">Seizure</option>
                    <option value="timeline_event">Notes (visits/measurements)</option>
                  </select>
                  <p className="mt-1.5 min-h-[2.5rem] text-xs leading-snug text-gray-500">
                    Taken, not taken, pending, and not recorded slot doses, plus flexible doses, seizures, and notes. Daily targets appear with all events or flexible doses.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <section className="mb-2 flex min-h-[16rem] flex-1 flex-col overflow-hidden rounded-2xl surface-glass sm:mb-3">
          {resultsLoading ? (
            <div className="p-8 text-center text-slate-500 text-sm animate-pulse">Loading…</div>
          ) : error ? (
            <div className="p-8 text-center text-red-700">{error}</div>
          ) : rows.length === 0 && visibleTargetProgress.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No history in this range
              {medicationIds.length > 0 ? ' for the selected medication(s)' : ''}.
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-slate-200 bg-slate-50/90 px-2.5 py-1.5 sm:px-3 sm:py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs text-slate-600">
                    {filteredRows.length} event{filteredRows.length !== 1 ? 's' : ''}
                    {eventFilter !== 'all' && rows.length !== filteredRows.length
                      ? ` (of ${rows.length})`
                      : ''}
                    {visibleTargetProgress.length > 0
                      ? ` · ${visibleTargetProgress.length} daily target${visibleTargetProgress.length !== 1 ? 's' : ''}`
                      : ''}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={exportFilteredCsv}
                    disabled={!canExport}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm"
                    title="Download visible rows as CSV"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" aria-hidden />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={printFilteredPdf}
                    disabled={!canExport}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm"
                    title="Print a PDF report of the visible rows on this device"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" aria-hidden />
                    Print PDF
                  </button>
                  </div>
                </div>
                <div className="mt-1 flex items-center gap-1 overflow-x-auto text-xs text-gray-500 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('slot_taken')}
                      aria-pressed={eventFilter === 'slot_taken'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'slot_taken' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Taken"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" aria-hidden />
                      Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('slot_not_taken')}
                      aria-pressed={eventFilter === 'slot_not_taken'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'slot_not_taken' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Not taken"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-rose-500" aria-hidden />
                      Not taken
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('slot_pending')}
                      aria-pressed={eventFilter === 'slot_pending'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'slot_pending' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Pending"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-sky-500" aria-hidden />
                      Pending
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('slot_unrecorded')}
                      aria-pressed={eventFilter === 'slot_unrecorded'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'slot_unrecorded' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Not recorded"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-slate-400" aria-hidden />
                      Not recorded
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('flexible_dose')}
                      aria-pressed={eventFilter === 'flexible_dose'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'flexible_dose' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Flexible dose"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-brand-500" aria-hidden />
                      Flexible
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('seizure')}
                      aria-pressed={eventFilter === 'seizure'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'seizure' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Seizure"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-purple-500" aria-hidden />
                      Seizure
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLegendFilter('timeline_event')}
                      aria-pressed={eventFilter === 'timeline_event'}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-gray-200/70 ${
                        eventFilter === 'timeline_event' ? 'bg-gray-200/80 text-gray-900' : ''
                      }`}
                      title="Filter: Notes"
                    >
                      <span className="inline-block w-2 h-2 rounded-full bg-amber-500" aria-hidden />
                      Notes
                    </button>
                </div>
              </div>

              <div className="app-shell-scroll min-h-0 flex-1 overflow-auto overscroll-contain">
              {visibleTargetProgress.length > 0 && (
                <div className="border-b border-slate-200">
                  <div className="px-3 py-3 sm:px-4">
                    <h2 className="text-sm font-semibold text-gray-900">Daily target progress</h2>
                    <p className="mt-0.5 text-xs text-gray-600">
                      Logged doses compared with the daily goal. This is separate from individual dose history.
                    </p>
                  </div>
                  <ul className="lg:hidden divide-y divide-gray-100">
                    {visibleTargetProgress.map((row) => {
                      const badge = targetProgressBadge(row.status);
                      return (
                        <li key={row.id} className="flex min-h-0 text-sm bg-brand-50/70">
                          <div className="w-1 shrink-0 self-stretch bg-brand-500" aria-hidden />
                          <div className="flex-1 min-w-0 pr-4 py-3 pl-3">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span
                                className={`text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <p className="font-semibold text-gray-900 break-words">{row.medicationName}</p>
                            <p className="text-gray-600 mt-1">
                              <span className="font-medium text-gray-500">Date </span>
                              {formatDoseDay(row.doseDate)}
                            </p>
                            <p className="text-gray-700 mt-2">{row.detail}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="hidden lg:block">
                    <table className="w-full border-collapse min-w-0 table-fixed">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-gray-50 text-left text-xs sm:text-sm text-gray-600 border-b border-gray-200">
                          <th className="p-3 font-semibold">Dose day</th>
                          <th className="p-3 font-semibold">Medication</th>
                          <th className="p-3 font-semibold">Status</th>
                          <th className="p-3 font-semibold">Progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleTargetProgress.map((row) => {
                          const badge = targetProgressBadge(row.status);
                          return (
                            <tr
                              key={row.id}
                              className="border-b border-gray-100 text-sm bg-brand-50/90 shadow-[inset_4px_0_0_0_rgb(59,130,246)]"
                            >
                              <td className="p-3 pl-4 align-top text-gray-900 whitespace-nowrap">
                                {formatDoseDay(row.doseDate)}
                              </td>
                              <td className="p-3 align-top font-medium text-gray-900 break-words">
                                {row.medicationName}
                              </td>
                              <td className="p-3 align-top">
                                <span
                                  className={`inline-block text-xs font-semibold px-2 py-1 rounded-full ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="p-3 align-top text-gray-700">{row.detail}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {filteredRows.length === 0 ? (
                <div className="p-8 text-center text-gray-500 space-y-2">
                  <p>
                    {rows.length === 0
                      ? 'No individual dose events in this range.'
                      : 'No events match the selected event type filter.'}
                  </p>
                  {rows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEventFilter('all')}
                      className="text-sm font-semibold text-brand-800 hover:text-brand-950"
                    >
                      Show all events
                    </button>
                  )}
                </div>
              ) : (
                <>
              {/* Mobile: stacked cards — no horizontal scroll */}
              <ul className="lg:hidden divide-y divide-gray-100">
                {filteredRows.map((row) => {
                  const badge = variantBadge(row.variant);
                  const supportingText = historyCardSupportingText(row);
                  return (
                    <li
                      key={row.id}
                      className={`flex min-h-0 text-sm ${rowVariantBgClass(row.variant)}`}
                    >
                      <div
                        className={`w-1 shrink-0 self-stretch ${variantAccentBarClass(row.variant)}`}
                        aria-hidden
                      />
                      <div className="flex-1 min-w-0 pr-3 py-2 pl-3">
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {row.variant === 'timeline_event' && row.timeline && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingNote({
                                  id: row.timeline!.id,
                                  occurredAtIso: row.timeline!.occurredAt,
                                  title: row.timeline!.title,
                                  notes: row.timeline!.notes,
                                  valueText: row.timeline!.valueText,
                                  eventType: row.timeline!.eventType,
                                  measurementType: row.timeline!.measurementType,
                                })
                              }
                              className="ml-auto inline-flex items-center justify-center p-1.5 rounded-lg border border-amber-200 bg-white/70 text-amber-900 hover:bg-white"
                              title="Edit note"
                              aria-label="Edit note"
                            >
                              <Pencil className="w-4 h-4" aria-hidden />
                            </button>
                          )}
                        </div>
                        <p className="font-semibold text-gray-900 break-words">{row.medicationName}</p>
                        <p className="text-gray-600 mt-0.5">
                          <span className="font-medium text-gray-500">{historyDateCaption(row.kind)} </span>
                          {formatHistoryEventDate(row.kind, row.doseDate, row.sessionName)}
                        </p>
                        {row.kind === 'slot' && row.prescribedTimeLabel ? (
                          <p className="text-gray-600 mt-0.5">
                            <span className="font-medium text-gray-500">Prescribed </span>
                            {row.prescribedTimeLabel}
                          </p>
                        ) : null}
                        {row.recordedAt ? (
                          <p className="text-gray-600 mt-0.5">
                            <span className="font-medium text-gray-500">Recorded </span>
                            {formatRecordingTime(row.recordedAt)}
                          </p>
                        ) : null}
                        {supportingText && (
                          <p className="text-gray-700 mt-1">{supportingText}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="hidden lg:block">
                <table className="w-full border-collapse min-w-0 table-fixed">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-gray-50 text-left text-xs sm:text-sm text-gray-600 border-b border-gray-200">
                      <th className="p-3 font-semibold">Date</th>
                      <th className="p-3 font-semibold">Medication</th>
                      <th className="p-3 font-semibold">Status</th>
                      <th className="p-3 font-semibold">Recorded at</th>
                      <th className="p-3 font-semibold">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => {
                      const badge = variantBadge(row.variant);
                      return (
                        <tr
                          key={row.id}
                          className={`border-b border-gray-100 text-sm ${rowVariantTableClass(row.variant)}`}
                        >
                          <td className="p-3 pl-4 align-top text-gray-900">
                            {historyDateText(row)}
                          </td>
                          <td className="p-3 align-top font-medium text-gray-900 break-words">
                            {row.medicationName}
                          </td>
                          <td className="p-3 align-top">
                            <span
                              className={`inline-block text-xs font-semibold px-2 py-1 rounded-full ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="p-3 align-top text-gray-700">
                            {recordingTimeLabel(row.recordedAt)}
                          </td>
                          <td className="p-3 align-top text-gray-700 break-words">
                            <div className="flex items-start gap-2">
                              <div className="min-w-0 flex-1 break-words">{row.detail}</div>
                              {row.variant === 'timeline_event' && row.timeline && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingNote({
                                      id: row.timeline!.id,
                                      occurredAtIso: row.timeline!.occurredAt,
                                      title: row.timeline!.title,
                                      notes: row.timeline!.notes,
                                      valueText: row.timeline!.valueText,
                                      eventType: row.timeline!.eventType,
                                      measurementType: row.timeline!.measurementType,
                                    })
                                  }
                                  className="shrink-0 inline-flex items-center justify-center p-1.5 rounded-lg border border-amber-200 bg-white text-amber-900 hover:bg-amber-50"
                                  title="Edit note"
                                  aria-label="Edit note"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
                </>
              )}
              </div>
            </>
          )}
        </section>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
