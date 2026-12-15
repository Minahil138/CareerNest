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

    RETURN jsonb_build_object(
        'id', updated_job.id,
        'status', updated_job.status,
        'rejectionReason', updated_job.rejection_reason,
        'publishedAt', updated_job.published_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_job_status(UUID, TEXT, TEXT)
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_job_status(UUID, TEXT, TEXT)
    TO authenticated;
