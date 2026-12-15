
-- CareerNest: Migration 005
-- Saved Jobs

CREATE TABLE public.saved_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    job_hunter_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    job_id UUID NOT NULL
        REFERENCES public.jobs(id) ON DELETE RESTRICT,

    -- Preserve external listing information
    -- even if the provider removes the original job.
    job_snapshot JSONB,

    saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- A student can save a particular job only once.
    CONSTRAINT saved_jobs_unique_student_job
        UNIQUE (job_hunter_id, job_id),

    -- Snapshots must be JSON objects when provided.
    CONSTRAINT saved_jobs_snapshot_object_check
        CHECK (
            job_snapshot IS NULL
            OR jsonb_typeof(job_snapshot) = 'object'
        )
);


-- Performance indexes
CREATE INDEX saved_jobs_student_saved_idx
ON public.saved_jobs (job_hunter_id, saved_at DESC);

CREATE INDEX saved_jobs_job_idx
ON public.saved_jobs (job_id);


-- Enable RLS
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;

-- No client access until dedicated policies are implemented.
REVOKE ALL ON public.saved_jobs FROM anon, authenticated;
