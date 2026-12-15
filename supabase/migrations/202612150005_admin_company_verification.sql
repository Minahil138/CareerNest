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

    RETURN jsonb_build_object(
        'id', updated_company.id,
        'verificationStatus', updated_company.verification_status,
        'status', updated_company.account_status,
        'rejectionReason', updated_company.rejection_reason
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_company_verification(UUID, TEXT, TEXT)
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_company_verification(UUID, TEXT, TEXT)
    TO authenticated;
