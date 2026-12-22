import type { MedicationWithSlots, SlotDoseState } from '../types';
import { isDue, isPaused } from './scheduleUtils';

export type TrackerSectionId =
  | 'awaiting'
  | 'recorded'
  | 'flexible'
  | 'not_due'
  | 'paused';

export type TrackerSection = {
  id: TrackerSectionId;
  title: string;
  medications: MedicationWithSlots[];
};

export const TRACKER_SECTION_ORDER: TrackerSectionId[] = [
  'awaiting',
  'recorded',
  'flexible',
  'not_due',
  'paused',
];

export const TRACKER_SECTION_TITLES: Record<TrackerSectionId, string> = {
  awaiting: 'Awaiting recording',
  recorded: 'Recorded',
  flexible: 'Flexible / as needed',
  not_due: 'Not due today',
  paused: 'Paused',
};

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
  selectedDate: Date,
  slotDose: SlotDoseState | undefined
): TrackerSectionId {
  if (isPaused(med, selectedDate)) return 'paused';
  if (!isDue(med, selectedDate)) return 'not_due';
  if (med.dosing_mode === 'flexible_daily') return 'flexible';
  if (slotDose === undefined) return 'awaiting';
  return 'recorded';
}

/** Group visible medications into tracker sections, preserving the incoming order within each section. */
export function groupTrackerMedications(args: {
  medications: MedicationWithSlots[];
  selectedDate: Date;
  slotDoseByMedId: Record<string, SlotDoseState>;
}): TrackerSection[] {
  const { medications, selectedDate, slotDoseByMedId } = args;
  const buckets: Record<TrackerSectionId, MedicationWithSlots[]> = {
    awaiting: [],
    recorded: [],
    flexible: [],
    not_due: [],
    paused: [],
  };

  medications.forEach((med) => {
    const section = trackerSectionForMedication(med, selectedDate, slotDoseByMedId[med.id]);
    buckets[section].push(med);
  });

  return TRACKER_SECTION_ORDER.filter((id) => buckets[id].length > 0).map((id) => ({
    id,
    title: TRACKER_SECTION_TITLES[id],
    medications: buckets[id],
  }));
}

export function flattenTrackerSections(sections: TrackerSection[]): MedicationWithSlots[] {
  return sections.flatMap((section) => section.medications);
}
