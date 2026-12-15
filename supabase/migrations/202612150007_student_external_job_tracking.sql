BEGIN;

ALTER TABLE public.saved_jobs
    ALTER COLUMN job_id DROP NOT NULL,
    ADD COLUMN external_source TEXT,
    ADD COLUMN external_job_id TEXT;

ALTER TABLE public.saved_jobs
    ADD CONSTRAINT saved_jobs_target_check CHECK (
        (
            job_id IS NOT NULL
            AND external_source IS NULL
            AND external_job_id IS NULL
        )
        OR
        (
            job_id IS NULL
            AND external_source IS NOT NULL
            AND external_source IN ('Arbeitnow', 'Jobicy')
            AND external_job_id IS NOT NULL
            AND char_length(btrim(external_job_id)) BETWEEN 1 AND 255
            AND job_snapshot IS NOT NULL
            AND job_snapshot ? 'id'
            AND job_snapshot->>'id' =
                'external:' || lower(external_source) || ':' || external_job_id
        )
    );

CREATE UNIQUE INDEX saved_jobs_unique_student_external_job_idx
    ON public.saved_jobs (job_hunter_id, external_source, external_job_id)
    WHERE job_id IS NULL;

DROP POLICY IF EXISTS "Students can save own jobs" ON public.saved_jobs;

CREATE POLICY "Students can save own jobs"
ON public.saved_jobs
FOR INSERT TO authenticated
WITH CHECK (
    job_hunter_id = (SELECT auth.uid())
    AND job_id IS NOT NULL
    AND external_source IS NULL
    AND external_job_id IS NULL
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'student'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "Students can save own external jobs"
ON public.saved_jobs
FOR INSERT TO authenticated
WITH CHECK (
    job_hunter_id = (SELECT auth.uid())
    AND job_id IS NULL
    AND external_source IN ('Arbeitnow', 'Jobicy')
    AND external_job_id IS NOT NULL
    AND job_snapshot IS NOT NULL
    AND job_snapshot ? 'id'
    AND job_snapshot->>'id' =
        'external:' || lower(external_source) || ':' || external_job_id
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'student'
          AND p.account_status = 'active'
    )
);

ALTER TABLE public.applications
    ALTER COLUMN job_id DROP NOT NULL,
    ADD COLUMN external_source TEXT,
    ADD COLUMN external_job_id TEXT,
    ADD COLUMN job_snapshot JSONB;

ALTER TABLE public.applications
    ADD CONSTRAINT applications_target_check CHECK (
        (
            job_id IS NOT NULL
            AND external_source IS NULL
            AND external_job_id IS NULL
        )
        OR
        (
            job_id IS NULL
            AND employer_id IS NULL
            AND external_source IS NOT NULL
            AND external_source IN ('Arbeitnow', 'Jobicy')
            AND external_job_id IS NOT NULL
            AND char_length(btrim(external_job_id)) BETWEEN 1 AND 255
            AND job_snapshot IS NOT NULL
            AND job_snapshot ? 'id'
            AND job_snapshot->>'id' =
                'external:' || lower(external_source) || ':' || external_job_id
        )
    ),
    ADD CONSTRAINT applications_job_snapshot_object_check CHECK (
        job_snapshot IS NULL OR jsonb_typeof(job_snapshot) = 'object'
    );

CREATE UNIQUE INDEX applications_unique_student_external_job_idx
    ON public.applications (job_hunter_id, external_source, external_job_id)
    WHERE job_id IS NULL;

CREATE POLICY "Students can submit own external applications"
ON public.applications
FOR INSERT TO authenticated
WITH CHECK (
    job_hunter_id = (SELECT auth.uid())
    AND job_id IS NULL
    AND employer_id IS NULL
    AND external_source IN ('Arbeitnow', 'Jobicy')
    AND external_job_id IS NOT NULL
    AND job_snapshot IS NOT NULL
    AND job_snapshot ? 'id'
    AND job_snapshot->>'id' =
        'external:' || lower(external_source) || ':' || external_job_id
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'student'
          AND p.account_status = 'active'
    )
);

GRANT INSERT (external_source, external_job_id)
    ON public.saved_jobs TO authenticated;

GRANT INSERT (external_source, external_job_id, job_snapshot)
    ON public.applications TO authenticated;

COMMIT;
