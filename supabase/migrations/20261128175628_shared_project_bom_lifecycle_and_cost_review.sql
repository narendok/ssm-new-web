-- Project BOM lifecycle: tentative BOMs are saved as shared TEST operational
-- records.  A release requires an approved Purchasing review and every line to
-- reference an active released/approved canonical Part.

CREATE OR REPLACE FUNCTION private.guard_purchasing_part_release()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  pur_department_id uuid;
BEGIN
  IF OLD.record_type <> 'Part' OR NEW.record_type <> 'Part'
    OR COALESCE(OLD.fields->>'procurementReviewStatus','') <> 'pending'
    OR NEW.status::text <> 'released' THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.fields->>'costingStatus','') <> 'complete'
    OR NULLIF(NEW.fields->>'unitCost','') IS NULL
    OR (NEW.fields->>'unitCost')::numeric <= 0
    OR COALESCE(NEW.fields->>'currency','') NOT IN ('INR','USD','EUR','GBP')
    OR NULLIF(NEW.fields->>'leadTimeWeeks','') IS NULL
    OR (NEW.fields->>'leadTimeWeeks')::numeric < 0 THEN
    RAISE EXCEPTION 'PURCHASING_COSTING_REQUIRED';
  END IF;

  SELECT d.id INTO pur_department_id
  FROM public.departments AS d
  WHERE d.organization_id=NEW.organization_id AND d.active AND d.code='PUR'
  LIMIT 1;
  IF pur_department_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.approvals AS approval
    WHERE approval.organization_id=NEW.organization_id
      AND approval.record_id=NEW.id
      AND approval.reviewer_department_id=pur_department_id
      AND approval.outcome::text='approved'
      AND approval.decided_by=auth.uid()
  ) THEN
    RAISE EXCEPTION 'PURCHASING_APPROVAL_REQUIRED';
  END IF;

  NEW.fields := NEW.fields || pg_catalog.jsonb_build_object(
    'procurementReviewStatus','approved',
    'costingApprovedAt',pg_catalog.clock_timestamp()
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_purchasing_part_release() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guard_purchasing_part_release ON public.operational_records;
CREATE TRIGGER guard_purchasing_part_release
BEFORE UPDATE OF status,fields ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.guard_purchasing_part_release();

CREATE OR REPLACE FUNCTION private.update_shared_part_costing(
  p_record_id uuid,
  p_expected_updated_at timestamptz,
  p_unit_cost numeric,
  p_currency text,
  p_lead_time_weeks numeric,
  p_supplier_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor record;
  part_record public.operational_records%ROWTYPE;
  pur_department_id uuid;
  supplier_record public.operational_records%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF actor.membership_id IS NULL OR actor.is_client OR actor.role='viewer'
    OR NOT private.is_shared_test_org(actor.organization_id) THEN
    RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED';
  END IF;
  IF p_unit_cost IS NULL OR p_unit_cost<=0 OR p_unit_cost>1000000000
    OR upper(trim(COALESCE(p_currency,''))) NOT IN ('INR','USD','EUR','GBP')
    OR p_lead_time_weeks IS NULL OR p_lead_time_weeks<0 OR p_lead_time_weeks>520 THEN
    RAISE EXCEPTION 'PURCHASING_COSTING_INVALID';
  END IF;
  SELECT d.id INTO pur_department_id FROM public.departments AS d
  WHERE d.organization_id=actor.organization_id AND d.active AND d.code='PUR' LIMIT 1;
  IF pur_department_id IS NULL OR NOT (actor.role='admin'
    OR (private.shared_test_scope(actor.organization_id,pur_department_id)
      AND public.has_department_permission(actor.organization_id,pur_department_id,'records:edit'))) THEN
    RAISE EXCEPTION 'PURCHASING_SCOPE_REQUIRED';
  END IF;

  SELECT * INTO part_record FROM public.operational_records AS r
  WHERE r.id=p_record_id AND r.organization_id=actor.organization_id
    AND r.record_type='Part' AND r.archived_at IS NULL
  FOR UPDATE;
  IF NOT FOUND OR part_record.status::text<>'in_review'
    OR part_record.fields->>'procurementReviewStatus'<>'pending' THEN
    RAISE EXCEPTION 'PART_REQUEST_NOT_PENDING';
  END IF;
  IF p_expected_updated_at IS NULL OR part_record.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'STALE_WRITE';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.approvals AS approval
    WHERE approval.organization_id=actor.organization_id
      AND approval.record_id=part_record.id
      AND approval.reviewer_department_id=pur_department_id
      AND approval.outcome::text='pending'
  ) THEN RAISE EXCEPTION 'PURCHASING_REVIEW_NOT_PENDING'; END IF;

  IF p_supplier_id IS NOT NULL THEN
    SELECT * INTO supplier_record FROM public.operational_records AS supplier
    WHERE supplier.id=p_supplier_id AND supplier.organization_id=actor.organization_id
      AND supplier.record_type='Supplier' AND supplier.archived_at IS NULL
      AND (supplier.status::text IN ('approved','released')
        OR supplier.fields->>'verification_status'='Approved');
    IF NOT FOUND THEN RAISE EXCEPTION 'APPROVED_SUPPLIER_REQUIRED'; END IF;
  END IF;

  UPDATE public.operational_records AS r
  SET fields=r.fields || pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'unitCost',p_unit_cost,
        'currency',upper(trim(p_currency)),
        'leadTimeWeeks',p_lead_time_weeks,
        'supplierId',p_supplier_id,
        'costingStatus','complete',
        'costedBy',actor.membership_id,
        'costedAt',pg_catalog.clock_timestamp()
      )),
      updated_at=pg_catalog.clock_timestamp(), updated_by=auth.uid()
  WHERE r.id=part_record.id
  RETURNING * INTO part_record;
  RETURN pg_catalog.jsonb_build_object('recordId',part_record.id,'updatedAt',part_record.updated_at);
