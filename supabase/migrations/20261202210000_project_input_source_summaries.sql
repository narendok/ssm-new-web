-- Keep saved requirement sheets self-describing when their canonical source
-- record is outside the Project Analysis coordination projection. The summary
-- is scoped to the same authorized sheet and organization; no record fields are
-- copied into the client response.
CREATE OR REPLACE FUNCTION public.get_project_input_sheets()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE a record;
BEGIN
  SELECT * INTO a FROM resolve_test_membership();
  IF auth.uid() IS NULL OR a.membership_id IS NULL OR a.is_client THEN
    RAISE EXCEPTION 'INPUT_ACCESS_DENIED';
  END IF;

  RETURN jsonb_build_object(
    'sheets', COALESCE((
      SELECT jsonb_agg(
        (CASE
          WHEN a.role = 'admin' OR a.department_code = 'FIN' THEN to_jsonb(s)
          ELSE jsonb_set(
            to_jsonb(s), '{department_estimates}',
            COALESCE((
              SELECT jsonb_object_agg(entry.key, entry.value)
              FROM jsonb_each(s.department_estimates) entry
              JOIN departments d ON d.organization_id = s.organization_id
                AND d.code = entry.key AND d.active
              WHERE private.can_manage_department_feasibility(
                a.organization_id, d.id, a.membership_id
              )
            ), '{}'::jsonb),
            true
          )
        END) || jsonb_build_object(
          'source_record', (
            SELECT jsonb_build_object(
              'id', r.id,
              'reference', r.reference,
              'title', r.title,
              'type', r.record_type,
              'status', r.status
            )
            FROM operational_records r
            WHERE r.id = s.source_record_id
              AND r.organization_id = s.organization_id
              AND r.archived_at IS NULL
          ),
          'project_record', (
            SELECT jsonb_build_object(
              'id', r.id,
              'reference', r.reference,
              'title', r.title,
              'type', r.record_type,
              'status', r.status
            )
            FROM operational_records r
            WHERE r.id = s.project_record_id
              AND r.organization_id = s.organization_id
              AND r.archived_at IS NULL
          )
        )
      )
      FROM project_input_sheets s
      WHERE s.organization_id = a.organization_id
        AND private.project_input_visible(s.id)
    ), '[]'::jsonb),
    'events', COALESCE((
      SELECT jsonb_agg(e) FROM (
        SELECT e.*, m.display_name AS actor_name
        FROM project_input_events e
        JOIN organization_members m ON m.id = e.actor_id
        WHERE private.project_input_visible(e.sheet_id)
        ORDER BY e.created_at DESC
        LIMIT 100
      ) e
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_project_input_sheets() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_project_input_sheets() TO authenticated;
