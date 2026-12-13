CREATE OR REPLACE FUNCTION private.is_draft_engineering_source(record_type text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
 SELECT lower(trim(record_type)) IN (
  'schematic', 'schematic pdf', 'bom', 'bill of materials', 'pinout', 'pinout schedule', 'connector pinout',
  'fixture drawing', 'fixture wiring', 'jig wiring', 'station wiring',
  'firmware release', 'firmware binary', 'firmware build',
  'station calibration review', 'station qualification review', 'certificate',
  'test specification', 'test limits'
 );
$$;
