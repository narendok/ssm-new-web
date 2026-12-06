-- BOMs are working engineering drafts. Purchasing approves/costs requested
-- Parts individually; only a completed project can release a BOM baseline.
CREATE OR REPLACE FUNCTION private.assert_project_bom_release_ready(p_bom public.operational_records)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  project_record public.operational_records%ROWTYPE;
  project_id uuid;
  track text;
  completed jsonb;
  omitted jsonb;
  baseline jsonb;
  missing_stage text;
  line jsonb;
  part_id uuid;
  quantity numeric;
  part_record public.operational_records%ROWTYPE;
BEGIN
  BEGIN
    project_id := COALESCE(NULLIF(p_bom.fields->>'projectId',''), NULLIF(p_bom.fields->>'project_id',''), NULLIF(p_bom.project_id::text,''))::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'BOM_PROJECT_LINK_INVALID';
  END;
  IF project_id IS NULL THEN RAISE EXCEPTION 'BOM_PROJECT_REQUIRED'; END IF;
  SELECT * INTO project_record FROM public.operational_records r
    WHERE r.id=project_id AND r.organization_id=p_bom.organization_id
      AND r.record_type='Project' AND r.archived_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BOM_PROJECT_NOT_FOUND'; END IF;
  track := lower(replace(COALESCE(NULLIF(project_record.fields->>'track',''), NULLIF(project_record.fields->>'projectTrack','')),'-','_'));
  track := CASE track WHEN 'turnkey' THEN 'hardware_firmware_software'
    WHEN 'software' THEN 'software_only' WHEN 'firmware' THEN 'firmware_only'
    WHEN 'hardware' THEN 'hardware_only' WHEN 'readymade' THEN 'ready_made'
    WHEN 'catalog' THEN 'ready_made' ELSE track END;
  IF track IS NULL THEN RAISE EXCEPTION 'PROJECT_LIFECYCLE_TRACK_REQUIRED'; END IF;
  completed := COALESCE(project_record.fields->'completedStages', project_record.fields->'completed_stages', '[]'::jsonb);
  omitted := COALESCE(project_record.fields->'omittedStages','{}'::jsonb);
  IF jsonb_typeof(completed)<>'array' OR jsonb_typeof(omitted)<>'object' THEN
    RAISE EXCEPTION 'PROJECT_LIFECYCLE_STATE_INVALID';
  END IF;
  IF NULLIF(project_record.fields->>'lifecycleBaseline','') IS NOT NULL THEN
    BEGIN baseline := (project_record.fields->>'lifecycleBaseline')::jsonb;
    EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'PROJECT_LIFECYCLE_BASELINE_INVALID'; END;
  END IF;
  IF baseline IS NOT NULL AND jsonb_typeof(baseline->'stages')='array' THEN
    SELECT stage->>'code' INTO missing_stage
    FROM jsonb_array_elements(baseline->'stages') WITH ORDINALITY AS item(stage,ordinality)
    WHERE NULLIF(stage->>'code','') IS NOT NULL
      AND NOT (omitted ? (stage->>'code'))
      AND (stage->>'code' !~ '^C[0-9]' OR project_record.fields->>'certificationRequired'='true')
      AND public.is_stage_applicable_to_track(stage->>'code',track)
      AND NOT (completed ? (stage->>'code'))
    ORDER BY item.ordinality LIMIT 1;
  ELSE
    SELECT template.stage_code INTO missing_stage
    FROM public.canonical_stage_templates template
    WHERE public.is_stage_applicable_to_track(template.stage_code,track)
      AND (template.stage_code !~ '^C[0-9]' OR project_record.fields->>'certificationRequired'='true')
      AND NOT (omitted ? template.stage_code)
      AND NOT (completed ? template.stage_code)
    ORDER BY template.stage_code LIMIT 1;
  END IF;
  IF missing_stage IS NOT NULL THEN RAISE EXCEPTION 'PROJECT_NOT_COMPLETE: %',missing_stage; END IF;
  IF EXISTS (SELECT 1 FROM public.tasks task WHERE task.record_id=project_record.id
    AND lower(task.status) NOT IN ('complete','completed','done','cancelled','canceled')) THEN
    RAISE EXCEPTION 'PROJECT_TASKS_REMAIN_OPEN';
  END IF;

  IF jsonb_typeof(p_bom.fields->'inventoryLines') IS DISTINCT FROM 'array'
    OR jsonb_array_length(p_bom.fields->'inventoryLines')=0
    OR jsonb_array_length(p_bom.fields->'inventoryLines')>500 THEN
    RAISE EXCEPTION 'BOM_INVENTORY_LINES_REQUIRED';
  END IF;
  FOR line IN SELECT value FROM jsonb_array_elements(p_bom.fields->'inventoryLines') AS row(value)
  LOOP
    BEGIN
      part_id := NULLIF(line->>'partId','')::uuid;
      quantity := NULLIF(line->>'quantityPerUnit','')::numeric;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'BOM_LINE_INVALID';
    END;
    IF part_id IS NULL OR quantity IS NULL OR quantity<=0 OR quantity>1000000 THEN
      RAISE EXCEPTION 'BOM_LINE_INVALID';
    END IF;
    SELECT * INTO part_record FROM public.operational_records part
      WHERE part.id=part_id AND part.organization_id=p_bom.organization_id
        AND part.record_type='Part' AND part.archived_at IS NULL FOR SHARE;
    IF NOT FOUND OR part_record.status::text NOT IN ('approved','released')
      OR part_record.fields->>'procurementReviewStatus'<>'approved'
      OR part_record.fields->>'costingStatus'<>'complete' THEN
      RAISE EXCEPTION 'BOM_PART_NOT_PURCHASING_APPROVED';
    END IF;
  END LOOP;
