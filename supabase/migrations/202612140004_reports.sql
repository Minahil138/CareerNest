
-- CareerNest: Migration 006
-- Reports table

CREATE TABLE public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    reporter_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    job_id UUID NOT NULL
        REFERENCES public.jobs(id) ON DELETE RESTRICT,

    reason TEXT NOT NULL
        CHECK (char_length(trim(reason)) BETWEEN 2 AND 150),

    details TEXT
        CHECK (details IS NULL OR char_length(details) <= 3000),

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'under_review',
                'resolved',
                'dismissed'
            )
        ),

    resolved_at TIMESTAMPTZ,

    resolved_by UUID
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT reports_resolution_check CHECK (
        (
            status IN ('resolved', 'dismissed')
            AND resolved_at IS NOT NULL
        )
        OR
        (
            status NOT IN ('resolved', 'dismissed')
            AND resolved_at IS NULL
        )
    )
);


-- Performance indexes
CREATE INDEX reports_reporter_idx
ON public.reports (reporter_id);

CREATE INDEX reports_job_idx
ON public.reports (job_id);

CREATE INDEX reports_status_created_idx
ON public.reports (status, created_at DESC);


-- Automatically update timestamps
CREATE TRIGGER set_reports_updated_at
BEFORE UPDATE ON public.reports
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable Row Level Security
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Keep client access disabled until dedicated
-- student and administrator policies are implemented.
REVOKE ALL ON public.reports FROM anon, authenticated;
