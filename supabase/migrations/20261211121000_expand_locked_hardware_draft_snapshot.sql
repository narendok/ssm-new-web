-- Full-catalogue hardware drafts can exceed the original generic snapshot cap.
-- The existing locked-baseline guard still validates project, source and revision.
DO $patch$
DECLARE
  definition text := pg_get_functiondef('public.register_controlled_document(jsonb,uuid)'::regprocedure);
  old constant text := $old$length((p_payload->'draftSnapshot')::text)>10000$old$;
  replacement constant text := $new$(
    CASE WHEN p_payload->'draftSnapshot'->>'templateType' IN ('HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE')
      AND jsonb_typeof(p_payload->'draftSnapshot'->'requirementBaseline')='object'
    THEN octet_length((p_payload->'draftSnapshot')::text)>8388608
    ELSE length((p_payload->'draftSnapshot')::text)>10000
    END
   )$new$;
BEGIN
  IF strpos(definition, 'DOCUMENT_REQUIREMENTS_BASELINE_NOT_LOCKED')=0 THEN
    RAISE EXCEPTION 'HARDWARE_DRAFT_SNAPSHOT_BASELINE_PRECONDITION';
  END IF;
  -- A dashboard deployment may precede the CLI migration ledger entry.
  IF strpos(definition, replacement)>0 THEN
    RETURN;
  END IF;
  IF strpos(definition, old)=0 THEN
    RAISE EXCEPTION 'HARDWARE_DRAFT_SNAPSHOT_BASELINE_PRECONDITION';
  END IF;
  EXECUTE replace(definition, old, replacement);
END
$patch$;