END
$function$;
REVOKE ALL ON FUNCTION private.assert_project_bom_release_ready(public.operational_records) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.guard_shared_bom_release()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.record_type<>'BOM' OR (NEW.status::text<>'released' AND COALESCE(NEW.fields->>'bomLifecycleState','')<>'released') THEN
    RETURN NEW;
  END IF;
  IF OLD.status::text='released' OR OLD.fields->>'bomLifecycleState'='released' THEN RETURN NEW; END IF;
  PERFORM private.assert_project_bom_release_ready(NEW);
  NEW.status := 'released'::public.portal_record_status;
  NEW.fields := NEW.fields || pg_catalog.jsonb_build_object(
    'bomLifecycleState','released','releasedAt',pg_catalog.clock_timestamp(), 'releaseStatus','Released'
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_shared_bom_release() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.release_shared_project_bom(
  p_record_id uuid,
  p_expected_updated_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor record;
  bom public.operational_records%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF actor.membership_id IS NULL OR actor.is_client OR actor.role='viewer'
    OR NOT private.is_shared_test_org(actor.organization_id) THEN RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED'; END IF;
  SELECT * INTO bom FROM public.operational_records r
    WHERE r.id=p_record_id AND r.organization_id=actor.organization_id
      AND r.record_type='BOM' AND r.archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BOM_NOT_FOUND'; END IF;
  IF p_expected_updated_at IS NULL OR bom.updated_at IS DISTINCT FROM p_expected_updated_at THEN RAISE EXCEPTION 'STALE_WRITE'; END IF;
  IF COALESCE(bom.fields->>'bomLifecycleState','')='released' THEN RAISE EXCEPTION 'BOM_ALREADY_RELEASED'; END IF;
  IF actor.role<>'admin' AND (
    actor.role<>'department_lead' OR NOT private.shared_test_scope(actor.organization_id,bom.department_id)
    OR NOT public.has_department_permission(actor.organization_id,bom.department_id,'records:edit')
  ) THEN RAISE EXCEPTION 'BOM_RELEASE_DENIED'; END IF;
  PERFORM private.assert_project_bom_release_ready(bom);
  UPDATE public.operational_records r SET
    fields=r.fields||pg_catalog.jsonb_build_object('bomLifecycleState','released','releaseStatus','Released','releasedAt',pg_catalog.clock_timestamp()),
    status='released'::public.portal_record_status, updated_at=pg_catalog.clock_timestamp(),updated_by=auth.uid()
  WHERE r.id=bom.id RETURNING * INTO bom;
  RETURN pg_catalog.jsonb_build_object('recordId',bom.id,'updatedAt',bom.updated_at,'status',bom.status);
END
$function$;
REVOKE ALL ON FUNCTION private.release_shared_project_bom(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.release_shared_project_bom(uuid,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_shared_project_bom(p_record_id uuid,p_expected_updated_at timestamptz)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $function$
  SELECT private.release_shared_project_bom(p_record_id,p_expected_updated_at)
$function$;
REVOKE ALL ON FUNCTION public.release_shared_project_bom(uuid,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.release_shared_project_bom(uuid,timestamptz) TO authenticated;
