DO $migration$
DECLARE
  definition text := pg_get_functiondef('private.sync_pinned_lifecycle_work()'::regprocedure);
  old_guard text := $old$IF NEW.fields->>'lifecycleBaseline' IS DISTINCT FROM OLD.fields->>'lifecycleBaseline' THEN[[:space:]]+RAISE EXCEPTION 'BASELINE_MIGRATION_REQUIRES_REVIEW';[[:space:]]+END IF;$old$;
  reviewed_guard text := $new$IF NEW.fields->>'lifecycleBaseline' IS DISTINCT FROM OLD.fields->>'lifecycleBaseline'
      AND NOT EXISTS (
        SELECT 1 FROM private.project_lifecycle_decisions AS decision
        WHERE decision.project_id = NEW.id
          AND decision.organization_id = NEW.organization_id
          AND decision.action = 'migrate_baseline'
          AND decision.previous_baseline IS NOT DISTINCT FROM OLD.fields->>'lifecycleBaseline'
          AND decision.next_baseline = NEW.fields->>'lifecycleBaseline'
          AND decision.created_by = auth.uid()
          AND decision.transaction_id = txid_current()
      ) THEN
      RAISE EXCEPTION 'BASELINE_MIGRATION_REQUIRES_REVIEW';
    END IF;$new$;
BEGIN
  IF strpos(definition, reviewed_guard) > 0 THEN
    RETURN;
  END IF;
  IF definition !~ old_guard THEN
    RAISE EXCEPTION 'Unexpected pinned lifecycle guard definition';
  END IF;
  EXECUTE regexp_replace(definition, old_guard, reviewed_guard);
END;
$migration$;
