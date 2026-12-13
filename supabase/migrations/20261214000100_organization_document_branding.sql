CREATE TABLE private.organization_document_branding (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  settings jsonb NOT NULL,
  approved_by uuid NOT NULL REFERENCES auth.users(id),
  approved_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON private.organization_document_branding FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.get_organization_document_branding() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor record;
  result jsonb;
BEGIN
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF auth.uid() IS NULL OR actor.membership_id IS NULL OR actor.is_client IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'DOCUMENT_BRANDING_READ_DENIED';
  END IF;

  SELECT jsonb_build_object('version', b.version, 'settings', b.settings, 'approvedAt', b.approved_at)
    INTO result
    FROM private.organization_document_branding b
    WHERE b.organization_id = actor.organization_id;
  RETURN result;
END;
$$;

CREATE FUNCTION public.publish_organization_document_branding(p_expected_version integer, p_settings jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor record;
  updated_version integer;
  text_fields text[] := ARRAY[
    'companyName', 'logoBadge', 'accreditationMarks', 'techCenter',
    'plantLocation', 'confidentialityNotice', 'complianceFooter'
  ];
BEGIN
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF auth.uid() IS NULL OR actor.membership_id IS NULL OR actor.is_client IS DISTINCT FROM false OR actor.role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'DOCUMENT_BRANDING_ADMIN_REQUIRED';
  END IF;

  IF p_expected_version IS NULL OR p_expected_version < 0
    OR jsonb_typeof(p_settings) IS DISTINCT FROM 'object'
    OR length(trim(coalesce(p_settings->>'companyName', ''))) = 0 THEN
    RAISE EXCEPTION 'INVALID_DOCUMENT_BRANDING';
  END IF;
  IF NOT (p_settings ?& text_fields)
     OR EXISTS (
       SELECT 1 FROM jsonb_each(p_settings) AS setting(key, value)
       WHERE NOT (setting.key = ANY(text_fields) OR setting.key = 'logoImage')
          OR jsonb_typeof(setting.value) <> 'string'
          OR (setting.key = ANY(text_fields) AND length(setting.value #>> '{}') > 500)
     )
     OR (coalesce(p_settings->>'logoImage', '') <> '' AND (
       length(p_settings->>'logoImage') > 87406
       OR (p_settings->>'logoImage') !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$'
     )) THEN
    RAISE EXCEPTION 'INVALID_DOCUMENT_BRANDING';
  END IF;

  IF p_expected_version = 0 THEN
    INSERT INTO private.organization_document_branding (organization_id, version, settings, approved_by)
    VALUES (actor.organization_id, 1, p_settings, auth.uid())
    ON CONFLICT (organization_id) DO NOTHING
    RETURNING version INTO updated_version;
  ELSE
    UPDATE private.organization_document_branding
       SET version = version + 1, settings = p_settings, approved_by = auth.uid(), approved_at = now()
     WHERE organization_id = actor.organization_id AND version = p_expected_version
    RETURNING version INTO updated_version;
  END IF;

  IF updated_version IS NULL THEN
    RAISE EXCEPTION 'STALE_DOCUMENT_BRANDING';
  END IF;
  INSERT INTO public.audit_events (organization_id, actor_id, entity_type, entity_id, action, detail)
  VALUES (actor.organization_id, auth.uid(), 'organization', actor.organization_id,
    'Document branding published', jsonb_build_object('version', updated_version, 'companyName', p_settings->>'companyName'));

  RETURN public.get_organization_document_branding();
END;
$$;

REVOKE ALL ON FUNCTION public.get_organization_document_branding() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_organization_document_branding(integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_organization_document_branding() TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_organization_document_branding(integer, jsonb) TO authenticated;
