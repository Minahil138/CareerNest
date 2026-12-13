
-- CareerNest: Migration 001
-- Profiles and Supabase Auth integration

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE RESTRICT,

    email TEXT NOT NULL
        CHECK (length(trim(email)) > 0),

    display_name TEXT NOT NULL
        CHECK (char_length(display_name) BETWEEN 2 AND 100),

    role TEXT NOT NULL DEFAULT 'student'
        CHECK (role IN ('student', 'employer', 'admin')),

    account_status TEXT NOT NULL DEFAULT 'active'
        CHECK (account_status IN ('active', 'suspended')),

    phone TEXT,
    education TEXT,

    skills TEXT[] NOT NULL DEFAULT '{}',
    interests TEXT[] NOT NULL DEFAULT '{}',

    resume_name TEXT,
    resume_type TEXT
        CHECK (
            resume_type IS NULL OR
            resume_type IN (
                'application/pdf',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
        ),

    resume_size BIGINT
        CHECK (
            resume_size IS NULL OR
            resume_size BETWEEN 1 AND 5242879
        ),

    profile_picture_name TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Case-insensitive email uniqueness
CREATE UNIQUE INDEX profiles_email_unique_idx
    ON public.profiles (lower(email));

-- Role and account-status lookup
CREATE INDEX profiles_role_status_idx
    ON public.profiles (role, account_status);


-- Automatically create a profile after Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    requested_role TEXT;
    requested_name TEXT;
BEGIN
    requested_role := lower(
        coalesce(NEW.raw_user_meta_data ->> 'role', 'student')
    );

    -- Public registration can never create an admin.
    IF requested_role NOT IN ('student', 'employer') THEN
        requested_role := 'student';
    END IF;

    requested_name := coalesce(
        nullif(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
        nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
        split_part(coalesce(NEW.email, ''), '@', 1)
    );

    IF char_length(requested_name) NOT BETWEEN 2 AND 100 THEN
        requested_name := 'New User';
    END IF;

    INSERT INTO public.profiles (
        id,
        email,
        display_name,
        role
    )
    VALUES (
        NEW.id,
        NEW.email,
        requested_name,
        requested_role
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();


-- Keep profile email synchronized with Supabase Auth
CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.profiles
    SET
        email = NEW.email,
        updated_at = now()
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_email_updated
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
WHEN (OLD.email IS DISTINCT FROM NEW.email)
EXECUTE FUNCTION public.sync_profile_email();


-- Keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Remove default client table privileges
REVOKE ALL ON public.profiles FROM anon, authenticated;

-- Users can read only their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (id = (SELECT auth.uid()));

-- Users can update only their own profile
CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

-- Grant only the profile fields users are allowed to edit
GRANT SELECT ON public.profiles TO authenticated;

GRANT UPDATE (
    display_name,
    phone,
    education,
    skills,
    interests,
    resume_name,
    resume_type,
    resume_size,
    profile_picture_name
)
ON public.profiles TO authenticated;
