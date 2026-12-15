-- The create-record path stores the selected lifecycle stage as `recordStage`
-- (and older records may use `stage_code`). The project exit guard previously
-- checked only `lifecycleStage` or the record's stage column, so an approved,
-- project-linked Stage evidence record was still rejected at the next gate.
-- Keep the existing approval and project-link checks; accept the stage fields
-- the portal actually writes.
DO $migration$
DECLARE
  definition text;
  old_predicate constant text := 'coalesce(r.fields->>''lifecycleStage'',r.stage)=previous';
  new_predicate constant text := 'coalesce(r.fields->>''recordStage'',r.fields->>''stage_code'',r.fields->>''lifecycleStage'',r.fields->>''hwStage'',r.stage)=previous';
BEGIN
  definition := pg_get_functiondef('private.require_binary_stage_exit()'::regprocedure);
  IF strpos(definition, old_predicate) = 0 THEN
    RAISE EXCEPTION 'STAGE_EVIDENCE_STAGE_BINDING_PATCH_PRECONDITION';
  END IF;
  EXECUTE replace(definition, old_predicate, new_predicate);
END
$migration$;
