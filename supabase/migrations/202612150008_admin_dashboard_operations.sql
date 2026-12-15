BEGIN;

CREATE OR REPLACE FUNCTION public.admin_write_activity(
    p_action TEXT,
    p_entity_type TEXT,
    p_entity_id TEXT,
    p_description TEXT,
    p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.admin_activity_logs (
        admin_id, action, entity_type, entity_id, description, metadata
    )
    VALUES (
        (SELECT auth.uid()),
        p_action,
        p_entity_type,
        p_entity_id,
        p_description,
        COALESCE(p_metadata, '{}'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_write_activity(TEXT, TEXT, TEXT, TEXT, JSONB)
    FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.employer_has_active_company()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.companies AS companies
        JOIN public.profiles AS profiles ON profiles.id = companies.owner_id
        WHERE companies.owner_id = (SELECT auth.uid())
          AND companies.account_status = 'active'
          AND profiles.role = 'employer'
          AND profiles.account_status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION public.employer_has_active_company() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.employer_has_active_company() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_company_verification(
    p_company_id UUID,
    p_action TEXT,
    p_rejection_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    updated_company public.companies%ROWTYPE;
    activity_action TEXT;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    IF p_action IS NULL
       OR p_action NOT IN ('verified', 'rejected', 'suspended', 'active') THEN
        RAISE EXCEPTION 'Invalid company verification action.'
            USING ERRCODE = '22023';
    END IF;

    IF p_rejection_reason IS NOT NULL
       AND char_length(p_rejection_reason) > 1000 THEN
        RAISE EXCEPTION 'Rejection reason must be 1000 characters or fewer.'
            USING ERRCODE = '22023';
    END IF;

    IF p_action = 'rejected'
       AND NULLIF(btrim(COALESCE(p_rejection_reason, '')), '') IS NULL THEN
        RAISE EXCEPTION 'A rejection reason is required.'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.companies
    SET
        verification_status = CASE
            WHEN p_action IN ('verified', 'rejected') THEN p_action
            ELSE verification_status
        END,
        account_status = CASE
            WHEN p_action = 'suspended' THEN 'suspended'
            ELSE 'active'
        END,
        rejection_reason = CASE
            WHEN p_action = 'rejected' THEN NULLIF(btrim(p_rejection_reason), '')
            WHEN p_action = 'verified' THEN NULL
            ELSE rejection_reason
        END,
        reviewed_at = now(),
        reviewed_by = (SELECT auth.uid())
    WHERE id = p_company_id
    RETURNING * INTO updated_company;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Company was not found.'
            USING ERRCODE = 'P0002';
    END IF;

    activity_action := CASE
        WHEN p_action IN ('suspended', 'active') THEN 'Company account ' || p_action
        ELSE 'Company verification ' || p_action
    END;
    PERFORM public.admin_write_activity(
        activity_action,
        'company',
        updated_company.id::text,
        updated_company.name || ' was marked ' || p_action || '.',
        jsonb_build_object('rejection_reason', updated_company.rejection_reason)
    );

    RETURN jsonb_build_object(
        'id', updated_company.id,
        'verificationStatus', updated_company.verification_status,
        'status', updated_company.account_status,
        'rejectionReason', updated_company.rejection_reason
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_job_status(
    p_job_id UUID,
    p_status TEXT,
    p_rejection_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    updated_job public.jobs%ROWTYPE;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    IF p_status IS NULL
       OR p_status NOT IN ('approved', 'rejected', 'closed') THEN
        RAISE EXCEPTION 'Invalid job moderation status.'
            USING ERRCODE = '22023';
    END IF;

    IF p_rejection_reason IS NOT NULL
       AND char_length(p_rejection_reason) > 1000 THEN
        RAISE EXCEPTION 'Rejection reason must be 1000 characters or fewer.'
            USING ERRCODE = '22023';
    END IF;

    IF p_status = 'rejected'
       AND NULLIF(btrim(COALESCE(p_rejection_reason, '')), '') IS NULL THEN
        RAISE EXCEPTION 'A rejection reason is required.'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.jobs
    SET
        status = p_status,
        rejection_reason = CASE
            WHEN p_status = 'rejected' THEN NULLIF(btrim(p_rejection_reason), '')
            ELSE NULL
        END,
        published_at = CASE
            WHEN p_status = 'approved' THEN COALESCE(published_at, now())
            ELSE published_at
        END
    WHERE id = p_job_id
    RETURNING * INTO updated_job;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Job listing was not found.'
            USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.admin_write_activity(
        'Job listing ' || p_status,
        'job',
        updated_job.id::text,
        '"' || updated_job.title || '" was marked ' || p_status || '.',
        jsonb_build_object('rejection_reason', updated_job.rejection_reason)
    );

    RETURN jsonb_build_object(
        'id', updated_job.id,
        'status', updated_job.status,
        'rejectionReason', updated_job.rejection_reason,
        'publishedAt', updated_job.published_at
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_job(p_job_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    deleted_job public.jobs%ROWTYPE;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO deleted_job
    FROM public.jobs
    WHERE id = p_job_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Job listing was not found.'
            USING ERRCODE = 'P0002';
    END IF;

    IF EXISTS (SELECT 1 FROM public.applications WHERE job_id = p_job_id)
       OR EXISTS (SELECT 1 FROM public.saved_jobs WHERE job_id = p_job_id)
       OR EXISTS (SELECT 1 FROM public.reports WHERE job_id = p_job_id) THEN
        RAISE EXCEPTION 'Job has linked applications, saved jobs, or reports.'
            USING ERRCODE = '23503';
    END IF;

    DELETE FROM public.jobs WHERE id = p_job_id;

    PERFORM public.admin_write_activity(
        'Job listing deleted',
        'job',
        deleted_job.id::text,
        '"' || deleted_job.title || '" was deleted.',
        jsonb_build_object('company', deleted_job.company)
    );

    RETURN jsonb_build_object('id', deleted_job.id, 'deleted', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_student_status(
    p_user_id UUID,
    p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    updated_profile public.profiles%ROWTYPE;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;
    IF p_status IS NULL OR p_status NOT IN ('active', 'suspended') THEN
        RAISE EXCEPTION 'Invalid account status.'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.profiles
    SET account_status = p_status
    WHERE id = p_user_id AND role = 'student'
    RETURNING * INTO updated_profile;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Job hunter account was not found.'
            USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.admin_write_activity(
        'Job hunter account ' || p_status,
        'profile',
        updated_profile.id::text,
        COALESCE(updated_profile.display_name, updated_profile.email) || ' was marked ' || p_status || '.',
        '{}'::jsonb
    );

    RETURN jsonb_build_object('id', updated_profile.id, 'status', updated_profile.account_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_page_activity(
    p_page INTEGER DEFAULT 1,
    p_page_size INTEGER DEFAULT 8,
    p_search TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    result_items JSONB;
    result_total BIGINT;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;
    IF p_page IS NULL OR p_page_size IS NULL OR p_page < 1 OR p_page_size < 1 OR p_page_size > 100 THEN
        RAISE EXCEPTION 'Invalid pagination parameters.'
            USING ERRCODE = '22023';
    END IF;

    SELECT count(*) INTO result_total
    FROM public.admin_activity_logs AS logs
    WHERE p_search IS NULL
       OR concat_ws(' ', logs.action, logs.description, logs.entity_type, logs.entity_id)
          ILIKE '%' || p_search || '%';

    SELECT COALESCE(
        jsonb_agg(row_to_json(page_rows)::jsonb ORDER BY page_rows.created_at DESC),
        '[]'::jsonb
    )
    INTO result_items
    FROM (
        SELECT logs.id, logs.action, logs.entity_type, logs.entity_id, logs.description,
               logs.metadata, logs.created_at, profiles.display_name AS administrator
        FROM public.admin_activity_logs AS logs
        LEFT JOIN public.profiles AS profiles ON profiles.id = logs.admin_id
        WHERE p_search IS NULL
           OR concat_ws(' ', logs.action, logs.description, logs.entity_type, logs.entity_id)
              ILIKE '%' || p_search || '%'
        ORDER BY logs.created_at DESC
        LIMIT p_page_size OFFSET (p_page - 1) * p_page_size
    ) AS page_rows;

    RETURN jsonb_build_object(
        'items', result_items,
        'total', result_total,
        'page', p_page,
        'pageSize', p_page_size
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_resolve_report(p_report_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    updated_report public.reports%ROWTYPE;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.reports
    SET status = 'resolved',
        resolved_at = now(),
        resolved_by = (SELECT auth.uid())
    WHERE id = p_report_id
      AND status IN ('pending', 'under_review')
    RETURNING * INTO updated_report;

    IF NOT FOUND THEN
        IF EXISTS (SELECT 1 FROM public.reports WHERE id = p_report_id) THEN
            RAISE EXCEPTION 'Report has already been resolved.'
                USING ERRCODE = '22023';
        END IF;
        RAISE EXCEPTION 'Report was not found.'
            USING ERRCODE = 'P0002';
    END IF;

    PERFORM public.admin_write_activity(
        'Listing report resolved',
        'report',
        updated_report.id::text,
        'Report for job ' || updated_report.job_id::text || ' was resolved.',
        jsonb_build_object('job_id', updated_report.job_id)
    );

    RETURN jsonb_build_object('id', updated_report.id, 'status', updated_report.status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_dashboard_summary()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    result JSONB;
BEGIN
    IF NOT COALESCE(public.is_admin(), false) THEN
        RAISE EXCEPTION 'Administrator access is required.'
            USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'counts', jsonb_build_object(
            'students', (SELECT count(*) FROM public.profiles WHERE role = 'student'),
            'companies', (SELECT count(*) FROM public.companies),
            'jobs', (SELECT count(*) FROM public.jobs),
            'applications', (SELECT count(*) FROM public.applications),
            'pendingJobs', (SELECT count(*) FROM public.jobs WHERE status = 'pending'),
            'activeJobs', (
                SELECT count(*) FROM public.jobs
                WHERE status = 'approved' AND (deadline IS NULL OR deadline >= current_date)
            )
        ),
        'userTrend', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('day', trend.day, 'count', trend.count) ORDER BY trend.day)
            FROM (
                SELECT days.day::date AS day, count(profiles.id)::integer AS count
                FROM generate_series((current_date - 6)::timestamp, current_date::timestamp, interval '1 day') AS days(day)
                LEFT JOIN public.profiles AS profiles
                    ON profiles.created_at >= days.day
                   AND profiles.created_at < days.day + interval '1 day'
                   AND profiles.role = 'student'
                GROUP BY days.day
            ) AS trend
        ), '[]'::jsonb),
        'jobTrend', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('day', trend.day, 'count', trend.count) ORDER BY trend.day)
            FROM (
                SELECT days.day::date AS day, count(jobs.id)::integer AS count
                FROM generate_series((current_date - 6)::timestamp, current_date::timestamp, interval '1 day') AS days(day)
                LEFT JOIN public.jobs AS jobs
                    ON jobs.created_at >= days.day
                   AND jobs.created_at < days.day + interval '1 day'
                GROUP BY days.day
            ) AS trend
        ), '[]'::jsonb),
        'applicationStatusCounts', COALESCE((
            SELECT jsonb_object_agg(status_counts.status, status_counts.count)
            FROM (
                SELECT status, count(*)::integer AS count
                FROM public.applications
                GROUP BY status
            ) AS status_counts
        ), '{}'::jsonb),
        'jobCategoryCounts', COALESCE((
            SELECT jsonb_object_agg(category_counts.category, category_counts.count)
            FROM (
                SELECT COALESCE(NULLIF(category, ''), 'Other') AS category, count(*)::integer AS count
                FROM public.jobs
                GROUP BY COALESCE(NULLIF(category, ''), 'Other')
            ) AS category_counts
        ), '{}'::jsonb),
        'jobTypeCounts', COALESCE((
            SELECT jsonb_object_agg(type_counts.type, type_counts.count)
            FROM (
                SELECT type, count(*)::integer AS count
                FROM public.jobs
                WHERE type IS NOT NULL AND type <> ''
                GROUP BY type
            ) AS type_counts
        ), '{}'::jsonb),
        'recentApplications', COALESCE((
            SELECT jsonb_agg(row_to_json(recent)::jsonb ORDER BY recent."createdAt" DESC)
            FROM (
                SELECT id, student_name AS "studentName", student_email AS "studentEmail",
                       job_title AS "jobTitle", company, replace(status, '_', '-') AS status,
                       created_at AS "createdAt"
                FROM public.applications
                ORDER BY created_at DESC
                LIMIT 5
            ) AS recent
        ), '[]'::jsonb),
        'recentActivity', COALESCE((
            SELECT jsonb_agg(row_to_json(recent)::jsonb ORDER BY recent."createdAt" DESC)
            FROM (
                SELECT logs.id, logs.action, logs.description, logs.entity_id AS entity,
                       profiles.display_name AS administrator, logs.created_at AS "createdAt",
                       true AS "isPersisted"
                FROM public.admin_activity_logs AS logs
                LEFT JOIN public.profiles AS profiles ON profiles.id = logs.admin_id
                ORDER BY logs.created_at DESC
                LIMIT 5
            ) AS recent
        ), '[]'::jsonb),
        'pendingJobs', COALESCE((
            SELECT jsonb_agg(row_to_json(recent)::jsonb ORDER BY recent."createdAt" DESC)
            FROM (
                SELECT id, title, company, location, status, created_at AS "createdAt"
                FROM public.jobs
                WHERE status = 'pending'
                ORDER BY created_at DESC
                LIMIT 4
            ) AS recent
        ), '[]'::jsonb)
    ) INTO result;

    RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_company_verification(UUID, TEXT, TEXT)
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_company_verification(UUID, TEXT, TEXT)
    TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_job_status(UUID, TEXT, TEXT)
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_job_status(UUID, TEXT, TEXT)
    TO authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_job(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_job(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_student_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_student_status(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_page_activity(INTEGER, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_page_activity(INTEGER, INTEGER, TEXT)
    TO authenticated;

REVOKE ALL ON FUNCTION public.admin_resolve_report(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_get_dashboard_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_dashboard_summary() TO authenticated;

COMMIT;
