DO $migration$
BEGIN
  IF to_regprocedure('private.sync_canonical_sample_pack(text)') IS NULL THEN
    ALTER FUNCTION public.sync_canonical_sample_pack(text) SET SCHEMA private;
  END IF;
END;
$migration$;
REVOKE ALL ON FUNCTION private.sync_canonical_sample_pack(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_canonical_sample_pack(p_run_id text DEFAULT 'LC2-2026-10-28')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  org uuid;
BEGIN
  -- The original routine checks membership and holds the transaction lock on replay.
  result := private.sync_canonical_sample_pack(p_run_id);
  SELECT organization_id INTO org FROM public.resolve_test_membership();

  UPDATE public.operational_records AS receiver
  SET fields = receiver.fields || jsonb_build_object('dependsOn', donor.reference)
  FROM public.scenario_fixture_manifests AS project_fixture,
       public.scenario_fixture_manifests AS receiver_fixture,
       public.scenario_fixture_manifests AS donor_fixture
       JOIN public.operational_records AS donor ON donor.id = donor_fixture.canonical_id
  WHERE receiver.id = receiver_fixture.canonical_id
    AND receiver_fixture.organization_id = org AND donor_fixture.organization_id = org
    AND receiver_fixture.run_id = p_run_id AND donor_fixture.run_id = p_run_id
    AND project_fixture.organization_id = org AND project_fixture.run_id = p_run_id
    AND project_fixture.fixture_key = 'LC2-P03' AND project_fixture.reference = 'PRJ-POC-001'
    AND project_fixture.entity_type = 'project'
    AND receiver_fixture.fixture_key = 'LC2-P03' AND donor_fixture.fixture_key = 'LC2-P03'
    AND receiver_fixture.reference = 'HLPL-POC-EMF-PRT-01'
    AND donor_fixture.reference = 'HLPL-POC-EHW-PRS-01'
    AND receiver.organization_id = org AND donor.organization_id = org
    AND receiver.reference = receiver_fixture.reference AND donor.reference = donor_fixture.reference
    AND receiver.is_demo AND donor.is_demo
    AND receiver.archived_at IS NULL AND donor.archived_at IS NULL
    AND receiver.fields->>'projectId' IN (project_fixture.reference, project_fixture.canonical_id::text)
    AND donor.fields->>'projectId' IN (project_fixture.reference, project_fixture.canonical_id::text)
    AND NOT (receiver.fields ? 'dependsOn' OR receiver.fields ? 'requiredInputs');

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_canonical_sample_pack(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_canonical_sample_pack(text) TO authenticated;
