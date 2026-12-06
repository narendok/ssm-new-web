-- Extend the existing authenticated, display-only archived-project lookup to
-- cover projects referenced by business requests visible to the caller.
-- This returns no archived project rows in the selectable `records` list.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.get_shared_test_workspace()'::regprocedure);
  marker constant text := $marker$AND EXISTS (
       SELECT 1 FROM operational_records linked
       WHERE linked.organization_id=a.organization_id AND linked.archived_at IS NULL
         AND private.shared_test_record_visible(linked.id)
         AND (
           linked.fields->>'projectId'=p.id::text OR linked.fields->>'project_id'=p.id::text
           OR linked.fields->>'linkedProjectId'=p.id::text OR linked.fields->>'project'=p.id::text
           OR linked.fields->>'projectCode'=p.reference OR linked.fields->>'project_code'=p.reference
           OR linked.fields->>'projectReference'=p.reference
         )
     )$marker$;
  replacement constant text := $replacement$AND (
       EXISTS (
         SELECT 1 FROM operational_records linked
         WHERE linked.organization_id=a.organization_id AND linked.archived_at IS NULL
           AND private.shared_test_record_visible(linked.id)
           AND (
             linked.fields->>'projectId'=p.id::text OR linked.fields->>'project_id'=p.id::text
             OR linked.fields->>'linkedProjectId'=p.id::text OR linked.fields->>'project'=p.id::text
             OR linked.fields->>'projectCode'=p.reference OR linked.fields->>'project_code'=p.reference
             OR linked.fields->>'projectReference'=p.reference
           )
       )
       OR EXISTS (
         SELECT 1 FROM business_items linked
         WHERE linked.organization_id=a.organization_id
           AND linked.project_id=p.id
           AND private.business_visible(linked,to_jsonb(a))
       )
     )$replacement$;
BEGIN
  IF length(definition) - length(replace(definition, marker, '')) <> length(marker) THEN
    RAISE EXCEPTION 'ARCHIVED_PROJECT_REQUEST_CONTEXT_PATCH_PRECONDITION';
  END IF;
  EXECUTE replace(definition, marker, replacement);
END
$migration$;

REVOKE ALL ON FUNCTION public.get_shared_test_workspace() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_test_workspace() TO authenticated;
