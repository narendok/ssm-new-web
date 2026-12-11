-- Extend the existing locked-baseline allowance to internal intake templates.
DO $patch$
DECLARE
  definition text := pg_get_functiondef('public.register_controlled_document(jsonb,uuid)'::regprocedure);
  hardware constant text := $old$p_payload->'draftSnapshot'->>'templateType' IN ('HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE')$old$;
  supported constant text := $new$(
    p_payload->'draftSnapshot'->>'templateType' IN ('HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE')
    OR (p_payload->>'scope' = 'internal'
      AND p_payload->'draftSnapshot'->>'templateType' IN ('TECH-CRS','TECH-CLR','TECH-PRS','TECH-TRG','DVP-PLAN'))
  )$new$;
BEGIN
  IF strpos(definition, 'DOCUMENT_REQUIREMENTS_BASELINE_NOT_LOCKED') = 0 THEN
    RAISE EXCEPTION 'LIFECYCLE_INTAKE_BASELINE_PRECONDITION';
  END IF;
  IF strpos(definition, supported) > 0 THEN
    RETURN;
  END IF;
  IF (length(definition) - length(replace(definition, hardware, ''))) / length(hardware) <> 2 THEN
    RAISE EXCEPTION 'LIFECYCLE_INTAKE_SIZE_PRECONDITION';
  END IF;
  EXECUTE replace(definition, hardware, supported);
END
$patch$;
