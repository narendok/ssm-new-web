-- Append-only, transaction-bound activity for shared expense requests.
-- Values are intentionally not copied into the log: it stores transition
-- metadata and field names, while the authorized request remains the source
-- of truth for current values.
CREATE TABLE private.business_item_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  item_id uuid NOT NULL REFERENCES public.business_items(id),
  actor_user_id uuid REFERENCES auth.users(id),
  actor_member_id uuid REFERENCES public.organization_members(id),
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  actor_department_code text,
  event_type text NOT NULL CHECK (event_type IN ('raised','routed','approved','rejected','settled','cancelled','updated')),
  from_status text,
  to_status text,
  changed_fields text[] NOT NULL DEFAULT '{}',
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX business_item_activity_item_time
  ON private.business_item_activity (organization_id, item_id, occurred_at, id);
ALTER TABLE private.business_item_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.business_item_activity FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.capture_business_item_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor record;
  previous_status text;
  current_status text;
  event_name text;
  changed text[] := '{}'::text[];
BEGIN
  IF NEW.kind <> 'expense' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.payload IS NOT DISTINCT FROM OLD.payload THEN RETURN NEW; END IF;

  SELECT * INTO actor FROM public.resolve_test_membership();
  previous_status := CASE WHEN TG_OP = 'UPDATE' THEN OLD.payload->>'status' ELSE NULL END;
  current_status := NEW.payload->>'status';
  IF TG_OP = 'INSERT' THEN
    event_name := 'raised';
  ELSIF current_status IS DISTINCT FROM previous_status THEN
    event_name := CASE
      WHEN current_status = 'Approved' THEN 'approved'
      WHEN current_status = 'Settled' THEN 'settled'
      WHEN current_status = 'Rejected' THEN 'rejected'
      WHEN current_status = 'Cancelled' THEN 'cancelled'
      ELSE 'routed'
    END;
  ELSE
    event_name := 'updated';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT COALESCE(array_agg(keys.key ORDER BY keys.key), '{}'::text[])
      INTO changed
    FROM (
      SELECT jsonb_object_keys(OLD.payload || NEW.payload) AS key
    ) AS keys
    WHERE OLD.payload->keys.key IS DISTINCT FROM NEW.payload->keys.key;
  END IF;

  INSERT INTO private.business_item_activity (
    organization_id, item_id, actor_user_id, actor_member_id,
    actor_name, actor_role, actor_department_code,
    event_type, from_status, to_status, changed_fields
  ) VALUES (
    NEW.organization_id, NEW.id, auth.uid(), actor.membership_id,
    COALESCE(NULLIF(actor.display_name, ''), 'Workspace member'),
    COALESCE(NULLIF(actor.role::text, ''), 'service'), actor.department_code,
    event_name, previous_status, current_status, changed
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.capture_business_item_activity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS capture_business_item_activity ON public.business_items;
CREATE TRIGGER capture_business_item_activity
AFTER INSERT OR UPDATE ON public.business_items
FOR EACH ROW EXECUTE FUNCTION private.capture_business_item_activity();

CREATE OR REPLACE FUNCTION public.get_business_item_activity(p_item_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor record;
  item public.business_items%ROWTYPE;
BEGIN
  SELECT * INTO actor FROM public.resolve_test_membership();
  IF auth.uid() IS NULL OR actor.membership_id IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATED_MEMBERSHIP_REQUIRED';
  END IF;
  SELECT * INTO item
  FROM public.business_items AS candidate
  WHERE candidate.id = p_item_id
    AND candidate.organization_id = actor.organization_id
    AND candidate.kind = 'expense';
  IF NOT FOUND OR NOT COALESCE(private.business_visible(item, to_jsonb(actor)), false) THEN
    RAISE EXCEPTION 'ITEM_UNAVAILABLE';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', event.id,
      'actorName', event.actor_name,
      'actorRole', event.actor_role,
      'actorDepartmentCode', event.actor_department_code,
      'eventType', event.event_type,
      'fromStatus', event.from_status,
      'toStatus', event.to_status,
      'changedFields', to_jsonb(event.changed_fields),
      'occurredAt', event.occurred_at
    ) ORDER BY event.occurred_at DESC, event.id DESC)
    FROM private.business_item_activity AS event
    WHERE event.organization_id = actor.organization_id AND event.item_id = item.id
  ), '[]'::jsonb);
END
$function$;
REVOKE ALL ON FUNCTION public.get_business_item_activity(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_business_item_activity(uuid) TO authenticated;
