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

 IF next_revision IS NOT DISTINCT FROM previous_revision THEN
  IF OLD.status IN ('approved', 'released', 'frozen') OR EXISTS (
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

DROP TRIGGER engineering_source_revision_requires_review ON public.operational_records;
CREATE TRIGGER engineering_source_revision_requires_review
BEFORE UPDATE OF fields, record_type ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.reset_review_on_engineering_source_revision();

CREATE OR REPLACE FUNCTION private.check_engineering_source_review_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 source_revision text;
 source_id public.operational_records.id%TYPE;
BEGIN
 IF TG_OP = 'INSERT' THEN
  source_id := NEW.record_id;
 ELSE
  IF (NEW.outcome, NEW.record_id, NEW.evidence_revision) IS NOT DISTINCT FROM
     (OLD.outcome, OLD.record_id, OLD.evidence_revision) THEN RETURN NEW; END IF;
  source_id := OLD.record_id;
 END IF;
 IF source_id IS NULL THEN RETURN NEW; END IF;
 -- Serialize a new review request with edits to the reviewed source.
 SELECT fields->>'revision' INTO source_revision
 FROM public.operational_records
 WHERE id = source_id AND private.is_draft_engineering_source(record_type)
 FOR UPDATE;
 IF FOUND THEN
  IF TG_OP = 'UPDATE' AND (NEW.record_id, NEW.evidence_revision) IS DISTINCT FROM (OLD.record_id, OLD.evidence_revision) THEN
   RAISE EXCEPTION 'ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED';
  END IF;
  IF nullif(trim(source_revision), '') IS NULL OR NEW.evidence_revision IS DISTINCT FROM source_revision THEN
   RAISE EXCEPTION 'ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED';
  END IF;
 END IF;
 RETURN NEW;
END;
$$;

DROP TRIGGER engineering_source_review_matches_revision ON public.approvals;
CREATE TRIGGER engineering_source_review_matches_revision
BEFORE INSERT OR UPDATE OF outcome, record_id, evidence_revision ON public.approvals
FOR EACH ROW EXECUTE FUNCTION private.check_engineering_source_review_revision();
