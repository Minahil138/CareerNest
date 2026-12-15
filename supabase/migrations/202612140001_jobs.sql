
-- CareerNest: Migration 003
-- Jobs table: employer and external listings

CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Job ownership and source
    employer_id UUID
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    kind TEXT NOT NULL DEFAULT 'employer'
        CHECK (kind IN ('employer', 'external')),

    source TEXT NOT NULL DEFAULT 'employer'
        CHECK (length(trim(source)) > 0),

    source_job_id TEXT,

    -- Company information
    company TEXT NOT NULL
        CHECK (length(trim(company)) > 0),

    company_initial TEXT,
    company_description TEXT,
    company_website TEXT,
    company_logo_url TEXT,

    -- Job information
    title TEXT NOT NULL
        CHECK (char_length(title) BETWEEN 2 AND 180),

    description TEXT NOT NULL,

    responsibilities JSONB NOT NULL DEFAULT '[]'::jsonb,
    requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
    qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,

    location TEXT,
    type TEXT NOT NULL,
    employment_type TEXT,

    -- Category
    category_id TEXT
        REFERENCES public.job_categories(id) ON DELETE SET NULL,

    category TEXT,
    category_selection TEXT,

    -- Salary information
    salary_type TEXT,
    currency TEXT,
    salary_amount NUMERIC(14, 2),
    salary TEXT,

    -- Application information
    application_url TEXT,
    source_url TEXT,

    -- Moderation and availability
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'approved',
                'rejected',
                'active',
                'closed',
                'expired'
            )
        ),

    rejection_reason TEXT,

    published_at TIMESTAMPTZ,
    deadline TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Source ownership validation
    CONSTRAINT jobs_source_kind_check CHECK (
        (
            kind = 'employer'
            AND source = 'employer'
            AND employer_id IS NOT NULL
        )
        OR
        (
            kind = 'external'
            AND source <> 'employer'
            AND employer_id IS NULL
        )
    ),

    -- External records must have a provider ID
    CONSTRAINT jobs_external_source_id_check CHECK (
        kind <> 'external'
        OR source_job_id IS NOT NULL
    ),

    -- External job IDs must be unique per provider
    CONSTRAINT jobs_salary_amount_check CHECK (
        salary_amount IS NULL OR salary_amount >= 0
    )
);


-- Prevent duplicate external listings
CREATE UNIQUE INDEX jobs_external_source_unique_idx
ON public.jobs (source, source_job_id)
WHERE source_job_id IS NOT NULL;


-- Performance indexes
CREATE INDEX jobs_employer_id_idx
ON public.jobs (employer_id);

CREATE INDEX jobs_category_id_idx
ON public.jobs (category_id);

CREATE INDEX jobs_status_idx
ON public.jobs (status);

CREATE INDEX jobs_created_at_idx
ON public.jobs (created_at DESC);

CREATE INDEX jobs_deadline_idx
ON public.jobs (deadline);


-- Automatically update updated_at
CREATE TRIGGER set_jobs_updated_at
BEFORE UPDATE ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable Row Level Security
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.jobs FROM anon, authenticated;

-- Public visitors can view active listings
CREATE POLICY "Anyone can view active jobs"
ON public.jobs
FOR SELECT
TO anon, authenticated
USING (status = 'active');

-- Employers can view their own listings
CREATE POLICY "Employers can view own jobs"
ON public.jobs
FOR SELECT
TO authenticated
USING (employer_id = (SELECT auth.uid()));

GRANT SELECT ON public.jobs TO anon, authenticated;
