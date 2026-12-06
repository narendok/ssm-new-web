-- A reviewer can return a pending expense to its owner with a reason. The
-- owner may correct the request and resubmit it to the exact interrupted step.
-- All changes use the existing transaction/idempotency/visibility contract.

ALTER TABLE private.business_item_activity
  DROP CONSTRAINT IF EXISTS business_item_activity_event_type_check;
ALTER TABLE private.business_item_activity
  ADD CONSTRAINT business_item_activity_event_type_check
  CHECK (event_type IN ('raised','routed','approved','rejected','settled','cancelled','updated','sent_back','resubmitted','remark'));
ALTER TABLE private.business_item_activity ADD COLUMN details text;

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
  event_details text;
  changed text[] := '{}'::text[];
BEGIN
  IF NEW.kind <> 'expense' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.payload IS NOT DISTINCT FROM OLD.payload THEN RETURN NEW; END IF;

  SELECT * INTO actor FROM public.resolve_test_membership();
  previous_status := CASE WHEN TG_OP = 'UPDATE' THEN OLD.payload->>'status' ELSE NULL END;
  current_status := NEW.payload->>'status';
  event_details := NULL;
  IF TG_OP = 'INSERT' THEN
    event_name := 'raised';
  ELSIF NEW.payload->>'lastRemark' IS DISTINCT FROM OLD.payload->>'lastRemark'
    OR NEW.payload->>'lastRemarkAt' IS DISTINCT FROM OLD.payload->>'lastRemarkAt' THEN
    event_name := 'remark';
    event_details := NULLIF(NEW.payload->>'lastRemark','');
  ELSIF current_status IS DISTINCT FROM previous_status THEN
    event_name := CASE
      WHEN current_status = 'Cancelled' THEN 'cancelled'
      WHEN previous_status = 'Returned' THEN 'resubmitted'
      WHEN current_status = 'Returned' THEN 'sent_back'
      WHEN current_status = 'Approved' THEN 'approved'
      WHEN current_status = 'Settled' THEN 'settled'
      WHEN current_status = 'Rejected' THEN 'rejected'
      ELSE 'routed'
    END;
  ELSE
    event_name := 'updated';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT COALESCE(array_agg(keys.key ORDER BY keys.key), '{}'::text[])
      INTO changed
    FROM (SELECT jsonb_object_keys(OLD.payload || NEW.payload) AS key) AS keys
    WHERE OLD.payload->keys.key IS DISTINCT FROM NEW.payload->keys.key;
  END IF;

  INSERT INTO private.business_item_activity (
    organization_id, item_id, actor_user_id, actor_member_id,
    actor_name, actor_role, actor_department_code,
    event_type, from_status, to_status, changed_fields, details
  ) VALUES (
    NEW.organization_id, NEW.id, auth.uid(), actor.membership_id,
    COALESCE(NULLIF(actor.display_name, ''), 'Workspace member'),
    COALESCE(NULLIF(actor.role::text, ''), 'service'), actor.department_code,
    event_name, previous_status, current_status, changed, event_details
  );
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.capture_business_item_activity() FROM PUBLIC, anon, authenticated;

DO $activity_reader$
DECLARE
  fn text;
  marker text := $marker$'changedFields', to_jsonb(event.changed_fields),$marker$;
BEGIN
  fn := pg_get_functiondef('public.get_business_item_activity(uuid)'::regprocedure);
  IF length(fn)-length(replace(fn,marker,''))<>length(marker) THEN
    RAISE EXCEPTION 'EXPENSE_ACTIVITY_DETAILS_PATCH_PRECONDITION';
  END IF;
  fn:=replace(fn,marker,marker||$replacement$ 'details', event.details,$replacement$);
  EXECUTE fn;
END
$activity_reader$;

