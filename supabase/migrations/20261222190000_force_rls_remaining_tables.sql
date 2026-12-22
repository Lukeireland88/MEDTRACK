/*
  Force row level security on the remaining user-data tables.
  Owner-only policies stay unchanged. Account deletion is not rewritten.
*/

ALTER TABLE public.medications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.time_slots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.medication_slots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.doses_taken FORCE ROW LEVEL SECURITY;
ALTER TABLE public.medication_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.medication_dose_events FORCE ROW LEVEL SECURITY;
ALTER TABLE public.symptom_events FORCE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events FORCE ROW LEVEL SECURITY;
ALTER TABLE public.medication_course_periods FORCE ROW LEVEL SECURITY;
ALTER TABLE public.medication_pause_periods FORCE ROW LEVEL SECURITY;
