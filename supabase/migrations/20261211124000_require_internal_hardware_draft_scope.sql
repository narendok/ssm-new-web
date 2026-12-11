-- Keep generated engineering and intake snapshots within internal project access.
DO $patch$
DECLARE
  definition text := pg_get_functiondef('public.register_controlled_document(jsonb,uuid)'::regprocedure);
  scope_assignment constant text := $old$scope:=p_payload->>'scope';$old$;
  guarded_scope constant text := $new$scope:=p_payload->>'scope';
 IF scope IS DISTINCT FROM 'internal'
   AND upper(btrim(p_payload->'draftSnapshot'->>'templateType')) IN (
     'HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE',
     'TECH-CRS','TECH-CLR','TECH-PRS','TECH-TRG','DVP-PLAN'
   ) THEN
   RAISE EXCEPTION 'DOCUMENT_DRAFT_REQUIRES_INTERNAL_PROJECT';
 END IF;$new$;
BEGIN
  IF strpos(definition, guarded_scope) > 0 THEN
    RETURN;
  END IF;
  IF length(definition) - length(replace(definition, scope_assignment, '')) <> length(scope_assignment) THEN
    RAISE EXCEPTION 'INTERNAL_DRAFT_SCOPE_PATCH_PRECONDITION';
  END IF;
  EXECUTE replace(definition, scope_assignment, guarded_scope);
END
$patch$;
