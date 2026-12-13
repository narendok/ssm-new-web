CREATE FUNCTION private.is_draft_engineering_source(record_type text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
 SELECT lower(trim(record_type)) IN (
  'schematic', 'schematic pdf', 'bom', 'bill of materials', 'pinout', 'pinout schedule', 'connector pinout',
  'fixture drawing', 'fixture wiring', 'jig wiring', 'station wiring',
  'firmware release', 'firmware binary', 'firmware build'
 );
$$;

CREATE FUNCTION private.reset_review_on_engineering_source_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF private.is_draft_engineering_source(NEW.record_type)
    AND NEW.fields->>'revision' IS DISTINCT FROM OLD.fields->>'revision' THEN
  NEW.status := 'draft';
 END IF;
 RETURN NEW;
END;
$$;

CREATE TRIGGER engineering_source_revision_requires_review
BEFORE UPDATE OF fields ON public.operational_records
FOR EACH ROW EXECUTE FUNCTION private.reset_review_on_engineering_source_revision();

CREATE FUNCTION private.check_engineering_source_review_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE source_revision text;
BEGIN
 IF OLD.record_id IS NULL OR NEW.outcome IS NOT DISTINCT FROM OLD.outcome OR OLD.outcome <> 'pending' THEN
  RETURN NEW;
 END IF;
 SELECT fields->>'revision' INTO source_revision
 FROM public.operational_records
 WHERE id = OLD.record_id AND private.is_draft_engineering_source(record_type)
 FOR UPDATE;
 IF FOUND AND (source_revision IS NULL OR OLD.evidence_revision IS DISTINCT FROM source_revision
    OR NEW.record_id IS DISTINCT FROM OLD.record_id OR NEW.evidence_revision IS DISTINCT FROM OLD.evidence_revision) THEN
  RAISE EXCEPTION 'ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED: Request review for the current revision';
 END IF;
 RETURN NEW;
END;
$$;

CREATE TRIGGER engineering_source_review_matches_revision
BEFORE UPDATE OF outcome ON public.approvals
FOR EACH ROW EXECUTE FUNCTION private.check_engineering_source_review_revision();
