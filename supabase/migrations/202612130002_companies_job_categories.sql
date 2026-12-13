
-- CareerNest: Migration 002
-- Companies and job categories

-- 1. Companies table
CREATE TABLE public.companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id UUID NOT NULL UNIQUE
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    name TEXT NOT NULL
        CHECK (char_length(name) BETWEEN 1 AND 140),

    description TEXT
        CHECK (description IS NULL OR char_length(description) <= 4000),

    industry TEXT,
    website TEXT,
    location TEXT,
    contact_email TEXT,

    is_public BOOLEAN NOT NULL DEFAULT false,

    logo_file_name TEXT,
    logo_storage_path TEXT,

    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            verification_status IN ('pending', 'verified', 'rejected')
        ),

    account_status TEXT NOT NULL DEFAULT 'active'
        CHECK (
            account_status IN ('active', 'suspended')
        ),

    rejection_reason TEXT,
    reviewed_at TIMESTAMPTZ,

    reviewed_by UUID
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX companies_verification_status_idx
    ON public.companies (verification_status, account_status);

CREATE INDEX companies_owner_idx
    ON public.companies (owner_id);


-- Automatically update updated_at
CREATE TRIGGER set_companies_updated_at
BEFORE UPDATE ON public.companies
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable RLS
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.companies FROM anon, authenticated;

-- Owners can view their own company
CREATE POLICY "Owners can view own company"
ON public.companies
FOR SELECT
TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- Public can view approved public companies
CREATE POLICY "Public can view approved companies"
ON public.companies
FOR SELECT
TO anon, authenticated
USING (
    is_public = true
    AND verification_status = 'verified'
    AND account_status = 'active'
);

GRANT SELECT ON public.companies TO anon, authenticated;


-- 2. Job categories table
CREATE TABLE public.job_categories (
    id TEXT PRIMARY KEY,

    name TEXT NOT NULL UNIQUE
        CHECK (char_length(name) BETWEEN 1 AND 80),

    is_active BOOLEAN NOT NULL DEFAULT true,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX job_categories_active_name_idx
    ON public.job_categories (is_active, name);


CREATE TRIGGER set_job_categories_updated_at
BEFORE UPDATE ON public.job_categories
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable RLS
ALTER TABLE public.job_categories ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.job_categories FROM anon, authenticated;

-- Everyone can read active categories
CREATE POLICY "Anyone can view active categories"
ON public.job_categories
FOR SELECT
TO anon, authenticated
USING (is_active = true);

GRANT SELECT ON public.job_categories TO anon, authenticated;
