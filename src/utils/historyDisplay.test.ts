import { describe, expect, it } from 'vitest';
import {
  formatScheduledDate,
  formatScheduledSession,
  recordingTimeLabel,
} from './historyDisplay';

describe('history display labels', () => {
  it('formats the scheduled date without a fabricated clock time', () => {
    expect(formatScheduledDate('2026-12-22')).toBe('22 December 2026');
    expect(formatScheduledSession('2026-12-22', 'Morning')).toBe('22 December 2026 · Morning');
  });

  it('shows a recording time only when a genuine timestamp exists', () => {
    expect(recordingTimeLabel(null)).toBe('No recording time');
    expect(recordingTimeLabel('')).toBe('No recording time');
    expect(recordingTimeLabel('2026-12-22T08:05:00')).toMatch(/8:05/);
  });
});
