/*
  # Record and withdraw health-information consent

  Stores the time an account holder gave explicit consent to process the
  health information they choose to enter, and the time they later withdrew it.
  Existing medication names and records are not changed by this table.
*/

CREATE TABLE IF NOT EXISTS public.health_data_consent (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  consented_at timestamptz NOT NULL,
  withdrawn_at timestamptz,
  policy_version text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT health_data_consent_withdrawn_after_consent
    CHECK (withdrawn_at IS NULL OR withdrawn_at >= consented_at)
);

COMMENT ON TABLE public.health_data_consent IS
  'Per-account record of explicit consent to process health information entered in the app.';

ALTER TABLE public.health_data_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_data_consent FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.health_data_consent FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.health_data_consent TO authenticated;

DROP POLICY IF EXISTS "Users manage own health_data_consent" ON public.health_data_consent;
CREATE POLICY "Users manage own health_data_consent"
  ON health_data_consent FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION private.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.health_data_consent WHERE user_id = uid;
  DELETE FROM public.user_settings WHERE user_id = uid;
  DELETE FROM public.symptom_events WHERE user_id = uid;
  DELETE FROM public.timeline_events WHERE user_id = uid;
  DELETE FROM public.medications WHERE user_id = uid;
  DELETE FROM public.time_slots WHERE user_id = uid;

  DELETE FROM auth.users WHERE id = uid;
END;
$$;

REVOKE ALL ON FUNCTION private.delete_own_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.delete_own_account() TO authenticated;
