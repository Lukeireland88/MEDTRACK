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

export function formatRecordingTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function recordingTimeLabel(recordedAt: string | null | undefined): string {
  return recordedAt ? formatRecordingTime(recordedAt) : 'No recording time';
}
