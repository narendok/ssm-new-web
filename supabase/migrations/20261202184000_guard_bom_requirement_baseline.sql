-- A project BOM must be based on the exact approved customer-requirements
-- revision. Keep the UI advisory only; enforce the same provenance at the
-- shared database boundary for creates and edits.
CREATE OR REPLACE FUNCTION private.assert_project_bom_requirement_baseline(p_bom public.operational_records)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  project_id uuid;
  sheet_id uuid;
  source_id uuid;
  sheet_revision integer;
  sheet_version integer;
  sheet public.project_input_sheets%ROWTYPE;
BEGIN
  BEGIN
    project_id := COALESCE(NULLIF(p_bom.fields->>'projectId',''), NULLIF(p_bom.fields->>'project_id',''))::uuid;
    sheet_id := NULLIF(p_bom.fields->>'customerRequirementSheetId','')::uuid;
    source_id := NULLIF(p_bom.fields->>'customerRequirementSourceRecordId','')::uuid;
    sheet_revision := NULLIF(p_bom.fields->>'customerRequirementRevision','')::integer;
    sheet_version := NULLIF(p_bom.fields->>'customerRequirementVersion','')::integer;
  EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
    RAISE EXCEPTION 'BOM_REQUIREMENT_LINK_INVALID';
  END;

  IF project_id IS NULL OR sheet_id IS NULL OR source_id IS NULL
    OR sheet_revision IS NULL OR sheet_version IS NULL THEN
    RAISE EXCEPTION 'BOM_APPROVED_REQUIREMENT_BASELINE_REQUIRED';
  END IF;

  SELECT * INTO sheet
  FROM public.project_input_sheets AS candidate
  WHERE candidate.id=sheet_id
    AND candidate.organization_id=p_bom.organization_id
    AND candidate.project_record_id=project_id
    AND candidate.source_record_id=source_id
    AND candidate.revision=sheet_revision
    AND candidate.version=sheet_version
    AND candidate.status='Approved';
  IF NOT FOUND THEN RAISE EXCEPTION 'BOM_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED'; END IF;

  IF p_bom.fields->>'customerRequirementScope' IS DISTINCT FROM sheet.scope THEN
    RAISE EXCEPTION 'BOM_REQUIREMENT_SCOPE_MISMATCH';
  END IF;
END
$function$;
REVOKE ALL ON FUNCTION private.assert_project_bom_requirement_baseline(public.operational_records) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.guard_project_bom_requirement_baseline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.record_type<>'BOM'
    OR COALESCE(NEW.fields->>'bomLifecycleState','') NOT IN ('tentative','released') THEN
    RETURN NEW;
  END IF;
  IF TG_OP='UPDATE'
    AND OLD.record_type='BOM'
    AND OLD.fields->>'bomLifecycleState' IN ('tentative','released')
    AND NEW.fields IS NOT DISTINCT FROM OLD.fields THEN
    RETURN NEW;
  END IF;
  PERFORM private.assert_project_bom_requirement_baseline(NEW);
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_project_bom_requirement_baseline() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guard_project_bom_requirement_baseline ON public.operational_records;
CREATE TRIGGER guard_project_bom_requirement_baseline
BEFORE INSERT OR UPDATE OF fields ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.guard_project_bom_requirement_baseline();
