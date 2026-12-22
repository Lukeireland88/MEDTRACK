/*
  # Optional prescribed time for a medication session

  Adds a nullable local clock time on each medication-session link.
  Existing links stay unchanged. This is not the session default tab hour.
*/

ALTER TABLE medication_slots
  ADD COLUMN IF NOT EXISTS prescribed_time time;

COMMENT ON COLUMN medication_slots.prescribed_time IS
  'Optional prescribed local time for this medication in this session, e.g. 21:00. Not used as the session default tab hour.';
