import type { MedicationWithSlots } from '../types';
import { isDue, isPaused } from './scheduleUtils';

export type TrackerSectionId =
  | 'scheduled'
  | 'flexible'
  | 'not_due'
  | 'paused';

export type TrackerSection = {
  id: TrackerSectionId;
  title: string;
  medications: MedicationWithSlots[];
};

export const TRACKER_SECTION_ORDER: TrackerSectionId[] = [
  'scheduled',
  'flexible',
  'not_due',
  'paused',
];

export const TRACKER_SECTION_TITLES: Record<TrackerSectionId, string> = {
  scheduled: 'Scheduled',
  flexible: 'Flexible / as needed',
  not_due: 'Not due today',
  paused: 'Paused',
};

export function trackerSectionTitle(id: TrackerSectionId): string {
  return TRACKER_SECTION_TITLES[id];
}

export function sortByDisplayOrder(meds: MedicationWithSlots[]): MedicationWithSlots[] {
  return [...meds].sort((a, b) => {
    const ao = a.sort_order ?? 0;
    const bo = b.sort_order ?? 0;
    if (ao !== bo) return ao - bo;
    return a.name.localeCompare(b.name);
  });
}

export function trackerSectionForMedication(
  med: MedicationWithSlots,
  selectedDate: Date
): TrackerSectionId {
  if (isPaused(med, selectedDate)) return 'paused';
  if (!isDue(med, selectedDate)) return 'not_due';
  if (med.dosing_mode === 'flexible_daily') return 'flexible';
  return 'scheduled';
}

/** Group visible medications into tracker sections, preserving the incoming order within each section. */
export function groupTrackerMedications(args: {
  medications: MedicationWithSlots[];
  selectedDate: Date;
}): TrackerSection[] {
  const { medications, selectedDate } = args;
  const buckets: Record<TrackerSectionId, MedicationWithSlots[]> = {
    scheduled: [],
    flexible: [],
    not_due: [],
    paused: [],
  };

  medications.forEach((med) => {
    const section = trackerSectionForMedication(med, selectedDate);
    buckets[section].push(med);
  });

  return TRACKER_SECTION_ORDER.filter((id) => buckets[id].length > 0).map((id) => ({
    id,
    title: trackerSectionTitle(id),
    medications: buckets[id],
  }));
}

export function flattenTrackerSections(sections: TrackerSection[]): MedicationWithSlots[] {
  return sections.flatMap((section) => section.medications);
}
