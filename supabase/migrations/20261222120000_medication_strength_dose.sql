/*
  # Optional structured medication details

  Adds nullable strength and prescribed dose fields.
  Existing medication names and notes are left unchanged.
*/

ALTER TABLE medications
  ADD COLUMN IF NOT EXISTS strength text;

ALTER TABLE medications
  ADD COLUMN IF NOT EXISTS prescribed_dose text;

COMMENT ON COLUMN medications.strength IS
  'Optional strength as entered by the user, e.g. 10 mg. Existing names are not parsed into this field.';

COMMENT ON COLUMN medications.prescribed_dose IS
  'Optional prescribed dose as entered by the user, e.g. 1 tablet. Existing notes are not parsed into this field.';
