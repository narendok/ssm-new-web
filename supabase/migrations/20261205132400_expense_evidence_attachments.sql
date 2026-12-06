-- Private, verified receipt evidence for Finance settlement.
CREATE TABLE private.expense_evidence_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.business_items(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 15728640),
  checksum text NOT NULL CHECK (checksum ~ '^[A-Fa-f0-9]{64}$'),
  uploaded_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','verified')),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  verified_by uuid,
  CONSTRAINT expense_evidence_verified_state CHECK ((status='verified')=(verified_at IS NOT NULL AND verified_by IS NOT NULL))
);
ALTER TABLE private.expense_evidence_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.expense_evidence_files FROM PUBLIC, anon, authenticated;
GRANT ALL ON private.expense_evidence_files TO service_role;
CREATE INDEX expense_evidence_item_idx ON private.expense_evidence_files(organization_id,item_id,status);

INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('expense-evidence','expense-evidence',false,15728640,ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=EXCLUDED.file_size_limit,allowed_mime_types=EXCLUDED.allowed_mime_types;

CREATE OR REPLACE FUNCTION private.expense_evidence_storage_allowed(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $function$
DECLARE actor record;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF actor.membership_id IS NULL THEN RETURN false; END IF;
  RETURN EXISTS (
    SELECT 1
    FROM private.expense_evidence_files evidence
    JOIN public.business_items item ON item.id=evidence.item_id AND item.organization_id=evidence.organization_id
    WHERE evidence.storage_path=p_object_name
      AND evidence.organization_id=actor.organization_id
      AND (
        (evidence.status='uploading' AND evidence.uploaded_by=auth.uid())
        OR (evidence.status='verified' AND private.business_visible(item,to_jsonb(actor)))
      )
  );
END
$function$;
REVOKE ALL ON FUNCTION private.expense_evidence_storage_allowed(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.expense_evidence_storage_allowed(text) TO authenticated,service_role;

CREATE POLICY "Expense evidence upload requires a registered private file"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='expense-evidence' AND private.expense_evidence_storage_allowed(name));
CREATE POLICY "Expense evidence read requires visible verified request"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='expense-evidence' AND private.expense_evidence_storage_allowed(name));

CREATE OR REPLACE FUNCTION public.begin_expense_evidence_upload(
  p_item_id uuid,p_original_name text,p_content_type text,p_size_bytes bigint,p_checksum text
) RETURNS TABLE(file_id uuid,storage_path text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE actor record; item public.business_items%ROWTYPE; new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF actor.membership_id IS NULL THEN RAISE EXCEPTION 'AUTHENTICATED_MEMBERSHIP_REQUIRED'; END IF;
  SELECT * INTO item FROM public.business_items WHERE id=p_item_id AND organization_id=actor.organization_id FOR UPDATE;
  IF NOT FOUND OR item.kind<>'expense' OR NOT private.business_visible(item,to_jsonb(actor)) THEN RAISE EXCEPTION 'EXPENSE_UNAVAILABLE'; END IF;
  IF item.payload->>'status'<>'Approved' THEN RAISE EXCEPTION 'EXPENSE_NOT_READY_FOR_SETTLEMENT'; END IF;
  IF NOT COALESCE(actor.role='admin' OR (actor.role='department_lead' AND actor.department_code='FIN'),false) OR item.owner_id=actor.membership_id THEN RAISE EXCEPTION 'FINANCE_AUTHORITY_REQUIRED'; END IF;
  IF p_original_name IS NULL OR length(trim(p_original_name)) NOT BETWEEN 1 AND 180
     OR p_content_type IS NULL OR p_content_type NOT IN ('application/pdf','image/jpeg','image/png','image/webp')
     OR p_size_bytes NOT BETWEEN 1 AND 15728640
     OR p_checksum IS NULL OR p_checksum !~ '^[A-Fa-f0-9]{64}$' THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_INVALID'; END IF;
  new_id:=gen_random_uuid();
  INSERT INTO private.expense_evidence_files(id,organization_id,item_id,storage_path,original_name,content_type,size_bytes,checksum,uploaded_by)
  VALUES(new_id,actor.organization_id,item.id,actor.organization_id::text||'/'||item.id::text||'/'||new_id::text,trim(p_original_name),p_content_type,p_size_bytes,lower(p_checksum),auth.uid());
  RETURN QUERY SELECT new_id,actor.organization_id::text||'/'||item.id::text||'/'||new_id::text;
END
$function$;
REVOKE ALL ON FUNCTION public.begin_expense_evidence_upload(uuid,text,text,bigint,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.begin_expense_evidence_upload(uuid,text,text,bigint,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_expense_evidence_access(p_file_id uuid)
RETURNS TABLE(storage_path text,original_name text,content_type text,size_bytes bigint,checksum text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $function$
DECLARE actor record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  RETURN QUERY
  SELECT evidence.storage_path,evidence.original_name,evidence.content_type,evidence.size_bytes,evidence.checksum
  FROM private.expense_evidence_files evidence
  JOIN public.business_items item ON item.id=evidence.item_id AND item.organization_id=evidence.organization_id
  WHERE evidence.id=p_file_id AND evidence.status='verified'
    AND evidence.organization_id=actor.organization_id
    AND private.business_visible(item,to_jsonb(actor));
  IF NOT FOUND THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_UNAVAILABLE'; END IF;
END
$function$;
REVOKE ALL ON FUNCTION public.get_expense_evidence_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_expense_evidence_access(uuid) TO authenticated;

-- Only the trusted server verifies actual downloaded bytes and calls this RPC with the verified checksum.
CREATE OR REPLACE FUNCTION public.complete_expense_evidence_upload(p_file_id uuid,p_verified_checksum text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE evidence private.expense_evidence_files%ROWTYPE;
BEGIN
  IF (auth.jwt()->>'role') IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'SERVICE_VERIFICATION_REQUIRED'; END IF;
  SELECT * INTO evidence FROM private.expense_evidence_files WHERE id=p_file_id AND status='uploading' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_UNAVAILABLE'; END IF;
  IF p_verified_checksum IS NULL OR lower(p_verified_checksum)<>evidence.checksum THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_CHECKSUM_MISMATCH'; END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects object WHERE object.bucket_id='expense-evidence' AND object.name=evidence.storage_path AND COALESCE((object.metadata->>'size')::bigint,0)=evidence.size_bytes) THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_OBJECT_MISSING_OR_SIZE_MISMATCH'; END IF;
  UPDATE private.expense_evidence_files SET status='verified',verified_at=now(),verified_by=evidence.uploaded_by WHERE id=evidence.id;
END
$function$;
REVOKE ALL ON FUNCTION public.complete_expense_evidence_upload(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_expense_evidence_upload(uuid,text) TO service_role;

DO $settlement_evidence$
DECLARE fn text; marker text := $marker$IF actual IS NULL$marker$; replacement text;
BEGIN
  fn:=pg_get_functiondef('public.mutate_business_workspace(text,jsonb,uuid)'::regprocedure);
  replacement:=$replacement$IF data->>'evidenceId' IS NULL OR NOT EXISTS (
      SELECT 1 FROM private.expense_evidence_files evidence
      WHERE evidence.id=(data->>'evidenceId')::uuid
        AND evidence.organization_id=i.organization_id AND evidence.item_id=i.id
        AND evidence.status='verified'
    ) THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_REQUIRED'; END IF;
  data:=data||jsonb_build_object('evidenceRef',(SELECT evidence.original_name FROM private.expense_evidence_files evidence WHERE evidence.id=(data->>'evidenceId')::uuid AND evidence.item_id=i.id AND evidence.status='verified'));
  i.payload:=i.payload||jsonb_build_object('evidenceFileId',data->>'evidenceId','postedAt',now());
 $replacement$||marker;
  IF length(fn)-length(replace(fn,marker,''))<>length(marker) THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_VALIDATION_PATCH_PRECONDITION'; END IF;
  fn:=replace(fn,marker,replacement);
  IF position('EXPENSE_EVIDENCE_REQUIRED' IN fn)=0 OR position('evidenceFileId' IN fn)=0 THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_PATCH_FAILED'; END IF;
  EXECUTE fn;
END
$settlement_evidence$;
REVOKE ALL ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) TO authenticated;



CREATE OR REPLACE FUNCTION public.get_expense_evidence_upload_check(p_file_id uuid)
RETURNS TABLE(storage_path text,original_name text,content_type text,size_bytes bigint,checksum text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $function$
DECLARE actor record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED'; END IF;
  SELECT * INTO actor FROM public.resolve_test_membership();
  RETURN QUERY
  SELECT evidence.storage_path,evidence.original_name,evidence.content_type,evidence.size_bytes,evidence.checksum
  FROM private.expense_evidence_files evidence
  JOIN public.business_items item ON item.id=evidence.item_id AND item.organization_id=evidence.organization_id
  WHERE evidence.id=p_file_id AND evidence.status='uploading'
    AND evidence.uploaded_by=auth.uid() AND evidence.organization_id=actor.organization_id
    AND private.business_visible(item,to_jsonb(actor));
  IF NOT FOUND THEN RAISE EXCEPTION 'EXPENSE_EVIDENCE_UNAVAILABLE'; END IF;
END
$function$;
REVOKE ALL ON FUNCTION public.get_expense_evidence_upload_check(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_expense_evidence_upload_check(uuid) TO authenticated;
