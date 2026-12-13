CREATE OR REPLACE FUNCTION private.reset_review_on_engineering_source_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 previous_revision text := nullif(trim(OLD.fields->>'revision'), '');
 next_revision text := nullif(trim(NEW.fields->>'revision'), '');
BEGIN
 IF NOT (private.is_draft_engineering_source(OLD.record_type) OR private.is_draft_engineering_source(NEW.record_type))
    OR (NEW.fields, NEW.record_type) IS NOT DISTINCT FROM (OLD.fields, OLD.record_type) THEN
  RETURN NEW;
 END IF;

 IF OLD.status::text = 'in_review' AND NEW.status::text = 'approved'
    AND NEW.record_type = OLD.record_type AND next_revision = previous_revision
    AND NEW.fields = jsonb_set(OLD.fields, '{verification_status}', '"Approved"')
    AND EXISTS (SELECT 1 FROM public.approvals a WHERE a.record_id = OLD.id
      AND a.evidence_revision = previous_revision AND a.outcome = 'approved')
    AND NOT EXISTS (SELECT 1 FROM public.approvals a WHERE a.record_id = OLD.id
      AND a.evidence_revision = previous_revision AND a.outcome <> 'approved') THEN
  RETURN NEW;
 END IF;

 IF next_revision IS NOT DISTINCT FROM previous_revision THEN
  IF OLD.status::text IN ('approved', 'released', 'frozen') OR EXISTS (
   SELECT 1 FROM public.approvals a WHERE a.record_id = OLD.id AND trim(a.evidence_revision) = previous_revision
  ) THEN
   RAISE EXCEPTION 'ENGINEERING_SOURCE_NEW_REVISION_REQUIRED';
  END IF;
  RETURN NEW;
 END IF;

 IF next_revision IS NULL THEN RAISE EXCEPTION 'ENGINEERING_SOURCE_NEW_REVISION_REQUIRED'; END IF;
 IF EXISTS (SELECT 1 FROM public.approvals a WHERE a.record_id = OLD.id AND trim(a.evidence_revision) = next_revision) THEN
  RAISE EXCEPTION 'ENGINEERING_SOURCE_REVISION_ALREADY_REVIEWED';
 END IF;
 NEW.status := 'draft';
 RETURN NEW;
END;
$$;
