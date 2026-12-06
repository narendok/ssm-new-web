-- Do not allow generic operational-record updates to bypass the dedicated BOM
-- release RPC by setting status='released' without changing the lifecycle field.
CREATE OR REPLACE FUNCTION private.guard_shared_bom_release()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.record_type<>'BOM' OR (NEW.status::text<>'released' AND COALESCE(NEW.fields->>'bomLifecycleState','')<>'released') THEN
    RETURN NEW;
  END IF;
  IF OLD.status::text='released' OR OLD.fields->>'bomLifecycleState'='released' THEN RETURN NEW; END IF;
  PERFORM private.assert_project_bom_release_ready(NEW);
  NEW.status := 'released'::public.portal_record_status;
  NEW.fields := NEW.fields || pg_catalog.jsonb_build_object(
    'bomLifecycleState','released','releasedAt',pg_catalog.clock_timestamp(),'releaseStatus','Released'
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.guard_shared_bom_release() FROM PUBLIC,anon,authenticated;
