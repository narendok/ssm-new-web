-- The portal stores a reviewed lifecycle stage as `recordStage`; older evidence
-- can use `stage_code` or `hwStage`. Keep the existing approval and project-id
-- checks in sync_pinned_lifecycle_work, but recognize these saved stage fields.
DO $migration$
DECLARE
  definition text;
  old_predicate constant text := 'coalesce(r.fields->>''lifecycleStage'',r.stage)=previous';
  new_predicate constant text := 'coalesce(r.fields->>''recordStage'',r.fields->>''stage_code'',r.fields->>''hwStage'',r.fields->>''lifecycleStage'',r.stage)=previous';
BEGIN
  definition := pg_get_functiondef('private.sync_pinned_lifecycle_work()'::regprocedure);
  IF strpos(definition, new_predicate) > 0 THEN
    RETURN;
  END IF;
  IF strpos(definition, old_predicate) = 0 THEN
    RAISE EXCEPTION 'STAGE_EVIDENCE_STAGE_BINDING_PATCH_PRECONDITION';
  END IF;
  EXECUTE replace(definition, old_predicate, new_predicate);
END
$migration$;