END
$function$;
REVOKE ALL ON FUNCTION private.update_shared_part_costing(uuid,timestamptz,numeric,text,numeric,uuid) FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_shared_part_costing(uuid,timestamptz,numeric,text,numeric,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_shared_part_costing(
  p_record_id uuid,
  p_expected_updated_at timestamptz,
  p_unit_cost numeric,
  p_currency text,
  p_lead_time_weeks numeric,
  p_supplier_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.update_shared_part_costing(
    p_record_id,p_expected_updated_at,p_unit_cost,p_currency,p_lead_time_weeks,p_supplier_id
  )
$function$;
REVOKE ALL ON FUNCTION public.update_shared_part_costing(uuid,timestamptz,numeric,text,numeric,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_shared_part_costing(uuid,timestamptz,numeric,text,numeric,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_shared_bom_release()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  pur_department_id uuid;
  line jsonb;
  part_id uuid;
  quantity numeric;
  part_record public.operational_records%ROWTYPE;
BEGIN
  IF NEW.record_type<>'BOM' OR COALESCE(NEW.fields->>'bomLifecycleState','')<>'released' THEN
    RETURN NEW;
  END IF;
  IF OLD.status::text NOT IN ('approved','released') THEN
    RAISE EXCEPTION 'PURCHASING_BOM_REVIEW_REQUIRED';
  END IF;
  IF pg_catalog.jsonb_typeof(NEW.fields->'inventoryLines') IS DISTINCT FROM 'array'
    OR pg_catalog.jsonb_array_length(NEW.fields->'inventoryLines')=0
    OR pg_catalog.jsonb_array_length(NEW.fields->'inventoryLines')>500 THEN
    RAISE EXCEPTION 'BOM_INVENTORY_LINES_REQUIRED';
  END IF;
  SELECT d.id INTO pur_department_id FROM public.departments AS d
  WHERE d.organization_id=NEW.organization_id AND d.active AND d.code='PUR' LIMIT 1;
  IF pur_department_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.approvals AS approval
    WHERE approval.organization_id=NEW.organization_id
      AND approval.record_id=NEW.id
      AND approval.reviewer_department_id=pur_department_id
      AND approval.outcome::text='approved'
  ) THEN RAISE EXCEPTION 'PURCHASING_BOM_REVIEW_REQUIRED'; END IF;

  FOR line IN SELECT value FROM pg_catalog.jsonb_array_elements(NEW.fields->'inventoryLines') AS row(value)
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
    WHERE part.id=part_id AND part.organization_id=NEW.organization_id
      AND part.record_type='Part' AND part.archived_at IS NULL;
    IF NOT FOUND OR part_record.status::text NOT IN ('approved','released')
      OR COALESCE(part_record.fields->>'procurementReviewStatus','')='pending' THEN
      RAISE EXCEPTION 'BOM_PART_NOT_PURCHASING_APPROVED';
    END IF;
  END LOOP;

  NEW.status := 'released'::public.portal_record_status;
  NEW.fields := NEW.fields || pg_catalog.jsonb_build_object(
    'releasedAt',pg_catalog.clock_timestamp(),
    'releaseStatus','Released'
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_shared_bom_release() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guard_shared_bom_release ON public.operational_records;
CREATE TRIGGER guard_shared_bom_release
BEFORE UPDATE OF fields,status ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.guard_shared_bom_release();

-- Approved records are immutable through the generic update action. Provide a
-- narrowly scoped, concurrency-safe transition for the same BOM revision.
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
    OR NOT private.is_shared_test_org(actor.organization_id) THEN
    RAISE EXCEPTION 'TEST_MEMBERSHIP_REQUIRED';
  END IF;

  SELECT * INTO bom FROM public.operational_records AS r
  WHERE r.id=p_record_id AND r.organization_id=actor.organization_id
    AND r.record_type='BOM' AND r.archived_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BOM_NOT_FOUND'; END IF;
  IF p_expected_updated_at IS NULL OR bom.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'STALE_WRITE';
  END IF;
  IF bom.status::text<>'approved' OR COALESCE(bom.fields->>'bomLifecycleState','')='released' THEN
    RAISE EXCEPTION 'BOM_PURCHASING_APPROVAL_REQUIRED';
  END IF;
  IF actor.role<>'admin' AND (
    actor.role<>'department_lead'
    OR NOT private.shared_test_scope(actor.organization_id,bom.department_id)
    OR NOT public.has_department_permission(actor.organization_id,bom.department_id,'records:edit')
  ) THEN RAISE EXCEPTION 'BOM_RELEASE_DENIED'; END IF;

  UPDATE public.operational_records AS r
  SET fields=r.fields || pg_catalog.jsonb_build_object(
        'bomLifecycleState','released',
        'releaseStatus','Released',
        'releasedAt',pg_catalog.clock_timestamp()
      ),
      updated_at=pg_catalog.clock_timestamp(),
      updated_by=auth.uid()
  WHERE r.id=bom.id
  RETURNING * INTO bom;

  RETURN pg_catalog.jsonb_build_object('recordId',bom.id,'updatedAt',bom.updated_at,'status',bom.status);
END
$function$;
REVOKE ALL ON FUNCTION private.release_shared_project_bom(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.release_shared_project_bom(uuid,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_shared_project_bom(
  p_record_id uuid,
  p_expected_updated_at timestamptz
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.release_shared_project_bom(p_record_id,p_expected_updated_at)
$function$;
REVOKE ALL ON FUNCTION public.release_shared_project_bom(uuid,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.release_shared_project_bom(uuid,timestamptz) TO authenticated;
