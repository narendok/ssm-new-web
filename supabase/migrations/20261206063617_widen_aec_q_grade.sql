-- Preserve the full AEC-Q grade label used by the existing core-schema seed.
-- The earlier VARCHAR(20) limit rejected the default value on fresh installs.
ALTER TABLE public.pmss_specs
  ALTER COLUMN aec_q_grade TYPE VARCHAR(40);
