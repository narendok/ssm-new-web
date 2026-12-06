-- SSM HR Automation Flow Schema, RLS & Storage Buckets

CREATE SEQUENCE IF NOT EXISTS public.hr_offer_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.hr_certificate_number_seq START 1;

-- Helper to check if current user is an Admin or HR/HROPS Department Lead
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
            FROM public.department_role_assignments dra
            JOIN public.department_roles dr ON dr.id = dra.role_id
            JOIN public.departments d ON d.id = dr.department_id
            WHERE dra.member_id = om.id
              AND dra.active = true
              AND upper(coalesce(d.code, '')) IN ('HR', 'HROPS')
          )
        )
      )
  );
$$;

-- 1. Vacancies (/admin/jobs & /careers)
CREATE TABLE IF NOT EXISTS public.hr_vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  track text NOT NULL CHECK (track IN ('internship', 'job')),
  department text NOT NULL DEFAULT 'Engineering',
  location text NOT NULL DEFAULT 'Kanpur',
  employment_type text NOT NULL DEFAULT 'Full-time',
  stipend_or_ctc text NOT NULL DEFAULT '',
  duration text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  requirements text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_vacancies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active vacancies"
  ON public.hr_vacancies FOR SELECT
  USING (is_active = true OR public.is_hr_automation_admin());

CREATE POLICY "HR admins can manage vacancies"
  ON public.hr_vacancies FOR ALL
  USING (public.is_hr_automation_admin())
  WITH CHECK (public.is_hr_automation_admin());

-- 2. Applications (/careers & /admin/applications)
CREATE TABLE IF NOT EXISTS public.hr_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vacancy_id uuid REFERENCES public.hr_vacancies(id) ON DELETE SET NULL,
  track text NOT NULL CHECK (track IN ('internship', 'job')),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  college text NOT NULL DEFAULT '',
  branch text NOT NULL DEFAULT '',
  graduation_year text NOT NULL DEFAULT '',
  linkedin_url text NOT NULL DEFAULT '',
  domain_of_interest text NOT NULL,
  resume_path text NOT NULL,
  resume_filename text NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Reviewing', 'Shortlisted', 'Rejected', 'Hired')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HR admins can manage applications"
  ON public.hr_applications FOR ALL
  USING (public.is_hr_automation_admin())
  WITH CHECK (public.is_hr_automation_admin());

-- 3. Offer Letters (/admin/offer-letters)
CREATE TABLE IF NOT EXISTS public.hr_offer_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_number text NOT NULL UNIQUE,
  application_id uuid REFERENCES public.hr_applications(id) ON DELETE SET NULL,
  candidate_name text NOT NULL,
  candidate_email text NOT NULL,
  domain text NOT NULL,
  joining_date date NOT NULL,
  duration text NOT NULL DEFAULT '6 Months',
  stipend text NOT NULL DEFAULT '',
  reporting_office text NOT NULL DEFAULT 'SSM Kanpur HQ',
  location text NOT NULL DEFAULT 'Kanpur',
  signatory_name text NOT NULL DEFAULT 'Shivendra Pratap Singh',
  signatory_title text NOT NULL DEFAULT 'CEO & Founder',
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Sent')),
  sent_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_offer_letters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HR admins can manage offer letters"
  ON public.hr_offer_letters FOR ALL
  USING (public.is_hr_automation_admin())
  WITH CHECK (public.is_hr_automation_admin());

-- 4. Internship Certificates (/admin/certificates & /verify/:certificateNo)
CREATE TABLE IF NOT EXISTS public.hr_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_no text NOT NULL UNIQUE,
  application_id uuid REFERENCES public.hr_applications(id) ON DELETE SET NULL,
  student_name text NOT NULL,
  student_email text NOT NULL DEFAULT '',
  domain text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  duration_label text NOT NULL,
  template_id text NOT NULL DEFAULT 'classic_diagonal'
    CHECK (template_id IN ('classic_diagonal', 'modern_band', 'elegant_border', 'minimal_sidebar', 'corporate_card')),
  stamp_url text NOT NULL DEFAULT '',
  include_dpiit_badge boolean NOT NULL DEFAULT true,
  include_msme_badge boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Revoked')),
  emailed_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can verify certificates" ON public.hr_certificates;
DROP POLICY IF EXISTS "HR admins can manage certificates" ON public.hr_certificates;
CREATE POLICY "HR admins can manage certificates"
  ON public.hr_certificates FOR ALL
  USING (public.is_hr_automation_admin())
  WITH CHECK (public.is_hr_automation_admin());

