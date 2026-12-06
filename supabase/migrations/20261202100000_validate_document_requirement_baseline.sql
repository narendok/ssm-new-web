-- Bind generated shared document drafts to the exact approved requirements revision.
-- A stale, revised, foreign-project, or non-approved sheet cannot be registered as its source.
DO $patch$
DECLARE d text; old text; replacement text;
BEGIN
 d:=pg_get_functiondef('public.register_controlled_document(jsonb,uuid)'::regprocedure);

 old:=$source$DECLARE a record; org uuid; department uuid;$source$;
 replacement:=$target$DECLARE a record; baseline_sheet public.project_input_sheets%ROWTYPE; org uuid; department uuid;$target$;
 IF strpos(d,old)=0 THEN RAISE EXCEPTION 'DOCUMENT_REQUIREMENT_BASELINE_DECLARATION_PRECONDITION'; END IF;
 d:=replace(d,old,replacement);

 old:=$source$meta:=meta||jsonb_build_object('draftSnapshot',p_payload->'draftSnapshot');$source$;
 replacement:=$target$
  IF p_payload->'draftSnapshot' ? 'requirementBaseline' THEN
   IF jsonb_typeof(p_payload->'draftSnapshot'->'requirementBaseline')<>'object'
    OR project IS NULL
    OR NULLIF(p_payload->'draftSnapshot'->'requirementBaseline'->>'projectRecordId','') IS DISTINCT FROM project::text
    OR NULLIF(p_payload->'draftSnapshot'->'requirementBaseline'->>'projectRecordId','') IS DISTINCT FROM NULLIF(p_payload->'draftSnapshot'->>'projectRecordId','')
    OR NULLIF(p_payload->'draftSnapshot'->'requirementBaseline'->>'sourceRecordId','') IS DISTINCT FROM NULLIF(p_payload->'draftSnapshot'->>'sourceReference','')
    THEN RAISE EXCEPTION 'DOCUMENT_REQUIREMENTS_BASELINE_INVALID'; END IF;
   SELECT sheet.* INTO baseline_sheet
    FROM public.project_input_sheets AS sheet
    WHERE sheet.id=NULLIF(p_payload->'draftSnapshot'->'requirementBaseline'->>'sheetId','')::uuid
      AND sheet.organization_id=org
      AND sheet.source_record_id=NULLIF(p_payload->'draftSnapshot'->'requirementBaseline'->>'sourceRecordId','')::uuid
      AND sheet.project_record_id=project
      AND sheet.revision=(p_payload->'draftSnapshot'->'requirementBaseline'->>'revision')::integer
      AND sheet.version=(p_payload->'draftSnapshot'->'requirementBaseline'->>'version')::integer
      AND sheet.scope=p_payload->'draftSnapshot'->'requirementBaseline'->>'scope'
      AND sheet.status='Approved';
   IF baseline_sheet.id IS NULL THEN RAISE EXCEPTION 'DOCUMENT_REQUIREMENTS_BASELINE_NOT_LOCKED'; END IF;
  END IF;
  meta:=meta||jsonb_build_object('draftSnapshot',p_payload->'draftSnapshot');$target$;
 IF strpos(d,old)=0 THEN RAISE EXCEPTION 'DOCUMENT_REQUIREMENT_BASELINE_GUARD_PRECONDITION'; END IF;
 d:=replace(d,old,replacement);
 EXECUTE d;
END
$patch$;
