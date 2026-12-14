CREATE FUNCTION private.stamp_document_branding() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  draft jsonb := NEW.metadata->'draftSnapshot';
  published private.organization_document_branding%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.metadata->'draftSnapshot' ? 'brandingVersion' OR draft ? 'brandingVersion')
       AND (
         OLD.metadata->'draftSnapshot'->'brandingVersion' IS DISTINCT FROM draft->'brandingVersion'
         OR OLD.metadata->'draftSnapshot'->'branding' IS DISTINCT FROM draft->'branding'
       ) THEN
      RAISE EXCEPTION 'DOCUMENT_BRANDING_SNAPSHOT_IMMUTABLE';
    END IF;
    RETURN NEW;
  END IF;

  IF jsonb_typeof(draft) IS DISTINCT FROM 'object' THEN
    RETURN NEW;
  END IF;

  draft := draft - 'brandingVersion';
  IF NEW.metadata->>'scope' = 'internal'
     AND draft->>'templateType' IN ('HSI', 'BRINGUP-MATRIX', 'STATION-WIRING', 'UNIT-EVIDENCE')
     AND jsonb_typeof(draft->'requirementBaseline') = 'object' THEN
    SELECT * INTO published FROM private.organization_document_branding
     WHERE organization_id = NEW.organization_id;
    IF FOUND THEN
      draft := draft || jsonb_build_object('branding', published.settings, 'brandingVersion', published.version);
      IF octet_length(draft::text) > 8388608 THEN
        RAISE EXCEPTION 'DRAFT_SNAPSHOT_TOO_LARGE';
      END IF;
    END IF;
  END IF;

  NEW.metadata := jsonb_set(NEW.metadata, '{draftSnapshot}', draft);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.stamp_document_branding() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER documents_stamp_approved_branding
BEFORE INSERT OR UPDATE OF metadata ON public.documents
FOR EACH ROW EXECUTE FUNCTION private.stamp_document_branding();
