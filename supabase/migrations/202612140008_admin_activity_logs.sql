
-- CareerNest: Migration 008
-- Administrator Activity Logs

CREATE TABLE public.admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Administrator who performed the action
    admin_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    -- Action information
    action TEXT NOT NULL
        CHECK (char_length(trim(action)) BETWEEN 2 AND 100),

    entity_type TEXT NOT NULL
        CHECK (char_length(trim(entity_type)) BETWEEN 2 AND 80),

    entity_id TEXT,

    description TEXT,

    -- Additional information about the action
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT admin_activity_metadata_check
        CHECK (jsonb_typeof(metadata) = 'object')
);


-- Performance indexes
CREATE INDEX admin_activity_admin_idx
ON public.admin_activity_logs (admin_id, created_at DESC);

CREATE INDEX admin_activity_entity_idx
ON public.admin_activity_logs (entity_type, entity_id);

CREATE INDEX admin_activity_created_idx
ON public.admin_activity_logs (created_at DESC);


-- Enable Row Level Security
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- No direct client access.
-- Logging will be implemented through secure backend functions.
REVOKE ALL ON public.admin_activity_logs
FROM anon, authenticated;
