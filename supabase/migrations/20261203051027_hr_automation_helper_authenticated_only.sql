-- The HR authorization helper is called by authenticated RLS policies and
-- server routes. Keep it unavailable to anonymous API clients.
REVOKE ALL ON FUNCTION public.is_hr_automation_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_hr_automation_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_hr_automation_admin() TO authenticated;
