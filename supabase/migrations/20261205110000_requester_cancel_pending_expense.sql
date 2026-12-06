-- Let the original requester cancel only an expense that has not passed its
-- approval gates. The shared mutation keeps version checks, retry idempotency,
-- transaction locking, visibility checks, and activity/notification triggers.
DO $migration$
DECLARE
  fn text;
  marker text := $marker$ELSIF p_action IN ('approve_expense','reject_expense','post_expense') THEN$marker$;
  replacement text := $replacement$ELSIF p_action='cancel_expense' THEN
  IF i.kind IS DISTINCT FROM 'expense' THEN RAISE EXCEPTION 'EXPENSE_REQUIRED'; END IF;
  IF i.owner_id IS DISTINCT FROM mid THEN RAISE EXCEPTION 'EXPENSE_OWNER_REQUIRED'; END IF;
  next_state:=i.payload->>'status';
  IF next_state IS NULL OR next_state NOT IN ('Pending_Dept_Review','Pending_Procurement','Pending_Finance','Pending_Admin','Pending_Policy_Exception') THEN
   RAISE EXCEPTION 'EXPENSE_CANCELLATION_STATE_DENIED';
  END IF;
  IF length(trim(COALESCE(data->>'reason','')))<3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  data:=i.payload||jsonb_build_object('status','Cancelled','cancellationReason',trim(data->>'reason'),'cancelledBy',mid,'cancelledAt',now(),'updatedAt',now());
  UPDATE business_items SET payload=data,version=version+1,updated_at=now() WHERE id=i.id;
 $replacement$||marker;
BEGIN
  fn := pg_get_functiondef('public.mutate_business_workspace(text,jsonb,uuid)'::regprocedure);
  IF length(fn)-length(replace(fn, marker, '')) <> length(marker) THEN
    RAISE EXCEPTION 'EXPENSE_CANCEL_PATCH_PRECONDITION';
  END IF;
  fn := replace(fn, marker, replacement);
  IF position('EXPENSE_CANCELLATION_STATE_DENIED' IN fn)=0
    OR position('EXPENSE_OWNER_REQUIRED' IN fn)=0 THEN
    RAISE EXCEPTION 'EXPENSE_CANCEL_PATCH_FAILED';
  END IF;
  EXECUTE fn;
END
$migration$;

REVOKE ALL ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mutate_business_workspace(text,jsonb,uuid) TO authenticated;
