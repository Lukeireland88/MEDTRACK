import { describe, expect, it } from 'vitest';
import {
  shouldHoldRecordedMove,
  sameSlotDose,
  trackerDoseMoveTiming,
  TRACKER_DOSE_FADE_MS,
  TRACKER_DOSE_HOLD_MS,
  TRACKER_DOSE_REDUCED_HOLD_MS,
} from './trackerDoseHold';

describe('shouldHoldRecordedMove', () => {
  it('holds when a dose is first marked taken or not taken', () => {
    expect(shouldHoldRecordedMove(undefined, { taken: true, notTakenReason: null })).toBe(true);
    expect(
      shouldHoldRecordedMove(undefined, { taken: false, notTakenReason: 'Asleep' })
    ).toBe(true);
  });

  it('does not hold when undoing a recording or changing an already recorded dose', () => {
    expect(shouldHoldRecordedMove({ taken: true, notTakenReason: null }, undefined)).toBe(false);
    expect(
      shouldHoldRecordedMove(
        { taken: true, notTakenReason: null },
        { taken: false, notTakenReason: 'Away' }
      )
    ).toBe(false);
    expect(shouldHoldRecordedMove(undefined, undefined)).toBe(false);
  });
});

describe('sameSlotDose', () => {
  it('treats matching taken state and reason as the same recording', () => {
    expect(
      sameSlotDose(
        { taken: false, notTakenReason: 'Away' },
        { taken: false, notTakenReason: 'Away' }
      )
    ).toBe(true);
    expect(
      sameSlotDose(
        { taken: true, notTakenReason: null },
        { taken: false, notTakenReason: null }
      )
    ).toBe(false);
  });
});

describe('trackerDoseMoveTiming', () => {
  it('uses a shorter hold and no fade when reduced motion is preferred', () => {
    expect(trackerDoseMoveTiming(false)).toEqual({
      holdMs: TRACKER_DOSE_HOLD_MS,
      fadeMs: TRACKER_DOSE_FADE_MS,
      arriveMs: 240,
    });
    expect(trackerDoseMoveTiming(true)).toEqual({
      holdMs: TRACKER_DOSE_REDUCED_HOLD_MS,
      fadeMs: 0,
      arriveMs: 0,
    });
  });
});