DO $migration$
DECLARE
  fn text;
  suffix text;
  marker_pos integer;
  marker text := $marker$ELSIF p_action='cancel_expense' THEN$marker$;
  cancel_state text := $state$next_state NOT IN ('Pending_Dept_Review','Pending_Procurement','Pending_Finance','Pending_Admin','Pending_Policy_Exception')$state$;
  cancel_state_with_return text := $state$next_state NOT IN ('Pending_Dept_Review','Pending_Procurement','Pending_Finance','Pending_Admin','Pending_Policy_Exception','Returned')$state$;
  replacement text := $replacement$ELSIF p_action='add_expense_remark' THEN
  IF i.kind IS DISTINCT FROM 'expense' THEN RAISE EXCEPTION 'EXPENSE_REQUIRED'; END IF;
  IF length(trim(COALESCE(data->>'remark','')))<3 OR length(trim(data->>'remark'))>2000 THEN RAISE EXCEPTION 'EXPENSE_REMARK_INVALID'; END IF;
  data:=i.payload||jsonb_build_object('lastRemark',trim(data->>'remark'),'lastRemarkBy',mid,'lastRemarkAt',now(),'updatedAt',now());
  UPDATE business_items SET payload=data,version=version+1,updated_at=now() WHERE id=i.id;
 ELSIF p_action='send_back_expense' THEN
  IF i.kind IS DISTINCT FROM 'expense' THEN RAISE EXCEPTION 'EXPENSE_REQUIRED'; END IF;
  IF i.owner_id IS NOT DISTINCT FROM mid THEN RAISE EXCEPTION 'SELF_APPROVAL_DENIED'; END IF;
  next_state:=i.payload->>'status';
  IF NOT COALESCE((
    (next_state='Pending_Dept_Review' AND ((a.role='department_lead' AND i.department_id=private.shared_test_member_department(mid)) OR a.role='admin'))
    OR (next_state='Pending_Procurement' AND (is_proc OR a.role='admin'))
    OR (next_state IN ('Pending_Finance','Pending_Policy_Exception') AND is_fin)
    OR (next_state='Pending_Admin' AND a.role='admin')
  ),false) THEN RAISE EXCEPTION 'REVIEW_AUTHORITY_OR_STATE_DENIED'; END IF;
  IF length(trim(COALESCE(data->>'reason','')))<3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  data:=i.payload||jsonb_build_object('status','Returned','returnedFromStatus',next_state,'returnReason',trim(data->>'reason'),'returnedBy',mid,'returnedAt',now(),'editedAfterReturnAt',NULL,'updatedAt',now());
  UPDATE business_items SET payload=data,version=version+1,updated_at=now() WHERE id=i.id;
 ELSIF p_action='edit_expense' THEN
  IF i.kind IS DISTINCT FROM 'expense' THEN RAISE EXCEPTION 'EXPENSE_REQUIRED'; END IF;
  IF i.owner_id IS DISTINCT FROM mid THEN RAISE EXCEPTION 'EXPENSE_OWNER_REQUIRED'; END IF;
  next_state:=i.payload->>'status';
  IF NOT (
    (next_state='Returned') OR
    (next_state IN ('Pending_Dept_Review','Pending_Procurement','Pending_Finance','Pending_Admin','Pending_Policy_Exception')
      AND i.payload->>'departmentApprovedBy' IS NULL
      AND i.payload->>'procurementReviewedBy' IS NULL
      AND i.payload->>'financeApprovedBy' IS NULL
      AND i.payload->>'approvedBy' IS NULL
      AND i.payload->>'reviewedBy' IS NULL
      AND i.payload->>'policyExceptionReviewedBy' IS NULL)
  ) THEN RAISE EXCEPTION 'EXPENSE_EDIT_LOCKED'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(data) AS supplied(field) WHERE supplied.field NOT IN ('amount','currency','purpose','category','requiredDate')) THEN RAISE EXCEPTION 'EXPENSE_EDIT_FIELD_DENIED'; END IF;
  amount:=COALESCE(NULLIF(data->>'amount','')::numeric,(i.payload->>'amount')::numeric);
  IF amount IS NULL OR amount<=0 OR amount>1e12 THEN RAISE EXCEPTION 'INVALID_EXPENSE_AMOUNT'; END IF;
  IF COALESCE(data->>'currency',i.payload->>'currency','') !~ '^[A-Z]{3}$' THEN RAISE EXCEPTION 'INVALID_EXPENSE_CURRENCY'; END IF;
  IF length(trim(COALESCE(data->>'purpose',i.payload->>'purpose','')))<3 THEN RAISE EXCEPTION 'INVALID_EXPENSE_PURPOSE'; END IF;
  IF NULLIF(trim(COALESCE(data->>'category',i.payload->>'category','')),'') IS NULL
    OR NOT COALESCE((public.get_expense_catalogue(i.department_id)->'categories') ? COALESCE(data->>'category',i.payload->>'category'),false) THEN
    RAISE EXCEPTION 'INVALID_EXPENSE_CATEGORY';
  END IF;
  IF (COALESCE(data->>'requiredDate',i.payload->>'requiredDate'))::date IS NULL THEN RAISE EXCEPTION 'INVALID_EXPENSE_DATE'; END IF;
  data:=i.payload||data||jsonb_build_object('amount',amount,'editedBy',mid,'editedAt',now(),'updatedAt',now());
  IF next_state='Returned' THEN data:=data||jsonb_build_object('editedAfterReturnAt',now()); END IF;
  UPDATE business_items SET payload=data,version=version+1,updated_at=now() WHERE id=i.id;
 ELSIF p_action='resubmit_expense' THEN
  IF i.kind IS DISTINCT FROM 'expense' THEN RAISE EXCEPTION 'EXPENSE_REQUIRED'; END IF;
  IF i.owner_id IS DISTINCT FROM mid THEN RAISE EXCEPTION 'EXPENSE_OWNER_REQUIRED'; END IF;
  IF i.payload->>'status' IS DISTINCT FROM 'Returned' THEN RAISE EXCEPTION 'EXPENSE_NOT_RETURNED'; END IF;
  IF i.payload->>'editedAfterReturnAt' IS NULL THEN RAISE EXCEPTION 'EXPENSE_UPDATE_REQUIRED'; END IF;
  next_state:=i.payload->>'returnedFromStatus';
  IF next_state NOT IN ('Pending_Dept_Review','Pending_Procurement','Pending_Finance','Pending_Admin','Pending_Policy_Exception') THEN RAISE EXCEPTION 'EXPENSE_RESUBMIT_ROUTE_INVALID'; END IF;
  data:=i.payload||jsonb_build_object('status',next_state,'resubmittedAt',now(),'updatedAt',now());
  UPDATE business_items SET payload=data,version=version+1,updated_at=now() WHERE id=i.id;
 $replacement$||marker;
