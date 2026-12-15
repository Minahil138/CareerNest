
CREATE TABLE public.platform_settings (
    id TEXT PRIMARY KEY DEFAULT 'platform'
        CHECK (id = 'platform'),

    name TEXT,
    support_email TEXT,
    mission TEXT,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES public.profiles(id)
        ON DELETE RESTRICT
);

-- Automatically update updated_at when a record changes
CREATE TRIGGER set_platform_settings_updated_at
BEFORE UPDATE ON public.platform_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Enable Row Level Security
ALTER TABLE public.platform_settings
ENABLE ROW LEVEL SECURITY;

-- Keep access disabled until admin permissions are configured
REVOKE ALL ON public.platform_settings
FROM anon, authenticated;
