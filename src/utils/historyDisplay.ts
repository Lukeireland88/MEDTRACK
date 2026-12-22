import { fromDateInputValue } from './dateUtils';

/** Example: 22 December 2026 */
export function formatScheduledDate(dateKey: string): string {
  return fromDateInputValue(dateKey).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Example: 22 December 2026 · Morning */
export function formatScheduledSession(
  dateKey: string,
  sessionName: string | null | undefined
): string {
  const dateLabel = formatScheduledDate(dateKey);
  const session = sessionName?.trim();
  return session ? `${dateLabel} · ${session}` : dateLabel;
}

export type HistoryDateKind = 'slot' | 'flexible' | 'symptom' | 'timeline';

/** Only time-slot doses are scheduled. Notes, seizures, and flexible doses are logged events. */
export function historyDateCaption(kind: HistoryDateKind): 'Scheduled' | 'Date' {
  return kind === 'slot' ? 'Scheduled' : 'Date';
}

export function formatHistoryEventDate(
  kind: HistoryDateKind,
  dateKey: string,
  sessionName: string | null | undefined,
  prescribedTimeLabel?: string | null
): string {
  if (kind === 'slot') {
    const scheduled = formatScheduledSession(dateKey, sessionName);
    const time = prescribedTimeLabel?.trim();
    return time ? `${scheduled} · ${time}` : scheduled;
  }
  return formatScheduledDate(dateKey);
}

export function formatRecordingTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function recordingTimeLabel(recordedAt: string | null | undefined): string {
  return recordedAt ? formatRecordingTime(recordedAt) : 'No recording time';
}

/** Extra card text that is not already shown by the status, date, or session. */
export function historyCardSupportingText(args: {
  kind: 'slot' | 'flexible' | 'symptom' | 'timeline';
  variant: string;
  notTakenReason: string | null;
  notes: string | null;
  detail: string;
}): string | null {
  if (args.variant === 'slot_not_taken' && args.notTakenReason) {
    return `Reason: ${args.notTakenReason}`;
  }
  if (args.kind === 'symptom' || args.kind === 'timeline') {
    const text = (args.notes || args.detail).trim();
    return text || null;
  }
  return null;
}
