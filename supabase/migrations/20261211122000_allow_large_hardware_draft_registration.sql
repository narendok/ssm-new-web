-- Keep the existing envelope cap for all non-snapshot data and ordinary drafts.
DO $patch$
DECLARE
  definition text := pg_get_functiondef('public.register_controlled_document(jsonb,uuid)'::regprocedure);
  old constant text := $old$octet_length(p_payload::text)>16384$old$;
  replacement constant text := $new$(CASE
    WHEN p_payload->'draftSnapshot'->>'templateType' IN ('HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE')
      AND jsonb_typeof(p_payload->'draftSnapshot'->'requirementBaseline')='object'
    THEN octet_length((p_payload-'draftSnapshot')::text)>16384
      OR octet_length((p_payload->'draftSnapshot')::text)>8388608
    ELSE octet_length(p_payload::text)>16384
  END)$new$;
BEGIN
  IF strpos(definition, 'DOCUMENT_REQUIREMENTS_BASELINE_NOT_LOCKED')=0 THEN
    RAISE EXCEPTION 'HARDWARE_DRAFT_REGISTRATION_BASELINE_PRECONDITION';
  END IF;
  IF strpos(definition, replacement)>0 THEN
    RETURN;
  END IF;
  IF strpos(definition, old)=0 THEN
    RAISE EXCEPTION 'HARDWARE_DRAFT_REGISTRATION_LIMIT_PRECONDITION';
  END IF;
  EXECUTE replace(definition, old, replacement);
END
$patch$;
