
-- CareerNest: Migration 004
-- Applications table

CREATE TABLE public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    job_id UUID NOT NULL
        REFERENCES public.jobs(id) ON DELETE RESTRICT,

    job_hunter_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    employer_id UUID
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    -- Application information
    job_title TEXT NOT NULL,
    company TEXT NOT NULL,

    student_name TEXT,
    student_email TEXT,

    cover_letter TEXT,
    resume_name TEXT,
    resume_path TEXT,

    -- Application workflow
    status TEXT NOT NULL DEFAULT 'submitted'
        CHECK (
            status IN (
                'submitted',
                'under_review',
                'shortlisted',
                'interview',
                'accepted',
                'rejected'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- One application per student per job
    CONSTRAINT applications_unique_job_student
        UNIQUE (job_id, job_hunter_id)
);


-- Query performance indexes
CREATE INDEX applications_student_idx
ON public.applications (job_hunter_id);

CREATE INDEX applications_employer_idx
ON public.applications (employer_id);

CREATE INDEX applications_job_idx
ON public.applications (job_id);

CREATE INDEX applications_status_idx
ON public.applications (status);


-- Automatically update timestamps
CREATE TRIGGER set_applications_updated_at
BEFORE UPDATE ON public.applications
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable Row Level Security
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- No client access until the application-specific
-- security policies are implemented.
REVOKE ALL ON public.applications FROM anon, authenticated;
