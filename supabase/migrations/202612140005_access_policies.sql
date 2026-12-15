
-- CareerNest: Security Migration 005
-- Client access policies

BEGIN;

-- ==========================================
-- PROFILES
-- ==========================================

CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));


-- ==========================================
-- COMPANIES
-- ==========================================

CREATE POLICY "Employers can create own company"
ON public.companies
FOR INSERT TO authenticated
WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'employer'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "Employers can update own company"
ON public.companies
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Admins can view all companies"
ON public.companies
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

GRANT INSERT (
    owner_id, name, description, industry,
    website, location, contact_email,
    logo_file_name, logo_storage_path, is_public
) ON public.companies TO authenticated;

GRANT UPDATE (
    name, description, industry, website,
    location, contact_email, logo_file_name,
    logo_storage_path, is_public
) ON public.companies TO authenticated;


-- ==========================================
-- JOBS
-- ==========================================

CREATE POLICY "Employers can view own jobs"
ON public.jobs
FOR SELECT TO authenticated
USING (employer_id = (SELECT auth.uid()));

CREATE POLICY "Employers can create own jobs"
ON public.jobs
FOR INSERT TO authenticated
WITH CHECK (
    employer_id = (SELECT auth.uid())
    AND source = 'employer'
    AND EXISTS (
        SELECT 1
        FROM public.companies c
        WHERE c.owner_id = (SELECT auth.uid())
          AND c.verification_status = 'verified'
          AND c.account_status = 'active'
    )
);

CREATE POLICY "Employers can update own jobs"
ON public.jobs
FOR UPDATE TO authenticated
USING (
    employer_id = (SELECT auth.uid())
    AND source = 'employer'
)
WITH CHECK (
    employer_id = (SELECT auth.uid())
    AND source = 'employer'
);

CREATE POLICY "Admins can view all jobs"
ON public.jobs
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

CREATE POLICY "Public can view approved active jobs"
ON public.jobs
FOR SELECT TO anon, authenticated
USING (status IN ('approved', 'active'));

GRANT SELECT ON public.jobs TO anon, authenticated;

GRANT INSERT (
    employer_id, source, title, company,
    description, responsibilities, requirements,
    location, employment_type, category_id,
    salary, application_url, source_url, deadline
) ON public.jobs TO authenticated;

GRANT UPDATE (
    title, company, description, responsibilities,
    requirements, location, employment_type,
    category_id, salary, application_url,
    source_url, deadline
) ON public.jobs TO authenticated;


-- ==========================================
-- APPLICATIONS
-- ==========================================

CREATE POLICY "Students can view own applications"
ON public.applications
FOR SELECT TO authenticated
USING (job_hunter_id = (SELECT auth.uid()));

CREATE POLICY "Employers can view their job applications"
ON public.applications
FOR SELECT TO authenticated
USING (
    employer_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = job_id
          AND j.employer_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Students can submit applications"
ON public.applications
FOR INSERT TO authenticated
WITH CHECK (
    job_hunter_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'student'
          AND p.account_status = 'active'
    )
    AND EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = job_id
          AND j.employer_id = applications.employer_id
          AND j.status IN ('approved', 'active')
    )
);

CREATE POLICY "Admins can view all applications"
ON public.applications
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

GRANT SELECT ON public.applications TO authenticated;

GRANT INSERT (
    job_id, job_hunter_id, employer_id,
    cover_letter, resume_path
) ON public.applications TO authenticated;

-- Employers can change application status, not ownership.
CREATE POLICY "Employers can update applicant status"
ON public.applications
FOR UPDATE TO authenticated
USING (
    employer_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = job_id
          AND j.employer_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    employer_id = (SELECT auth.uid())
);

GRANT UPDATE (status) ON public.applications TO authenticated;


-- ==========================================
-- SAVED JOBS
-- ==========================================

CREATE POLICY "Students can view own saved jobs"
ON public.saved_jobs
FOR SELECT TO authenticated
USING (job_hunter_id = (SELECT auth.uid()));

CREATE POLICY "Students can save own jobs"
ON public.saved_jobs
FOR INSERT TO authenticated
WITH CHECK (
    job_hunter_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'student'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "Students can remove own saved jobs"
ON public.saved_jobs
FOR DELETE TO authenticated
USING (job_hunter_id = (SELECT auth.uid()));

CREATE POLICY "Admins can view saved jobs"
ON public.saved_jobs
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

GRANT SELECT, INSERT, DELETE
ON public.saved_jobs TO authenticated;


-- ==========================================
-- REPORTS
-- ==========================================

CREATE POLICY "Users can submit own reports"
ON public.reports
FOR INSERT TO authenticated
WITH CHECK (reporter_id = (SELECT auth.uid()));

CREATE POLICY "Users can view own reports"
ON public.reports
FOR SELECT TO authenticated
USING (reporter_id = (SELECT auth.uid()));

CREATE POLICY "Admins can view all reports"
ON public.reports
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

GRANT SELECT, INSERT ON public.reports TO authenticated;

GRANT INSERT (
    reporter_id, job_id, reason, details
) ON public.reports TO authenticated;


-- ==========================================
-- NOTIFICATIONS
-- ==========================================

CREATE POLICY "Users can view own notifications"
ON public.notifications
FOR SELECT TO authenticated
USING (recipient_id = (SELECT auth.uid()));

CREATE POLICY "Users can mark own notifications read"
ON public.notifications
FOR UPDATE TO authenticated
USING (recipient_id = (SELECT auth.uid()))
WITH CHECK (recipient_id = (SELECT auth.uid()));

CREATE POLICY "Admins can view notifications"
ON public.notifications
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;


-- ==========================================
-- ADMIN LOGS AND EXTERNAL JOB CHECKS
-- ==========================================

-- No direct client grants are provided.
-- These tables must be written through trusted
-- backend operations using the service role.

-- Existing RLS remains enabled.

COMMIT;
