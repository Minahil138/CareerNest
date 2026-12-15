-- CareerNest: Application insert column grants
-- Add only the application snapshot columns needed by authenticated student inserts.
-- Existing RLS and the status default remain unchanged.

BEGIN;

GRANT INSERT (
    job_title,
    company,
    student_name,
    student_email,
    resume_name
) ON public.applications TO authenticated;

COMMIT;
