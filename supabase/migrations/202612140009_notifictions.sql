CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    recipient_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,

    read_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_recipient_idx
    ON public.notifications(recipient_id);

CREATE INDEX notifications_unread_idx
    ON public.notifications(recipient_id, created_at DESC)
    WHERE read_at IS NULL;

CREATE TRIGGER set_notifications_updated_at
BEFORE UPDATE ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();