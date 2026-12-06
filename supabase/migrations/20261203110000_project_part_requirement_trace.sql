-- Bind every new Purchasing part request to the exact approved customer
-- requirement revision and parameter it is intended to satisfy.
CREATE OR REPLACE FUNCTION public.create_project_part_request(p_payload jsonb, p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  member record;
  organization uuid;
  purchasing_department uuid;
  created jsonb;
  response jsonb;
  request_hash text;
  replay record;
  create_request_id uuid;
  approval_request_id uuid;
  part_id uuid;
  project_id uuid;
  requirement_source_record_id uuid;
  requirement_sheet_id uuid;
  requirement_revision integer;
  requirement_version integer;
  requirement_parameter_id text;
  requirement_value text;
  requirement_sheet public.project_input_sheets%ROWTYPE;
  requirement_value_row jsonb;
BEGIN
  SELECT * INTO member FROM public.resolve_test_membership();
  IF auth.uid() IS NULL OR member.membership_id IS NULL OR member.is_client
     OR (member.role <> 'admin' AND member.department_code NOT IN ('EHW','FW','SW','MECH','PUR','RND')) THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUEST_DENIED';
  END IF;
  IF p_request_id IS NULL OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object'
     OR octet_length(p_payload::text) > 65536 THEN
    RAISE EXCEPTION 'INVALID_PROJECT_PART_REQUEST';
  END IF;
  IF p_payload->>'record_type' IS DISTINCT FROM 'Part'
     OR NULLIF(trim(p_payload->>'project_id'), '') IS NULL
     OR NULLIF(trim(p_payload->>'department_id'), '') IS NULL
     OR NULLIF(trim(p_payload->>'reference'), '') IS NULL
     OR NULLIF(trim(p_payload->>'title'), '') IS NULL
     OR jsonb_typeof(p_payload->'fields') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUEST_FIELDS_REQUIRED';
  END IF;

  organization := member.organization_id;
  PERFORM pg_advisory_xact_lock(hashtextextended(organization::text, 0));
  request_hash := encode(sha256(convert_to('project_part_request:' || p_payload::text, 'UTF8')), 'hex');
  SELECT * INTO replay FROM private.shared_test_requests
   WHERE organization_id = organization AND actor_id = auth.uid() AND request_id = p_request_id;
  IF FOUND THEN
    IF replay.request_hash <> request_hash THEN RAISE EXCEPTION 'REQUEST_ID_REUSED'; END IF;
    RETURN replay.response;
  END IF;

  BEGIN
    project_id := NULLIF(trim(p_payload->>'project_id'), '')::uuid;
    requirement_sheet_id := NULLIF(trim(p_payload->'fields'->>'customerRequirementSheetId'), '')::uuid;
    requirement_source_record_id := NULLIF(trim(p_payload->'fields'->>'customerRequirementSourceRecordId'), '')::uuid;
    requirement_revision := NULLIF(trim(p_payload->'fields'->>'customerRequirementRevision'), '')::integer;
    requirement_version := NULLIF(trim(p_payload->'fields'->>'customerRequirementVersion'), '')::integer;
  EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUIREMENT_LINK_INVALID';
  END;
  requirement_parameter_id := NULLIF(trim(p_payload->'fields'->>'customerRequirementParameterId'), '');
  requirement_value := NULLIF(trim(p_payload->'fields'->>'customerRequirementValue'), '');
  IF project_id IS NULL OR requirement_sheet_id IS NULL OR requirement_source_record_id IS NULL
     OR requirement_revision IS NULL OR requirement_revision < 1
     OR requirement_version IS NULL OR requirement_version < 1
     OR requirement_parameter_id IS NULL
     OR NULLIF(trim(p_payload->'fields'->>'customerRequirementLabel'), '') IS NULL
     OR requirement_value IS NULL
     OR p_payload->'fields'->>'projectId' IS DISTINCT FROM project_id::text THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUIREMENT_LINK_REQUIRED';
  END IF;

  SELECT * INTO requirement_sheet
  FROM public.project_input_sheets AS sheet
  WHERE sheet.id = requirement_sheet_id
    AND sheet.organization_id = organization
    AND sheet.project_record_id = project_id
    AND sheet.source_record_id = requirement_source_record_id
    AND sheet.revision = requirement_revision
    AND sheet.version = requirement_version
    AND sheet.scope = p_payload->'fields'->>'customerRequirementScope'
    AND sheet.status = 'Approved';
  IF NOT FOUND THEN RAISE EXCEPTION 'PROJECT_PART_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED'; END IF;

  requirement_value_row := requirement_sheet.parameter_values->requirement_parameter_id;
  IF jsonb_typeof(requirement_value_row) IS DISTINCT FROM 'object'
     OR NULLIF(trim(requirement_value_row->>'finalValue'), '') IS NULL
     OR requirement_value_row->>'finalValue' IS DISTINCT FROM requirement_value THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUIREMENT_VALUE_MISMATCH';
  END IF;
  IF lower(COALESCE(requirement_value_row->>'required', 'true')) = 'false' THEN
    RAISE EXCEPTION 'PROJECT_PART_REQUIREMENT_NOT_REQUIRED';
  END IF;

  SELECT id INTO purchasing_department FROM public.departments
   WHERE organization_id = organization AND code = 'PUR' AND active;
  IF purchasing_department IS NULL THEN RAISE EXCEPTION 'PURCHASING_DEPARTMENT_REQUIRED'; END IF;

  -- Derive stable sub-request ids so the nested RPCs are idempotent too.
  create_request_id := (substr(md5(p_request_id::text || ':create-part'),1,8) || '-' ||
    substr(md5(p_request_id::text || ':create-part'),9,4) || '-' ||
    substr(md5(p_request_id::text || ':create-part'),13,4) || '-' ||
    substr(md5(p_request_id::text || ':create-part'),17,4) || '-' ||
    substr(md5(p_request_id::text || ':create-part'),21,12))::uuid;
  approval_request_id := (substr(md5(p_request_id::text || ':purchasing-review'),1,8) || '-' ||
    substr(md5(p_request_id::text || ':purchasing-review'),9,4) || '-' ||
    substr(md5(p_request_id::text || ':purchasing-review'),13,4) || '-' ||
    substr(md5(p_request_id::text || ':purchasing-review'),17,4) || '-' ||
    substr(md5(p_request_id::text || ':purchasing-review'),21,12))::uuid;

  created := public.mutate_shared_test_workspace(
    'create_record', p_payload, create_request_id
  );
  part_id := NULLIF(created->>'id', '')::uuid;
  IF part_id IS NULL THEN RAISE EXCEPTION 'PROJECT_PART_CREATE_UNCONFIRMED'; END IF;
  PERFORM public.mutate_shared_test_workspace(
    'request_approval',
    jsonb_build_object('record_id', part_id, 'reviewer_department_id', purchasing_department),
    approval_request_id
  );

  response := jsonb_build_object('id', part_id, 'reference', p_payload->>'reference',
    'reviewerDepartmentId', purchasing_department, 'status', 'pending_purchasing_review');
  INSERT INTO private.shared_test_requests(organization_id, actor_id, request_id, request_hash, response)
  VALUES (organization, auth.uid(), p_request_id, request_hash, response);
  RETURN response;
END;
$$;

REVOKE ALL ON FUNCTION public.create_project_part_request(jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_project_part_request(jsonb, uuid) TO authenticated;
