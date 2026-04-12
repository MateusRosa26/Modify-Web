-- Onda 4: B13 (reengajamento buyer) e S19/B12 (ticket resolvido)
-- 1) Tabela para controlar envio único por usuário comprador (B13)
-- 2) Coluna em support_tickets para não reenviar e-mail "ticket resolvido"

-- Tabela de eventos de email por usuário (comprador) — envio único por tipo
CREATE TABLE IF NOT EXISTS public.user_email_events (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_type)
);

COMMENT ON TABLE public.user_email_events IS 'Controle de envio único de emails por usuário (buyer): b13 = reengajamento 45 dias.';

CREATE INDEX IF NOT EXISTS idx_user_email_events_sent_at
  ON public.user_email_events(sent_at);

ALTER TABLE public.user_email_events ENABLE ROW LEVEL SECURITY;

-- Coluna para evitar reenvio do e-mail "ticket resolvido" (S19/B12)
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS resolved_email_sent_at timestamptz;

COMMENT ON COLUMN public.support_tickets.resolved_email_sent_at IS 'Preenchido quando o e-mail "ticket resolvido" (S19 ou B12) for enviado ao autor do ticket. Evita reenvio.';
