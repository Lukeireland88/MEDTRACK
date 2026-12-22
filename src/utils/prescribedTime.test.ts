import { describe, expect, it } from 'vitest';
import {
  formatPrescribedTimeLabel,
  formatSessionListWithTimes,
  normalizePrescribedTime,
  prescribedTimeForSession,
} from './prescribedTime';

describe('prescribed time helpers', () => {
  it('normalises database and input times to HH:mm', () => {
    expect(normalizePrescribedTime('21:00:00')).toBe('21:00');
    expect(normalizePrescribedTime('8:05')).toBe('08:05');
    expect(normalizePrescribedTime('')).toBeNull();
    expect(normalizePrescribedTime('25:00')).toBeNull();
  });

  it('formats a stored time for display and ignores blanks', () => {
    expect(formatPrescribedTimeLabel('21:00:00')).toMatch(/9:00/);
    expect(formatPrescribedTimeLabel(null)).toBeNull();
  });

  it('reads the optional time for one session only', () => {
    expect(prescribedTimeForSession({ Night: '21:00:00', Morning: '' }, 'Night')).toBe('21:00');
    expect(prescribedTimeForSession({ Night: '21:00' }, 'Morning')).toBeNull();
  });

  it('adds optional times to a session list without inventing blanks', () => {
    expect(formatSessionListWithTimes(['Morning', 'Night'], { Night: '21:00' })).toMatch(
      /^Morning, Night .*9:00/
    );
    expect(formatSessionListWithTimes(['Morning'], {})).toBe('Morning');
  });
});
