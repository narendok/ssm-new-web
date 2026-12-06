-- Create a project part and its Purchasing review atomically.
-- Internal shared-workspace writes retain their existing authorization and gates.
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
