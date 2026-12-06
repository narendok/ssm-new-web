-- Keep soft-archived enquiry/project identity visible for an authorized saved
-- requirement sheet. This is display-only and does not make archived records
-- eligible in any create/edit picker.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.get_project_input_sheets()'::regprocedure);
  archived_filter constant text := 'AND r.archived_at IS NULL';
  status_field constant text := '''status'', r.status';
  archived_status_field constant text := '''status'', r.status, ''archived'', r.archived_at IS NOT NULL';
BEGIN
  IF length(definition) - length(replace(definition, archived_filter, ''))
       <> 2 * length(archived_filter)
     OR length(definition) - length(replace(definition, status_field, ''))
       <> 2 * length(status_field) THEN
    RAISE EXCEPTION 'PROJECT_INPUT_SOURCE_SUMMARY_PATCH_PRECONDITION';
  END IF;
  definition := replace(definition, archived_filter, '');
  definition := replace(definition, status_field, archived_status_field);
  EXECUTE definition;
END
$migration$;
