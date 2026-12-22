import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { DosingMode, MedicationDoseEvent, MedicationLog } from '../types';
import { formatHistoryEventDate, recordingTimeLabel } from '../utils/historyDisplay';
import { formatPrescribedTimeLabel } from '../utils/prescribedTime';
import { unloggedSessionLabel, unloggedSessionStatus } from '../utils/sessionReporting';
import { statusTone } from '../utils/statusTone';
import Modal from './ui/Modal';
import Button from './ui/Button';

interface MedicationHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicationId: string;
  medicationName: string;
  dosingMode: DosingMode;
  timeSlotId: string;
  timeSlotName: string;
  doseDate: string;
  paused?: boolean;
  due?: boolean;
}

export default function MedicationHistoryModal({
  isOpen,
  onClose,
  medicationId,
  medicationName,
  dosingMode,
  timeSlotId,
  timeSlotName,
  doseDate,
  paused = false,
  due = true,
}: MedicationHistoryModalProps) {
  const [logs, setLogs] = useState<MedicationLog[]>([]);
  const [doseEvents, setDoseEvents] = useState<MedicationDoseEvent[]>([]);
  const [prescribedTimeLabel, setPrescribedTimeLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      void loadHistory();
    }
  }, [isOpen, medicationId, timeSlotId, doseDate, dosingMode]);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      if (dosingMode === 'flexible_daily') {
        const { data, error: queryError } = await supabase
          .from('medication_dose_events')
          .select('*')
          .eq('medication_id', medicationId)
          .eq('dose_date', doseDate)
          .order('taken_at', { ascending: false });

        if (queryError) throw queryError;
        setDoseEvents(data || []);
        setLogs([]);
        setPrescribedTimeLabel(null);
      } else {
        const [{ data, error: queryError }, { data: slotLink, error: slotError }] = await Promise.all([
          supabase
            .from('medication_logs')
            .select('*')
            .eq('medication_id', medicationId)
            .eq('time_slot_id', timeSlotId)
            .eq('dose_date', doseDate)
            .order('logged_at', { ascending: false }),
          supabase
            .from('medication_slots')
            .select('prescribed_time')
            .eq('medication_id', medicationId)
            .eq('time_slot_id', timeSlotId)
            .maybeSingle(),
        ]);

        if (queryError) throw queryError;
        if (slotError) throw slotError;
        setLogs(data || []);
        setDoseEvents([]);
        setPrescribedTimeLabel(formatPrescribedTimeLabel(slotLink?.prescribed_time));
      }
    } catch (err) {
      console.error('Error loading history:', err);
      setError('Could not load history. Please try again.');
      setLogs([]);
      setDoseEvents([]);
      setPrescribedTimeLabel(null);
    } finally {
      setLoading(false);
    }
  };

  const historyKind = dosingMode === 'time_slots' ? 'slot' : 'flexible';
  const dateCaption = historyKind === 'slot' ? 'Scheduled' : 'Date';
  const dateLabel = formatHistoryEventDate(historyKind, doseDate, timeSlotName);

  const emptySlotStatus = paused
    ? 'Paused'
    : !due
      ? 'Not due'
      : unloggedSessionLabel(unloggedSessionStatus(doseDate));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="History"
      description={
        <>
          <span>
            {medicationName}
            {dosingMode === 'time_slots' ? ` — ${timeSlotName}` : ' — flexible doses'}
          </span>
          <span className="block text-xs text-slate-500 mt-0.5">
            {dateCaption} {dateLabel}
          </span>
          {prescribedTimeLabel ? (
            <span className="block text-xs text-slate-500 mt-0.5">Prescribed {prescribedTimeLabel}</span>
          ) : null}
        </>
      }
    >
      <div className="p-4 sm:p-6">
        {loading ? (
          <div className="text-center text-slate-600 py-8 animate-pulse">Loading history…</div>
        ) : error ? (
          <div className="text-center py-6 space-y-3" role="alert">
            <p className="text-sm text-rose-800">{error}</p>
            <Button size="sm" variant="secondary" onClick={() => void loadHistory()}>
              Retry
            </Button>
          </div>
        ) : dosingMode === 'flexible_daily' ? (
          doseEvents.length === 0 ? (
            <div className="text-center text-slate-500 py-8 space-y-1">
              <p>No doses logged on this date.</p>
              <p className="text-xs">
                {dateCaption} {dateLabel}
              </p>
              <p className="text-xs">No recording time</p>
            </div>
          ) : (
            <div className="space-y-3">
              {doseEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200"
                >
                  <Clock className="w-5 h-5 text-slate-500 mt-1 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className={`font-semibold ${statusTone.taken.text}`}>Dose logged</span>
                    <p className="text-sm text-slate-600 mt-1">
                      {dateCaption} {dateLabel}
                    </p>
                    <p className="text-sm text-slate-600 mt-1">{recordingTimeLabel(ev.taken_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : logs.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
              {emptySlotStatus}
            </p>
            <p className="mt-1 font-semibold text-slate-900">{medicationName}</p>
            <p className="mt-1 text-sm text-slate-600">
              {dateCaption} {dateLabel}
            </p>
            <p className="mt-1 text-sm text-slate-600">No recording time</p>
          </div>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200"
              >
                <Clock className="w-5 h-5 text-slate-500 mt-1 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span
                    className={`font-semibold ${
                      log.action === 'checked' ? statusTone.taken.text : statusTone.notTaken.text
                    }`}
                  >
                    {log.action === 'checked' ? 'Marked as taken' : 'Marked as not taken'}
                  </span>
                  <p className="text-sm text-slate-600 mt-1">
                    {dateCaption} {dateLabel}
                  </p>
                  <p className="text-sm text-slate-600 mt-1">{recordingTimeLabel(log.logged_at)}</p>
                  {log.action === 'unchecked' && log.reason && (
                    <p className="text-sm text-amber-900 mt-2 font-medium">Reason: {log.reason}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
