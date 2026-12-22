import { describe, expect, it } from 'vitest';
import {
  formatHistoryEventDate,
  formatScheduledDate,
  formatScheduledSession,
  historyCardSupportingText,
  historyDateCaption,
  recordingTimeLabel,
} from './historyDisplay';

describe('history display labels', () => {
  it('formats the scheduled date without a fabricated clock time', () => {
    expect(formatScheduledDate('2026-12-22')).toBe('22 December 2026');
    expect(formatScheduledSession('2026-12-22', 'Morning')).toBe('22 December 2026 · Morning');
  });

  it('uses Scheduled only for time-slot doses', () => {
    expect(historyDateCaption('slot')).toBe('Scheduled');
    expect(historyDateCaption('flexible')).toBe('Date');
    expect(historyDateCaption('symptom')).toBe('Date');
    expect(historyDateCaption('timeline')).toBe('Date');
    expect(formatHistoryEventDate('slot', '2026-12-22', 'Morning')).toBe('22 December 2026 · Morning');
    expect(formatHistoryEventDate('slot', '2026-12-22', 'Night', '9:00 pm')).toBe(
      '22 December 2026 · Night · 9:00 pm'
    );
    expect(formatHistoryEventDate('flexible', '2026-12-22', 'Flexible')).toBe('22 December 2026');
    expect(formatHistoryEventDate('symptom', '2026-04-24', null)).toBe('24 April 2026');
    expect(formatHistoryEventDate('timeline', '2026-04-24', null)).toBe('24 April 2026');
  });

  it('shows a recording time only when a genuine timestamp exists', () => {
    expect(recordingTimeLabel(null)).toBe('No recording time');
    expect(recordingTimeLabel('')).toBe('No recording time');
    expect(recordingTimeLabel('2026-12-22T08:05:00')).toMatch(/8:05/);
    expect(recordingTimeLabel('2026-12-22T08:05:00')).toContain('22 December 2026');
  });

  it('keeps card supporting text to information not already shown on the card', () => {
    expect(
      historyCardSupportingText({
        kind: 'slot',
        variant: 'slot_taken',
        notTakenReason: null,
        notes: null,
        detail: 'Night · Marked taken',
      })
    ).toBeNull();
    expect(
      historyCardSupportingText({
        kind: 'slot',
        variant: 'slot_not_taken',
        notTakenReason: 'Asleep',
        notes: null,
        detail: 'Night · Marked not taken · Asleep',
      })
    ).toBe('Reason: Asleep');
    expect(
      historyCardSupportingText({
        kind: 'timeline',
        variant: 'timeline_event',
        notTakenReason: null,
        notes: 'Slept poorly',
        detail: 'note · Notes: Slept poorly',
      })
    ).toBe('Slept poorly');
  });
});
