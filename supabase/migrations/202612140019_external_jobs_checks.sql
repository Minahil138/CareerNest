CREATE TABLE public.external_job_checks (
    source TEXT NOT NULL,

    checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    success BOOLEAN NOT NULL DEFAULT false,

    job_count INTEGER NOT NULL DEFAULT 0
        CHECK (job_count >= 0),

    warning TEXT,

    PRIMARY KEY (source, checked_at)
);

CREATE INDEX external_job_checks_latest_idx
    ON public.external_job_checks(source, checked_at DESC);
