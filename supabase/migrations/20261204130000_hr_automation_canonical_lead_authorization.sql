-- Make the HR automation authorization helper honor the same canonical
-- department lead pointer used by the portal, while keeping access limited to
-- organization admins and HR/HROPS leads.
CREATE OR REPLACE FUNCTION public.is_hr_automation_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.user_id = auth.uid()
      AND om.active = true
      AND (
        om.role = 'admin'
        OR (
          om.role = 'department_lead'
          AND EXISTS (
            SELECT 1
            FROM public.departments d
            WHERE d.organization_id = om.organization_id
              AND d.active = true
              AND upper(coalesce(d.code, '')) IN ('HR', 'HROPS')
              AND (
                d.lead_member_id = om.id
                OR EXISTS (
                  SELECT 1
                  FROM public.department_role_assignments dra
                  JOIN public.department_roles dr ON dr.id = dra.role_id
                  WHERE dra.member_id = om.id
                    AND dra.active = true
                    AND dr.active = true
                    AND dr.organization_id = om.organization_id
                    AND dr.department_id = d.id
                )
              )
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_hr_automation_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_hr_automation_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_hr_automation_admin() TO authenticated;
