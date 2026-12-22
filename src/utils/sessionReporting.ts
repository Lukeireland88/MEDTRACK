import { toLocalDateKey } from './dateUtils';

/**
 * Sessions are named recording periods, not prescribed clock times.
 * `default_after_hour` only chooses which tracker tab opens first.
 * A reporting day is complete after local midnight. Until then, an unlogged
 * scheduled session stays Pending because the app cannot reliably say that
 * session has passed.
 */
export type UnloggedSessionStatus = 'pending' | 'not_recorded';

export function unloggedSessionStatus(
  doseDate: string,
  now: Date = new Date()
): UnloggedSessionStatus {
  return doseDate < toLocalDateKey(now) ? 'not_recorded' : 'pending';
}

export function unloggedSessionLabel(status: UnloggedSessionStatus): string {
  return status === 'pending' ? 'Pending' : 'Not recorded';
}

export function unloggedSessionHistoryVariant(
  status: UnloggedSessionStatus
): 'slot_pending' | 'slot_unrecorded' {
  return status === 'pending' ? 'slot_pending' : 'slot_unrecorded';
}
