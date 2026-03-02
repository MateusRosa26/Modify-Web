-- Onda 3: S4 (nudge ativação) e S5 (primeiro produto)
-- 1) Coluna para "quando o seller verificou o email" (S4: +3 dias)
-- 2) Tabela para controlar envio único por seller (S4 e S5)

-- Coluna opcional: se a tabela users não tiver, descomente e ajuste o nome da tabela se necessário
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

COMMENT ON COLUMN public.users.email_verified_at IS 'Preenchido quando is_email_verified passa a true (verificação de email). Usado pelo cron S4 (nudge 3 dias).';

-- Tabela de eventos de email por seller (envio único por tipo)
CREATE TABLE IF NOT EXISTS public.seller_email_events (
  seller_id uuid NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_id, event_type)
);

COMMENT ON TABLE public.seller_email_events IS 'Controle de envio único de emails por seller: s4 = nudge ativação 3 dias, s5 = primeiro produto publicado.';

CREATE INDEX IF NOT EXISTS idx_seller_email_events_sent_at
  ON public.seller_email_events(sent_at);

-- RLS: tabela só acessível por service_role (Edge Functions); sem policy = anon/authenticated não acessam
ALTER TABLE public.seller_email_events ENABLE ROW LEVEL SECURITY;
