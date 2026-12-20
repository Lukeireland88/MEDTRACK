import { supabase } from '../lib/supabase';
import type { AddEventPayload } from '../components/AddEventModal';

export async function saveSeizureRecord({
  userId,
  payload,
  showError,
}: {
  userId: string;
  payload: {
    occurredAtIso: string;
    eventDate: string;
    durationSeconds: number;
    notes: string | null;
  };
  showError: (message: string) => void;
}): Promise<boolean> {
  try {
    const { error } = await supabase.from('symptom_events').insert({
      event_type: 'seizure',
      occurred_at: payload.occurredAtIso,
      event_date: payload.eventDate,
      duration_seconds: payload.durationSeconds,
      notes: payload.notes,
      user_id: userId,
    });
    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error logging seizure:', error);
    showError('Failed to save seizure log. Please try again.');
    throw error;
  }
}

export async function saveTimelineEventRecord({
  userId,
  payload,
  showError,
}: {
  userId: string;
  payload: AddEventPayload;
  showError: (message: string) => void;
}): Promise<boolean> {
  try {
    const { error } = await supabase.from('timeline_events').insert({
      event_type: payload.eventType,
      measurement_type: payload.measurementType,
      occurred_at: payload.occurredAtIso,
      event_date: payload.eventDate,
      title: payload.title,
      value_text: payload.valueText,
      notes: payload.notes,
      user_id: userId,
    });
    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error adding event:', error);
    showError('Failed to save event. Please try again.');
    throw error;
  }
}
