export type ObservationActionId =
  | 'note'
  | 'seizure'
  | 'bp'
  | 'pulse'
  | 'spo2'
  | 'temp'
  | 'pain_score'
  | 'alertness'
  | 'visit'
  | 'other';

export type ObservationFormPreset = {
  eventType: 'note' | 'measurement' | 'visit';
  measurementType: string | null;
  title: string;
};

export type ObservationAction = {
  id: ObservationActionId;
  label: string;
  href: string;
};

export const OBSERVATION_ACTIONS: ObservationAction[] = [
  { id: 'note', label: 'General note', href: '/observe/note' },
  { id: 'seizure', label: 'Seizure', href: '/observe/seizure' },
  { id: 'bp', label: 'Blood pressure', href: '/observe/note?kind=bp' },
  { id: 'pulse', label: 'Pulse', href: '/observe/note?kind=pulse' },
  { id: 'spo2', label: 'Oxygen saturation', href: '/observe/note?kind=spo2' },
  { id: 'temp', label: 'Temperature', href: '/observe/note?kind=temp' },
  { id: 'pain_score', label: 'Pain score', href: '/observe/note?kind=pain_score' },
  { id: 'alertness', label: 'Alertness', href: '/observe/note?kind=alertness' },
  { id: 'visit', label: 'Healthcare visit', href: '/observe/note?kind=visit' },
  { id: 'other', label: 'Other measurement', href: '/observe/note?kind=other' },
];

const PRESETS: Record<Exclude<ObservationActionId, 'seizure'>, ObservationFormPreset> = {
  note: { eventType: 'note', measurementType: null, title: '' },
  bp: { eventType: 'measurement', measurementType: 'bp', title: 'Blood pressure' },
  pulse: { eventType: 'measurement', measurementType: 'pulse', title: 'Pulse' },
  spo2: { eventType: 'measurement', measurementType: 'spo2', title: 'SpO₂' },
  temp: { eventType: 'measurement', measurementType: 'temp', title: 'Temperature' },
  pain_score: { eventType: 'measurement', measurementType: 'pain_score', title: 'Pain score' },
  alertness: { eventType: 'measurement', measurementType: 'alertness', title: 'Alertness' },
  visit: { eventType: 'visit', measurementType: null, title: 'Healthcare visit' },
  other: { eventType: 'measurement', measurementType: null, title: 'Measurement' },
};

export function isObservationActionId(value: string | null | undefined): value is ObservationActionId {
  return OBSERVATION_ACTIONS.some((action) => action.id === value);
}

export function observationActionById(id: ObservationActionId): ObservationAction {
  return OBSERVATION_ACTIONS.find((action) => action.id === id) ?? OBSERVATION_ACTIONS[0];
}

export function observationPresetForAction(
  id: ObservationActionId
): ObservationFormPreset | null {
  if (id === 'seizure') return null;
  return PRESETS[id];
}

export function observationActionFromSearch(kind: string | null): ObservationActionId {
  if (kind && isObservationActionId(kind) && kind !== 'seizure') return kind;
  return 'note';
}

export function observationFormCopy(id: ObservationActionId): {
  title: string;
  description: string;
} {
  switch (id) {
    case 'note':
      return {
        title: 'General note',
        description: 'Record a timestamped note.',
      };
    case 'visit':
      return {
        title: 'Healthcare visit',
        description: 'Record a visit, with the time and any notes.',
      };
    case 'other':
      return {
        title: 'Other measurement',
        description: 'Record a measurement that is not listed separately.',
      };
    case 'seizure':
      return {
        title: 'Log seizure',
        description: 'Record when it happened and how long it lasted.',
      };
    default:
      return {
        title: observationActionById(id).label,
        description: `Record a ${observationActionById(id).label.toLowerCase()} reading.`,
      };
  }
}
