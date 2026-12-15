-- CareerNest: Employer job update column grants
-- Add the existing job fields exposed by the Employer job edit API.
-- Moderation, ownership, source, and status columns remain protected.

BEGIN;

GRANT UPDATE (
    qualifications,
    skills,
    type,
    category,
    category_selection
) ON public.jobs TO authenticated;

GRANT INSERT (
    category,
    category_selection
) ON public.jobs TO authenticated;

COMMIT;
