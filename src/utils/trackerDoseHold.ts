import type { SlotDoseState } from '../types';

export const TRACKER_DOSE_HOLD_MS = 900;
export const TRACKER_DOSE_FADE_MS = 200;
export const TRACKER_DOSE_ARRIVE_MS = 240;
export const TRACKER_DOSE_REDUCED_HOLD_MS = 400;

export function trackerDoseMoveTiming(reducedMotion: boolean): {
  holdMs: number;
  fadeMs: number;
  arriveMs: number;
} {
  if (reducedMotion) {
    return { holdMs: TRACKER_DOSE_REDUCED_HOLD_MS, fadeMs: 0, arriveMs: 0 };
  }
  return {
    holdMs: TRACKER_DOSE_HOLD_MS,
    fadeMs: TRACKER_DOSE_FADE_MS,
    arriveMs: TRACKER_DOSE_ARRIVE_MS,
  };
}

export function sameSlotDose(
  a: SlotDoseState | undefined,
  b: SlotDoseState | undefined
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.taken === b.taken && (a.notTakenReason ?? null) === (b.notTakenReason ?? null);
}

/** Hold the row in Awaiting when a dose is first recorded, so the new status can be seen. */
export function shouldHoldRecordedMove(
  previous: SlotDoseState | undefined,
  next: SlotDoseState | undefined
): boolean {
  return previous === undefined && next !== undefined;
}
