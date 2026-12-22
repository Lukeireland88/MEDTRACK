import { describe, expect, it } from 'vitest';
import {
  OBSERVATION_ACTIONS,
  observationActionFromSearch,
  observationFormCopy,
  observationPresetForAction,
} from './observationActions';

describe('observation actions', () => {
  it('lists the observation landing cards in a stable order', () => {
    expect(OBSERVATION_ACTIONS.map((action) => action.label)).toEqual([
      'General note',
      'Seizure',
      'Blood pressure',
      'Pulse',
      'Oxygen saturation',
      'Temperature',
      'Pain score',
      'Alertness',
      'Healthcare visit',
      'Other measurement',
    ]);
  });

  it('opens the existing note form with the matching type or template', () => {
    expect(observationPresetForAction('note')).toEqual({
      eventType: 'note',
      measurementType: null,
      title: '',
    });
    expect(observationPresetForAction('bp')).toEqual({
      eventType: 'measurement',
      measurementType: 'bp',
      title: 'Blood pressure',
    });
    expect(observationPresetForAction('visit')).toEqual({
      eventType: 'visit',
      measurementType: null,
      title: 'Healthcare visit',
    });
    expect(observationPresetForAction('other')).toEqual({
      eventType: 'measurement',
      measurementType: null,
      title: 'Measurement',
    });
    expect(observationPresetForAction('seizure')).toBeNull();
  });

  it('falls back to a general note when the query is missing or unknown', () => {
    expect(observationActionFromSearch(null)).toBe('note');
    expect(observationActionFromSearch('unknown')).toBe('note');
    expect(observationActionFromSearch('seizure')).toBe('note');
    expect(observationActionFromSearch('spo2')).toBe('spo2');
  });

  it('uses a clear form title for each observation type', () => {
    expect(observationFormCopy('spo2').title).toBe('Oxygen saturation');
    expect(observationFormCopy('visit').title).toBe('Healthcare visit');
  });
});
