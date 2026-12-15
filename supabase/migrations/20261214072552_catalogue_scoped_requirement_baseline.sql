-- Catalogue-driven requirement sheets use the explicitly selected catalogue
-- set as their active review/baseline scope. Legacy fields and their values
-- remain stored, but cannot silently block or enter that baseline. Sheets that
-- have never selected a catalogue requirement retain the legacy 34-field flow.
CREATE OR REPLACE FUNCTION private.project_input_active_parameters(p_custom jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(p_custom, '[]'::jsonb)) AS item(value)
      WHERE COALESCE(item.value->>'label', '') ~ '^INT-[0-9]{4} · '
    ) THEN COALESCE(p_custom, '[]'::jsonb)
    ELSE private.project_input_template() || COALESCE(p_custom, '[]'::jsonb)
  END;
$$;
REVOKE ALL ON FUNCTION private.project_input_active_parameters(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_project_input_scope_version()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE membership record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'INPUT_ACCESS_DENIED'; END IF;
  SELECT * INTO membership FROM public.resolve_test_membership();
  IF membership.membership_id IS NULL OR membership.is_client THEN RAISE EXCEPTION 'INPUT_ACCESS_DENIED'; END IF;
  RETURN 'catalogue-v1';
END;
$$;
REVOKE ALL ON FUNCTION public.get_project_input_scope_version() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_project_input_scope_version() TO authenticated;

DO $migration$
DECLARE
  definition text;
  old_expression constant text := 'private.project_input_template() || s.custom_parameters';
  new_expression constant text := 'private.project_input_active_parameters(s.custom_parameters)';
  occurrences integer;
BEGIN
  definition := pg_get_functiondef('public.mutate_project_input_sheet(text,jsonb)'::regprocedure);
  occurrences := (length(definition) - length(replace(definition, old_expression, ''))) / length(old_expression);
  IF occurrences <> 4 THEN
    RAISE EXCEPTION 'CATALOGUE_SCOPE_INPUT_FUNCTION_PRECONDITION: expected 4 expressions, found %', occurrences;
  END IF;
  EXECUTE replace(definition, old_expression, new_expression);

  definition := pg_get_functiondef('public.mutate_customer_change_request(text,jsonb,uuid)'::regprocedure);
  occurrences := (length(definition) - length(replace(definition, old_expression, ''))) / length(old_expression);
  IF occurrences <> 3 THEN
    RAISE EXCEPTION 'CATALOGUE_SCOPE_CUSTOMER_CHANGE_FUNCTION_PRECONDITION: expected 3 expressions, found %', occurrences;
  END IF;
  EXECUTE replace(definition, old_expression, new_expression);
END
$migration$;