BEGIN
  fn := pg_get_functiondef('public.mutate_business_workspace(text,jsonb,uuid)'::regprocedure);
  IF length(fn)-length(replace(fn, marker, '')) <> length(marker) THEN
    RAISE EXCEPTION 'EXPENSE_RETURN_PATCH_PRECONDITION';
  END IF;
  fn := replace(fn, marker, replacement);
  marker_pos:=position(marker IN fn);
  IF marker_pos=0 OR length(substring(fn FROM marker_pos + length(marker)))-length(replace(substring(fn FROM marker_pos + length(marker)),cancel_state,''))<>length(cancel_state) THEN
    RAISE EXCEPTION 'EXPENSE_RETURN_CANCEL_PRECONDITION';
  END IF;
  suffix:=substring(fn FROM marker_pos + length(marker));
  fn:=substring(fn FROM 1 FOR marker_pos + length(marker) - 1)||replace(suffix,cancel_state,cancel_state_with_return);
  IF position('EXPENSE_EDIT_LOCKED' IN fn)=0 OR position('EXPENSE_UPDATE_REQUIRED' IN fn)=0 THEN
    RAISE EXCEPTION 'EXPENSE_RETURN_PATCH_FAILED';
  END IF;
  EXECUTE fn;
END
$migration$;

REVOKE ALL ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) TO authenticated;
