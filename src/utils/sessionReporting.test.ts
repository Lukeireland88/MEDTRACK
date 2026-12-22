import { describe, expect, it } from 'vitest';
import {
  unloggedSessionHistoryVariant,
  unloggedSessionLabel,
  unloggedSessionStatus,
} from './sessionReporting';

describe('unloggedSessionStatus', () => {
  const now = new Date(2026, 11, 22, 9, 15, 0);

  it('treats today and future dates as pending because the reporting day has not ended', () => {
    expect(unloggedSessionStatus('2026-12-22', now)).toBe('pending');
    expect(unloggedSessionStatus('2026-12-23', now)).toBe('pending');
  });

  it('treats a past local date as not recorded', () => {
    expect(unloggedSessionStatus('2026-12-21', now)).toBe('not_recorded');
  });

  it('does not use a session default opening hour as a prescribed time', () => {
    const lateEvening = new Date(2026, 11, 22, 23, 50, 0);
    expect(unloggedSessionStatus('2026-12-22', lateEvening)).toBe('pending');
  });

  it('maps labels and history variants consistently', () => {
    expect(unloggedSessionLabel('pending')).toBe('Pending');
    expect(unloggedSessionLabel('not_recorded')).toBe('Not recorded');
    expect(unloggedSessionHistoryVariant('pending')).toBe('slot_pending');
    expect(unloggedSessionHistoryVariant('not_recorded')).toBe('slot_unrecorded');
  });
});
