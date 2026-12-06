-- Add lookup indexes for the Shared TEST visibility path used by project input sheets.
-- These preserve existing RLS/visibility predicates and only reduce repeated scans.
CREATE INDEX IF NOT EXISTS department_role_assignments_active_member_role_idx
  ON public.department_role_assignments (member_id, role_id)
  WHERE active;

CREATE INDEX IF NOT EXISTS approvals_record_scope_lookup_idx
  ON public.approvals (record_id, organization_id, reviewer_department_id, department_id);

CREATE INDEX IF NOT EXISTS operational_records_enquiry_source_lookup_idx
  ON public.operational_records (organization_id, (fields ->> 'enquiryId'))
  WHERE archived_at IS NULL AND fields ? 'enquiryId';
