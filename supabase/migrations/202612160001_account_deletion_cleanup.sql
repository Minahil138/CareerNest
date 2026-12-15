CREATE OR REPLACE FUNCTION public.cleanup_deleted_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    account_role TEXT;
    owned_job_ids UUID[];
BEGIN
    SELECT profiles.role
    INTO account_role
    FROM public.profiles
    WHERE profiles.id = OLD.id
    FOR UPDATE;

    IF account_role IS NULL OR account_role NOT IN ('student', 'employer') THEN
        RAISE EXCEPTION 'Only student and employer accounts can be deleted'
            USING ERRCODE = '42501';
    END IF;

    SELECT coalesce(array_agg(jobs.id), ARRAY[]::UUID[])
    INTO owned_job_ids
    FROM public.jobs
    WHERE jobs.employer_id = OLD.id;

    DELETE FROM public.applications
    WHERE job_hunter_id = OLD.id
       OR employer_id = OLD.id
       OR job_id = ANY(owned_job_ids);

    DELETE FROM public.saved_jobs
    WHERE job_hunter_id = OLD.id
       OR job_id = ANY(owned_job_ids);

    DELETE FROM public.reports
    WHERE reporter_id = OLD.id
       OR job_id = ANY(owned_job_ids);

    DELETE FROM public.notifications
    WHERE recipient_id = OLD.id;

    UPDATE public.reports
    SET resolved_by = NULL
    WHERE resolved_by = OLD.id;

    UPDATE public.companies
    SET reviewed_by = NULL
    WHERE reviewed_by = OLD.id;

    UPDATE public.platform_settings
    SET updated_by = NULL
    WHERE updated_by = OLD.id;

    DELETE FROM public.jobs
    WHERE employer_id = OLD.id;

    DELETE FROM public.companies
    WHERE owner_id = OLD.id;

    DELETE FROM public.profiles
    WHERE id = OLD.id;

    RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_deleted_account() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_deleted_cleanup ON auth.users;

CREATE TRIGGER on_auth_user_deleted_cleanup
BEFORE DELETE ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.cleanup_deleted_account();
