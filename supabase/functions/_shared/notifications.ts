/**
 * Utility compartilhada para inserir notificações in-app.
 * Usada por todas as Edge Functions que disparam emails.
 * Idempotência via upsert em (user_id, type, idempotency_key).
 */

import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

export interface InsertNotificationParams {
  user_id: string;
  type: string;
  title: string;
  body?: string;
  action_url?: string;
  metadata?: Record<string, string | undefined>;
  /** Chave de idempotência para evitar duplicatas (ex: `order_${orderId}`).
   *  Se omitida, a notificação é sempre inserida. */
  idempotency_key?: string;
}

/**
 * Insere uma notificação na tabela `notifications`.
 * Se `idempotency_key` for fornecida, verifica se já existe uma notificação
 * com o mesmo user_id + type + key antes de inserir.
 * Nunca lança erro — falha silenciosa para não bloquear o fluxo de email.
 */
export async function insertNotification(
  supabase: SupabaseClient,
  params: InsertNotificationParams
): Promise<void> {
  try {
    const { user_id, type, title, body, action_url, metadata, idempotency_key } = params;

    // Idempotência: verificar se já existe notificação com mesma key
    if (idempotency_key) {
      const { data: existing } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', user_id)
        .eq('type', type)
        .contains('metadata', { _idem_key: idempotency_key })
        .limit(1)
        .maybeSingle();

      if (existing) {
        console.log(`[insertNotification] Skipped duplicate: ${type} / ${idempotency_key}`);
        return;
      }
    }

    const row: Record<string, unknown> = {
      user_id,
      type,
      title,
      body: body ?? null,
      action_url: action_url ?? null,
      metadata: {
        ...(metadata ?? {}),
        ...(idempotency_key ? { _idem_key: idempotency_key } : {}),
      },
    };

    const { error } = await supabase.from('notifications').insert(row);
    if (error) {
      console.error('[insertNotification] Insert error:', error.message);
    } else {
      console.log(`[insertNotification] Created: ${type} for ${user_id}`);
    }
  } catch (e) {
    console.error('[insertNotification] Unexpected error:', e);
  }
}

/**
 * Inserir múltiplas notificações de uma vez (ex: seller + buyer no mesmo evento).
 */
export async function insertNotifications(
  supabase: SupabaseClient,
  notifications: InsertNotificationParams[]
): Promise<void> {
  for (const n of notifications) {
    await insertNotification(supabase, n);
  }
}
