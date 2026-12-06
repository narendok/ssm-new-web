-- Service requests carry an accountable person by stable organization-member ID.
-- The display label is resolved on the server and scoped to the selected department.
CREATE FUNCTION private.expense_service_owner_snapshot(p_organization uuid, p_department uuid, p_member uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE selected_name text;
BEGIN
  IF p_member IS NULL THEN
    RAISE EXCEPTION 'SERVICE_OWNER_REQUIRED';
  END IF;

  SELECT m.display_name INTO selected_name
  FROM public.organization_members m
  WHERE m.id=p_member
    AND m.organization_id=p_organization
    AND m.active
    AND m.role<>'viewer'
    AND private.shared_test_member_department(m.id)=p_department;

  IF selected_name IS NULL THEN
    RAISE EXCEPTION 'SERVICE_OWNER_DEPARTMENT_MISMATCH';
  END IF;

  RETURN jsonb_build_object('serviceOwnerId',p_member,'serviceOwnerName',selected_name);
END $$;

REVOKE ALL ON FUNCTION private.expense_service_owner_snapshot(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.mutate_business_workspace(text,jsonb,uuid)'::regprocedure);
  marker constant text := $marker$THEN private.expense_service_snapshot(dept, data->>'serviceCatalogueId')$marker$;
  replacement constant text := $replacement$THEN private.expense_service_snapshot(dept, data->>'serviceCatalogueId')
      || private.expense_service_owner_snapshot(org, dept, NULLIF(data->>'serviceOwnerId','')::uuid)$replacement$;
BEGIN
  IF length(definition) - length(replace(definition, marker, '')) <> length(marker) THEN
    RAISE EXCEPTION 'EXPENSE_SERVICE_OWNER_PATCH_PRECONDITION';
  END IF;
  EXECUTE replace(definition, marker, replacement);
END $migration$;
