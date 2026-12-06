-- Legacy demo BOMs may still carry status='released' from before these gates.
-- Do not offer them for inventory consumption unless they have a current
-- approved requirements baseline and passed the release readiness contract.
CREATE OR REPLACE FUNCTION private.read_shared_inventory_kit_boms()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE actor record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF actor.membership_id IS NULL THEN RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED'; END IF;
  IF actor.role='viewer' OR actor.is_client OR NOT private.is_shared_test_org(actor.organization_id) THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN COALESCE((
    SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',bom.id,'reference',bom.reference,'title',bom.title,'projectId',project.id,
      'projectReference',project.reference,'revision',COALESCE(bom.fields->>'revision',''),
      'lines',(SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'partId',parts.part_id,'partReference',parts.reference,'partTitle',parts.title,
        'quantityPerUnit',parts.quantity_per_unit,'unit',parts.unit
      ) ORDER BY parts.reference)
      FROM (
        SELECT part.id AS part_id,part.reference,part.title,
          sum((line.value->>'quantityPerUnit')::numeric) AS quantity_per_unit,
          COALESCE(max(NULLIF(line.value->>'unit','')),NULLIF(part.fields->>'unit',''),'units') AS unit
        FROM pg_catalog.jsonb_array_elements(bom.fields->'inventoryLines') AS line(value)
        JOIN public.operational_records AS part ON part.id=NULLIF(line.value->>'partId','')::uuid
          AND part.organization_id=actor.organization_id AND part.record_type='Part' AND part.archived_at IS NULL
          AND part.is_demo AND part.reference LIKE 'HLPL-DEMO-INV-%'
        GROUP BY part.id,part.reference,part.title,part.fields
      ) AS parts
      WHERE actor.role='admin' OR EXISTS (
        SELECT 1 FROM public.shared_inventory_events AS assignment
        JOIN public.department_roles AS role ON role.id=assignment.assignment_role_id
        WHERE assignment.organization_id=actor.organization_id AND assignment.project_id=project.id
          AND assignment.part_id=parts.part_id AND assignment.event_kind='assign'
          AND private.shared_inventory_can(actor.organization_id,role.department_id,'inventory:issue')
      ))
    ) ORDER BY bom.reference)
    FROM public.operational_records AS bom
    JOIN public.operational_records AS project ON project.id=NULLIF(COALESCE(bom.fields->>'projectId',bom.fields->>'project_id'),'')::uuid
      AND project.organization_id=bom.organization_id AND project.record_type='Project'
      AND project.archived_at IS NULL AND project.is_demo
    WHERE bom.organization_id=actor.organization_id AND lower(bom.record_type)='bom'
      AND lower(bom.status::text)='released' AND bom.archived_at IS NULL AND bom.is_demo
      AND bom.fields->>'bomLifecycleState'='released'
      AND pg_catalog.jsonb_typeof(bom.fields->'inventoryLines')='array'
      AND jsonb_array_length(bom.fields->'inventoryLines')>0
      AND EXISTS (
        SELECT 1 FROM public.project_input_sheets AS sheet
        WHERE sheet.id::text=bom.fields->>'customerRequirementSheetId'
          AND sheet.organization_id=bom.organization_id
          AND sheet.project_record_id=project.id
          AND sheet.source_record_id::text=bom.fields->>'customerRequirementSourceRecordId'
          AND sheet.revision::text=bom.fields->>'customerRequirementRevision'
          AND sheet.version::text=bom.fields->>'customerRequirementVersion'
          AND sheet.scope=bom.fields->>'customerRequirementScope'
          AND sheet.status='Approved'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(bom.fields->'inventoryLines') AS line(value)
        LEFT JOIN public.operational_records AS part ON part.id=NULLIF(line.value->>'partId','')::uuid
          AND part.organization_id=actor.organization_id AND part.record_type='Part' AND part.archived_at IS NULL
          AND part.is_demo AND part.reference LIKE 'HLPL-DEMO-INV-%'
        WHERE part.id IS NULL OR NULLIF(line.value->>'quantityPerUnit','') IS NULL
          OR (line.value->>'quantityPerUnit')::numeric<=0
      )
      AND (actor.role='admin' OR NOT EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(bom.fields->'inventoryLines') AS line(value)
        WHERE NOT EXISTS (
          SELECT 1 FROM public.shared_inventory_events AS opened
          JOIN public.department_roles AS role ON role.id=opened.assignment_role_id
          WHERE opened.organization_id=actor.organization_id AND opened.event_kind='assign'
            AND opened.part_id=NULLIF(line.value->>'partId','')::uuid AND opened.project_id=project.id
            AND private.shared_inventory_can(actor.organization_id,role.department_id,'inventory:issue')
            AND (SELECT sum(event.allocated_delta) FROM public.shared_inventory_events AS event
              WHERE event.organization_id=opened.organization_id AND event.assignment_id=opened.assignment_id)>0
        )
      ))
  ),'[]'::jsonb);
END
$function$;
REVOKE ALL ON FUNCTION private.read_shared_inventory_kit_boms() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.read_shared_inventory_kit_boms() TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_shared_inventory_kit_issue_release()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE bom public.operational_records%ROWTYPE;
BEGIN
  SELECT * INTO bom FROM public.operational_records AS r
  WHERE r.id=NEW.bom_record_id AND r.organization_id=NEW.organization_id
    AND r.record_type='BOM' AND r.archived_at IS NULL
    AND r.status::text='released'
    AND r.fields->>'bomLifecycleState'='released'
    AND NULLIF(COALESCE(r.fields->>'projectId',r.fields->>'project_id'),'')::uuid=NEW.project_id
  FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVENTORY_KIT_BOM_NOT_VERIFIABLY_RELEASED'; END IF;
  PERFORM private.assert_project_bom_requirement_baseline(bom);
  PERFORM private.assert_project_bom_release_ready(bom);
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_shared_inventory_kit_issue_release() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS guard_shared_inventory_kit_issue_release ON public.shared_inventory_kit_issues;
CREATE TRIGGER guard_shared_inventory_kit_issue_release
BEFORE INSERT ON public.shared_inventory_kit_issues
FOR EACH ROW EXECUTE FUNCTION private.guard_shared_inventory_kit_issue_release();
