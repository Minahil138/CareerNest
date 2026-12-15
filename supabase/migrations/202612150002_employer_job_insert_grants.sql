-- CareerNest: Employer job insert column grants
-- Add the existing employer job fields used by the Employer API.
-- Existing RLS and moderation/status behavior remain unchanged.

BEGIN;

GRANT INSERT (
    type,
    qualifications,
    skills
) ON public.jobs TO authenticated;

COMMIT;
