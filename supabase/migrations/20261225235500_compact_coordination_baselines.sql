-- Only compact the caller's already authorized result. No cross-session cache.
CREATE OR REPLACE FUNCTION public.get_compact_project_coordination()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  WITH source AS MATERIALIZED (SELECT public.get_project_coordination() AS payload),
  entries AS MATERIALIZED (
    SELECT item, pos, CASE WHEN jsonb_typeof(item #> '{fields,lifecycleBaseline}') = 'string'
      THEN item #>> '{fields,lifecycleBaseline}' END AS baseline
    FROM source, jsonb_array_elements(payload->'records') WITH ORDINALITY AS r(item,pos)
  ), numbered AS (
    SELECT *, min(pos) OVER (PARTITION BY baseline COLLATE "C") AS first_pos FROM entries
  )
  SELECT jsonb_build_object('data', payload - 'records' || jsonb_build_object('records',
    COALESCE((SELECT jsonb_agg(CASE WHEN baseline IS NULL THEN item
      ELSE jsonb_set(item,'{fields,lifecycleBaseline}',to_jsonb(first_pos::text)) END ORDER BY pos)
      FROM numbered),'[]'::jsonb)),
    'baselines',COALESCE((SELECT jsonb_object_agg(pos::text,baseline) FROM numbered
      WHERE baseline IS NOT NULL AND pos=first_pos),'{}'::jsonb)) FROM source
$$;
REVOKE ALL ON FUNCTION public.get_compact_project_coordination() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_compact_project_coordination() TO authenticated;