-- Public certificate verification RPC exposing ONLY approved public fields (no email/application_id)
CREATE OR REPLACE FUNCTION public.verify_hr_certificate(p_certificate_no text)
RETURNS TABLE (
  certificate_no text,
  student_name text,
  domain text,
  start_date date,
  end_date date,
  duration_label text,
  status text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.certificate_no,
    c.student_name,
    c.domain,
    c.start_date,
    c.end_date,
    c.duration_label,
    c.status,
    c.created_at
  FROM public.hr_certificates c
  WHERE upper(c.certificate_no) = upper(trim(p_certificate_no))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.verify_hr_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_hr_certificate(text) TO anon, authenticated;

-- 5. Branding & Stamp Settings
CREATE TABLE IF NOT EXISTS public.hr_branding_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL DEFAULT 'SSM',
  office_address text NOT NULL DEFAULT 'Kanpur, Uttar Pradesh, India',
  signatory_name text NOT NULL DEFAULT 'Shivendra Pratap Singh',
  signatory_title text NOT NULL DEFAULT 'CEO & Founder',
  stamp_path text NOT NULL DEFAULT '',
  logo_path text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_branding_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read branding settings"
  ON public.hr_branding_settings FOR SELECT
  USING (true);

CREATE POLICY "HR admins can update branding settings"
  ON public.hr_branding_settings FOR ALL
  USING (public.is_hr_automation_admin())
  WITH CHECK (public.is_hr_automation_admin());

-- 6. Multi-Provider SMTP Configurations (/admin/emails)
CREATE TABLE IF NOT EXISTS public.hr_smtp_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('zoho', 'gmail', 'outlook', 'custom')),
  label text NOT NULL,
  host text NOT NULL,
  port integer NOT NULL DEFAULT 465,
  secure boolean NOT NULL DEFAULT true,
  username text NOT NULL,
  encrypted_password text NOT NULL,
  from_name text NOT NULL DEFAULT 'SSM HR',
  from_email text NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_smtp_configs ENABLE ROW LEVEL SECURITY;

-- Browser sessions may read only non-secret SMTP metadata. Mutations and secret reads
-- happen through authenticated server functions / the service-role Edge Function.
REVOKE ALL ON public.hr_smtp_configs FROM anon, authenticated;
GRANT SELECT (id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_by, updated_at)
  ON public.hr_smtp_configs TO authenticated;
CREATE POLICY "HR admins can view smtp metadata"
  ON public.hr_smtp_configs FOR SELECT
  USING (public.is_hr_automation_admin());

-- 7. Email Logs & Operational Audit Trail (/admin/activity)
CREATE TABLE IF NOT EXISTS public.hr_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  actor_email text NOT NULL DEFAULT '',
  recipient_email text NOT NULL,
  subject text NOT NULL,
  provider text NOT NULL,
  entity_type text NOT NULL DEFAULT 'general',
  entity_id uuid,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 1,
  error_message text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HR admins can view email logs"
  ON public.hr_email_logs FOR SELECT
  USING (public.is_hr_automation_admin());

CREATE TABLE IF NOT EXISTS public.hr_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  actor_email text NOT NULL DEFAULT '',
  action_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL DEFAULT '',
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HR admins can view activity logs"
  ON public.hr_activity_logs FOR SELECT
  USING (public.is_hr_automation_admin());

CREATE POLICY "HR admins can append activity logs"
  ON public.hr_activity_logs FOR INSERT
  WITH CHECK (public.is_hr_automation_admin());

-- Helper RPCs for sequential IDs (restricted to HR admins)
CREATE OR REPLACE FUNCTION public.next_hr_offer_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_hr_automation_admin() THEN
    RAISE EXCEPTION 'HR_ADMIN_REQUIRED';
  END IF;
  RETURN 'SSM-OFF-' || lpad(nextval('public.hr_offer_number_seq')::text, 3, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.next_hr_offer_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_hr_offer_number() TO authenticated;

CREATE OR REPLACE FUNCTION public.next_hr_certificate_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_hr_automation_admin() THEN
    RAISE EXCEPTION 'HR_ADMIN_REQUIRED';
  END IF;
  RETURN 'SSM-INT-' || lpad(nextval('public.hr_certificate_number_seq')::text, 3, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.next_hr_certificate_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_hr_certificate_number() TO authenticated;

-- Storage Buckets: resumes (private) & hr-assets (public for stamps/logos)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('resumes', 'resumes', false, 5242880, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('hr-assets', 'hr-assets', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "HR admins can read resumes"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'resumes' AND public.is_hr_automation_admin());

CREATE POLICY "Public can read hr-assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'hr-assets');

CREATE POLICY "HR admins can upload hr-assets"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'hr-assets' AND public.is_hr_automation_admin());
