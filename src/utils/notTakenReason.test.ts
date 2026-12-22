import { describe, expect, it } from 'vitest';
import { buildNotTakenReason, parseNotTakenReason } from './notTakenReason';

describe('not taken reasons', () => {
  it('starts with no selection for a new entry', () => {
    expect(parseNotTakenReason(null)).toEqual({ preset: null, otherDetail: '' });
    expect(buildNotTakenReason(null, '')).toBeNull();
  });

  it('restores a previously recorded preset', () => {
    expect(parseNotTakenReason('Asleep')).toEqual({ preset: 'Asleep', otherDetail: '' });
    expect(buildNotTakenReason('Asleep', '')).toBe('Asleep');
  });

  it('restores Other details and requires them before saving', () => {
    expect(parseNotTakenReason('Other: Left at home')).toEqual({
      preset: 'Other',
      otherDetail: 'Left at home',
    });
    expect(buildNotTakenReason('Other', '  ')).toBeNull();
    expect(buildNotTakenReason('Other', 'Left at home')).toBe('Other: Left at home');
  });

  it('treats an unrecognised saved reason as Other', () => {
    expect(parseNotTakenReason('Felt dizzy')).toEqual({
      preset: 'Other',
      otherDetail: 'Felt dizzy',
    });
  });
});
