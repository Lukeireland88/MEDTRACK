/*
  Evaluate auth.uid() once per statement, and index the remaining
  time-slot foreign keys used by dose lookups.
*/

DROP POLICY IF EXISTS "Users manage own medications" ON public.medications;
CREATE POLICY "Users manage own medications"
  ON public.medications FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own time_slots" ON public.time_slots;
CREATE POLICY "Users manage own time_slots"
  ON public.time_slots FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own symptom_events" ON public.symptom_events;
CREATE POLICY "Users manage own symptom_events"
  ON public.symptom_events FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own timeline_events" ON public.timeline_events;
CREATE POLICY "Users manage own timeline_events"
  ON public.timeline_events FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own user_settings" ON public.user_settings;
CREATE POLICY "Users manage own user_settings"
  ON public.user_settings FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own health_data_consent" ON public.health_data_consent;
CREATE POLICY "Users manage own health_data_consent"
  ON public.health_data_consent FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users manage own medication_slots" ON public.medication_slots;
CREATE POLICY "Users manage own medication_slots"
  ON public.medication_slots FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_slots.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_slots.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users manage own doses_taken" ON public.doses_taken;
CREATE POLICY "Users manage own doses_taken"
  ON public.doses_taken FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = doses_taken.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = doses_taken.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users manage own medication_logs" ON public.medication_logs;
CREATE POLICY "Users manage own medication_logs"
  ON public.medication_logs FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_logs.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_logs.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users manage own medication_dose_events" ON public.medication_dose_events;
CREATE POLICY "Users manage own medication_dose_events"
  ON public.medication_dose_events FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_dose_events.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_dose_events.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users manage own medication_course_periods" ON public.medication_course_periods;
CREATE POLICY "Users manage own medication_course_periods"
  ON public.medication_course_periods FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_course_periods.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_course_periods.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users manage own medication_pause_periods" ON public.medication_pause_periods;
CREATE POLICY "Users manage own medication_pause_periods"
  ON public.medication_pause_periods FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_pause_periods.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_pause_periods.medication_id
        AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE INDEX IF NOT EXISTS doses_taken_time_slot_id_idx
  ON public.doses_taken (time_slot_id);
CREATE INDEX IF NOT EXISTS medication_logs_time_slot_id_idx
  ON public.medication_logs (time_slot_id);
CREATE INDEX IF NOT EXISTS medication_slots_time_slot_id_idx
  ON public.medication_slots (time_slot_id);
