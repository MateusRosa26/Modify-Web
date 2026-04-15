-- ============================================================
-- Tabela de notificações in-app
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'new_order',
    'payment_confirmed',
    'order_shipped',
    'order_delivered',
    'order_cancelled',
    'ticket_reply',
    'ticket_resolved',
    'shipping_reminder',
    'review_reminder',
    'product_removed'
  )),
  title TEXT NOT NULL,
  body TEXT,
  action_url TEXT,
  metadata JSONB DEFAULT '{}',
  read BOOLEAN DEFAULT false,
  archived_at TIMESTAMPTZ DEFAULT NULL,
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '90 days'),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index para queries do sino: notificações não-arquivadas, ordenadas por data
-- (expires_at filtrado na query; now() não pode entrar em predicado de índice)
CREATE INDEX IF NOT EXISTS idx_notifications_user_active
  ON notifications(user_id, created_at DESC)
  WHERE archived_at IS NULL;

-- Index para contagem de unread (badge)
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications(user_id)
  WHERE read = false AND archived_at IS NULL;

-- RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- SELECT: usuário vê apenas as suas
CREATE POLICY "Users read own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

-- INSERT: apenas service_role (Edge Functions). Nenhuma policy para authenticated.
-- (RLS default deny impede INSERT por authenticated)

-- UPDATE/DELETE bloqueados para authenticated — usar RPCs abaixo.

-- ============================================================
-- RPCs para mutações controladas
-- ============================================================

-- Marcar notificações específicas como lidas
CREATE OR REPLACE FUNCTION mark_notifications_read(notification_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE notifications
  SET read = true
  WHERE id = ANY(notification_ids)
    AND user_id = auth.uid();
END;
$$;

-- Marcar TODAS como lidas
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE notifications
  SET read = true
  WHERE user_id = auth.uid()
    AND read = false
    AND archived_at IS NULL;
END;
$$;

-- Arquivar notificação (dismiss)
CREATE OR REPLACE FUNCTION archive_notification(notification_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE notifications
  SET archived_at = now()
  WHERE id = notification_id
    AND user_id = auth.uid();
END;
$$;

-- Habilitar Realtime na tabela
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- ============================================================
-- Cleanup: remover notificações expiradas (rodar via pg_cron 1x/dia)
-- ============================================================
-- SELECT cron.schedule(
--   'cleanup-expired-notifications',
--   '0 4 * * *',
--   $$DELETE FROM notifications WHERE expires_at < now()$$
-- );
