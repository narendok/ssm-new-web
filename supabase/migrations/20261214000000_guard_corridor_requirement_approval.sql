-- Required corridor scope needs both an evaluator and agreed behavior at baseline approval.
CREATE FUNCTION private.guard_corridor_requirement_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status <> 'Approved' OR OLD.status = 'Approved' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(NEW.custom_parameters) AS parameter(item)
    CROSS JOIN LATERAL (
      SELECT NEW.parameter_values -> (parameter.item ->> 'id') AS value
    ) AS selected
    WHERE parameter.item ->> 'label' LIKE 'INT-0626 · %'
      AND coalesce((selected.value ->> 'required')::boolean, true)
      AND coalesce(selected.value ->> 'finalValue', '') !~ '^(Device firmware|Fleet application) [|] [[:space:]]*[^[:space:]]'
  ) THEN
    RAISE EXCEPTION 'INPUT_CORRIDOR_EVALUATOR_REQUIRED: Choose a corridor evaluator and agree the behavior for INT-0626.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_corridor_requirement_approval() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER project_input_sheets_require_corridor_evaluator
BEFORE UPDATE OF status ON public.project_input_sheets
FOR EACH ROW
EXECUTE FUNCTION private.guard_corridor_requirement_approval();
