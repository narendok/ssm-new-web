-- Close generic INSERT/status-update paths that could mark a legacy BOM as
-- released without passing the requirement and release readiness contracts.
-- operational_records has no project_id column; release readiness resolves
-- project identity only from canonical IDs or an exact organization reference.
CREATE OR REPLACE FUNCTION private.assert_project_bom_release_ready(p_bom public.operational_records)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  project_record public.operational_records%ROWTYPE;
  project_id uuid;
  project_reference text;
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
  project_reference := COALESCE(NULLIF(p_bom.fields->>'projectReference',''),NULLIF(p_bom.fields->>'projectCode',''));
  BEGIN
    project_id := COALESCE(
      NULLIF(p_bom.fields->>'projectRecordId',''),
      NULLIF(p_bom.fields->>'linkedProjectId',''),
      NULLIF(p_bom.fields->>'project_id',''),
      NULLIF(p_bom.fields->>'projectId','')
    )::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    project_id := NULL;
    project_reference := COALESCE(project_reference,
      NULLIF(p_bom.fields->>'projectRecordId',''),
      NULLIF(p_bom.fields->>'linkedProjectId',''),
      NULLIF(p_bom.fields->>'project_id',''),
      NULLIF(p_bom.fields->>'projectId',''));
  END;
  IF project_id IS NULL AND project_reference IS NOT NULL THEN
    SELECT r.id INTO project_id
    FROM public.operational_records AS r
    WHERE r.organization_id=p_bom.organization_id
      AND r.record_type='Project'
      AND r.reference=project_reference
      AND r.archived_at IS NULL;
  END IF;
  IF project_id IS NULL THEN RAISE EXCEPTION 'BOM_PROJECT_REQUIRED'; END IF;

  SELECT * INTO project_record FROM public.operational_records AS r
  WHERE r.id=project_id AND r.organization_id=p_bom.organization_id
    AND r.record_type='Project' AND r.archived_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BOM_PROJECT_NOT_FOUND'; END IF;
  track := lower(replace(COALESCE(NULLIF(project_record.fields->>'track',''),NULLIF(project_record.fields->>'projectTrack','')),'-','_'));
  track := CASE track WHEN 'turnkey' THEN 'hardware_firmware_software'
    WHEN 'software' THEN 'software_only' WHEN 'firmware' THEN 'firmware_only'
    WHEN 'hardware' THEN 'hardware_only' WHEN 'readymade' THEN 'ready_made'
    WHEN 'catalog' THEN 'ready_made' ELSE track END;
  IF track IS NULL THEN RAISE EXCEPTION 'PROJECT_LIFECYCLE_TRACK_REQUIRED'; END IF;
  completed := COALESCE(project_record.fields->'completedStages',project_record.fields->'completed_stages','[]'::jsonb);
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
    FROM public.canonical_stage_templates AS template
    WHERE public.is_stage_applicable_to_track(template.stage_code,track)
      AND (template.stage_code !~ '^C[0-9]' OR project_record.fields->>'certificationRequired'='true')
      AND NOT (omitted ? template.stage_code)
      AND NOT (completed ? template.stage_code)
    ORDER BY template.stage_code LIMIT 1;
  END IF;
  IF missing_stage IS NOT NULL THEN RAISE EXCEPTION 'PROJECT_NOT_COMPLETE: %',missing_stage; END IF;
  IF EXISTS (SELECT 1 FROM public.tasks AS task WHERE task.record_id=project_record.id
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
    SELECT * INTO part_record FROM public.operational_records AS part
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
  IF NEW.record_type <> 'BOM'
    OR (NEW.status::text <> 'released'
      AND COALESCE(NEW.fields->>'bomLifecycleState','') <> 'released') THEN
    RETURN NEW;
  END IF;

  -- Existing released records remain readable; the check applies to new
  -- release transitions and to all newly inserted released BOMs.
  IF TG_OP = 'UPDATE'
    AND (OLD.status::text = 'released'
      OR COALESCE(OLD.fields->>'bomLifecycleState','') = 'released') THEN
    RETURN NEW;
  END IF;

  PERFORM private.assert_project_bom_release_ready(NEW);
  NEW.status := 'released'::public.portal_record_status;
  NEW.fields := NEW.fields || pg_catalog.jsonb_build_object(
    'bomLifecycleState','released',
    'releasedAt',pg_catalog.clock_timestamp(),
    'releaseStatus','Released'
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_shared_bom_release() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guard_shared_bom_release ON public.operational_records;
CREATE TRIGGER guard_shared_bom_release
BEFORE INSERT OR UPDATE ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.guard_shared_bom_release();

-- A BOM's exact approved customer-requirement revision must be checked on
-- inserts and on every edit/status transition into a tentative or released
-- state. The lifecycle state alone is not authoritative: legacy callers may
-- set status='released' without setting bomLifecycleState.
CREATE OR REPLACE FUNCTION private.guard_project_bom_requirement_baseline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.record_type <> 'BOM'
    OR (NEW.status::text <> 'released'
      AND COALESCE(NEW.fields->>'bomLifecycleState','') NOT IN ('tentative','released')) THEN
    RETURN NEW;
  END IF;

  PERFORM private.assert_project_bom_requirement_baseline(NEW);
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_project_bom_requirement_baseline() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guard_project_bom_requirement_baseline ON public.operational_records;
CREATE TRIGGER guard_project_bom_requirement_baseline
BEFORE INSERT OR UPDATE ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.guard_project_bom_requirement_baseline();

