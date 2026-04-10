# Sistema de Notificações In-App — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar um sistema de notificações in-app (sino no header) com Supabase Realtime, reaproveitando os gatilhos de email existentes para também inserir notificações na tabela.

**Architecture:** Tabela `notifications` no Supabase com RLS, utility compartilhada `insertNotification` em `_shared/`, hook `useNotifications` com Supabase Realtime para delivery instantâneo, componente `NotificationBell` com dropdown no Header. Edge Functions existentes são modificadas para inserir notificações ao lado dos emails. Futuramente: cron jobs para prazos e Web Push.

**Tech Stack:** Supabase (PostgreSQL + Realtime + Edge Functions), React 19, React Query, TypeScript, CSS Modules.

---

## File Map

### Novos Arquivos

| Path | Responsabilidade |
|---|---|
| `supabase/migrations/20260410000001_notifications_table.sql` | Migration: tabela, RLS, RPC, index, cleanup |
| `supabase/functions/_shared/notifications.ts` | Utility `insertNotification()` usada por todas Edge Functions |
| `src/types/notification.ts` | Types: `NotificationType`, `Notification`, `NotificationMetadata` |
| `src/hooks/notifications/use-notifications.ts` | Hook principal: fetch + Realtime subscription + mark read |
| `src/components/notifications/NotificationBell.tsx` | Sino com badge + dropdown |
| `src/components/notifications/NotificationBell.module.css` | Estilos do sino e dropdown |
| `src/components/notifications/NotificationItem.tsx` | Item individual da lista |
| `src/components/notifications/NotificationItem.module.css` | Estilos do item |

### Arquivos Modificados

| Path | O que muda |
|---|---|
| `src/components/layout/Header/Header.tsx:418-426` | Substituir placeholder por `<NotificationBell />` |
| `supabase/functions/notify-seller-new-sale/index.ts` | Adicionar `insertNotification()` para seller e buyer |
| `supabase/functions/melhor-envio-webhook/index.ts` | Adicionar `insertNotification()` para shipped e delivered |
| `supabase/functions/notify-order-cancellation/index.ts` | Adicionar `insertNotification()` para cancellation |
| `supabase/functions/notify-ticket-resolved/index.ts` | Adicionar `insertNotification()` para ticket resolved |
| `supabase/functions/check-shipping-reminders/index.ts` | Adicionar `insertNotification()` nos lembretes S8/S9/S10 |
| `supabase/functions/check-review-reminder/index.ts` | Adicionar `insertNotification()` no lembrete B10 |
| `supabase/functions/_shared/email/index.ts` | Re-exportar `insertNotification` |

---

## Task 1: Migration — Tabela `notifications`

**Files:**
- Create: `supabase/migrations/20260410000001_notifications_table.sql`

- [ ] **Step 1: Criar a migration**

```sql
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

-- Index para queries do sino: notificações não-arquivadas, não-expiradas, ordenadas por data
CREATE INDEX idx_notifications_user_active
  ON notifications(user_id, created_at DESC)
  WHERE archived_at IS NULL AND expires_at > now();

-- Index para contagem de unread (badge)
CREATE INDEX idx_notifications_user_unread
  ON notifications(user_id)
  WHERE read = false AND archived_at IS NULL AND expires_at > now();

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
```

- [ ] **Step 2: Aplicar a migration**

Run: `npx supabase db push` (ou aplicar via Dashboard SQL Editor)
Expected: Tabela `notifications` criada com RLS, RPCs e Realtime habilitado.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260410000001_notifications_table.sql
git commit -m "feat(db): add notifications table with RLS, RPCs and Realtime"
```

---

## Task 2: Types — `NotificationType` e `Notification`

**Files:**
- Create: `src/types/notification.ts`

- [ ] **Step 1: Criar o arquivo de tipos**

```ts
/** Notification types matching the CHECK constraint in the DB */
export type NotificationType =
  | 'new_order'
  | 'payment_confirmed'
  | 'order_shipped'
  | 'order_delivered'
  | 'order_cancelled'
  | 'ticket_reply'
  | 'ticket_resolved'
  | 'shipping_reminder'
  | 'review_reminder'
  | 'product_removed';

export interface NotificationMetadata {
  order_id?: string;
  order_number?: string;
  ticket_id?: string;
  ticket_number?: string;
  product_id?: string;
  product_name?: string;
  brand_name?: string;
  [key: string]: string | undefined;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  action_url: string | null;
  metadata: NotificationMetadata;
  read: boolean;
  archived_at: string | null;
  expires_at: string;
  created_at: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/notification.ts
git commit -m "feat(types): add Notification types"
```

---

## Task 3: Backend Utility — `insertNotification`

**Files:**
- Create: `supabase/functions/_shared/notifications.ts`

- [ ] **Step 1: Criar a utility compartilhada**

```ts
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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/_shared/notifications.ts
git commit -m "feat(edge): add shared insertNotification utility"
```

---

## Task 4: Hook — `useNotifications`

**Files:**
- Create: `src/hooks/notifications/use-notifications.ts`

- [ ] **Step 1: Criar o hook**

```ts
import { useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@hooks/auth';
import type { Notification } from '@types/notification';

const NOTIFICATIONS_KEY = ['notifications'] as const;
const NOTIFICATIONS_LIMIT = 30;

/** Busca notificações ativas (não-arquivadas, não-expiradas) */
async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .is('archived_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(NOTIFICATIONS_LIMIT);

  if (error) throw error;
  return (data ?? []) as Notification[];
}

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  // --- Query principal ---
  const query = useQuery({
    queryKey: [...NOTIFICATIONS_KEY, userId],
    queryFn: () => fetchNotifications(userId!),
    enabled: !!userId,
    staleTime: 2 * 60 * 1000, // 2 min — Realtime faz o refresh
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  // --- Supabase Realtime: invalidar cache ao receber INSERT ---
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  // --- Derivados ---
  const notifications = query.data ?? [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Mutations ---
  const markReadMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.rpc('mark_notifications_read', {
        notification_ids: ids,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_all_notifications_read');
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('archive_notification', {
        notification_id: id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const markAsRead = useCallback(
    (ids: string[]) => markReadMutation.mutate(ids),
    [markReadMutation]
  );
  const markAllAsRead = useCallback(
    () => markAllReadMutation.mutate(),
    [markAllReadMutation]
  );
  const archive = useCallback(
    (id: string) => archiveMutation.mutate(id),
    [archiveMutation]
  );

  return {
    notifications,
    unreadCount,
    isLoading: query.isLoading,
    markAsRead,
    markAllAsRead,
    archive,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/notifications/use-notifications.ts
git commit -m "feat(hooks): add useNotifications with Supabase Realtime"
```

---

## Task 5: Componente — `NotificationItem`

**Files:**
- Create: `src/components/notifications/NotificationItem.tsx`
- Create: `src/components/notifications/NotificationItem.module.css`

- [ ] **Step 1: Criar os estilos**

```css
/* NotificationItem.module.css */

.item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid #f0f0f0;
  position: relative;
}

.item:hover {
  background: #faf8f6;
}

.item--unread {
  background: #fdf6f1;
}

.item--unread:hover {
  background: #f9ede4;
}

.icon-wrapper {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
}

.icon-wrapper--order {
  background: #e8f5e9;
  color: #388e3c;
}

.icon-wrapper--shipping {
  background: #e3f2fd;
  color: #1976d2;
}

.icon-wrapper--ticket {
  background: #fff3e0;
  color: #f57c00;
}

.icon-wrapper--warning {
  background: #fff8e1;
  color: #f9a825;
}

.icon-wrapper--cancel {
  background: #fce4ec;
  color: #c62828;
}

.content {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 12.5px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.3;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.body {
  font-size: 11.5px;
  color: #666;
  line-height: 1.3;
  margin: 2px 0 0;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.time {
  font-size: 10px;
  color: #999;
  margin-top: 3px;
  white-space: nowrap;
}

.unread-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #e6a57e;
  flex-shrink: 0;
  margin-top: 6px;
}

.dismiss-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: #ccc;
  cursor: pointer;
  display: none;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  padding: 0;
}

.item:hover .dismiss-btn {
  display: flex;
}

.dismiss-btn:hover {
  background: #f0f0f0;
  color: #666;
}
```

- [ ] **Step 2: Criar o componente**

```tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiShoppingBag, FiTruck, FiPackage, FiMessageSquare,
  FiAlertTriangle, FiXCircle, FiStar, FiX,
} from 'react-icons/fi';
import type { Notification, NotificationType } from '@types/notification';
import s from './NotificationItem.module.css';

interface Props {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onArchive: (id: string) => void;
}

const ICON_MAP: Record<NotificationType, { icon: React.ReactNode; variant: string }> = {
  new_order:          { icon: <FiShoppingBag size={15} />, variant: 'order' },
  payment_confirmed:  { icon: <FiShoppingBag size={15} />, variant: 'order' },
  order_shipped:      { icon: <FiTruck size={15} />,       variant: 'shipping' },
  order_delivered:    { icon: <FiPackage size={15} />,      variant: 'order' },
  order_cancelled:    { icon: <FiXCircle size={15} />,      variant: 'cancel' },
  ticket_reply:       { icon: <FiMessageSquare size={15} />, variant: 'ticket' },
  ticket_resolved:    { icon: <FiMessageSquare size={15} />, variant: 'ticket' },
  shipping_reminder:  { icon: <FiAlertTriangle size={15} />, variant: 'warning' },
  review_reminder:    { icon: <FiStar size={15} />,         variant: 'order' },
  product_removed:    { icon: <FiXCircle size={15} />,      variant: 'cancel' },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export const NotificationItem: React.FC<Props> = ({ notification, onMarkRead, onArchive }) => {
  const navigate = useNavigate();
  const { icon, variant } = ICON_MAP[notification.type] ?? ICON_MAP.new_order;

  const handleClick = () => {
    if (!notification.read) {
      onMarkRead(notification.id);
    }
    if (notification.action_url) {
      navigate(notification.action_url);
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    onArchive(notification.id);
  };

  return (
    <div
      className={`${s.item}${!notification.read ? ` ${s['item--unread']}` : ''}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
    >
      <div className={`${s['icon-wrapper']} ${s[`icon-wrapper--${variant}`]}`}>
        {icon}
      </div>
      <div className={s.content}>
        <p className={s.title}>{notification.title}</p>
        {notification.body && <p className={s.body}>{notification.body}</p>}
        <span className={s.time}>{timeAgo(notification.created_at)}</span>
      </div>
      {!notification.read && <span className={s['unread-dot']} />}
      <button
        type="button"
        className={s['dismiss-btn']}
        onClick={handleDismiss}
        aria-label="Remover notificação"
      >
        <FiX size={12} />
      </button>
    </div>
  );
};
```

- [ ] **Step 3: Commit**

```bash
git add src/components/notifications/NotificationItem.tsx src/components/notifications/NotificationItem.module.css
git commit -m "feat(ui): add NotificationItem component"
```

---

## Task 6: Componente — `NotificationBell`

**Files:**
- Create: `src/components/notifications/NotificationBell.tsx`
- Create: `src/components/notifications/NotificationBell.module.css`

- [ ] **Step 1: Criar os estilos**

```css
/* NotificationBell.module.css */

.bell-wrapper {
  position: relative;
}

.bell-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 52px;
  height: 48px;
  border: none;
  background: transparent;
  cursor: pointer;
  position: relative;
  border-radius: 8px;
  transition: background 0.15s;
}

.bell-btn:hover {
  background: #f5f5f3;
}

.bell-label {
  font-size: 8.5px;
  font-weight: 600;
  color: #888888;
  line-height: 1;
  white-space: nowrap;
}

.badge {
  position: absolute;
  top: 5px;
  right: 6px;
  min-width: 16px;
  height: 16px;
  border-radius: 8px;
  font-size: 8px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid #ffffff;
  padding: 0 3px;
  line-height: 1;
  background: #e6a57e;
  color: #ffffff;
}

/* Dropdown */
.dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 340px;
  max-height: 420px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.06);
  z-index: 10001;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.dropdown-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid #f0f0f0;
}

.dropdown-title {
  font-size: 14px;
  font-weight: 700;
  color: #1a1a1a;
  margin: 0;
}

.mark-all-btn {
  font-size: 11px;
  font-weight: 500;
  color: #e6a57e;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background 0.15s;
}

.mark-all-btn:hover {
  background: #fdf6f1;
}

.mark-all-btn:disabled {
  color: #ccc;
  cursor: default;
}

.dropdown-list {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.dropdown-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  gap: 8px;
}

.dropdown-empty-icon {
  color: #ddd;
}

.dropdown-empty-text {
  font-size: 13px;
  color: #999;
}

/* Mobile */
@media (max-width: 768px) {
  .dropdown {
    position: fixed;
    top: auto;
    bottom: 0;
    left: 0;
    right: 0;
    width: 100%;
    max-height: 70vh;
    border-radius: 16px 16px 0 0;
    z-index: 10003;
  }
}
```

- [ ] **Step 2: Criar o componente**

```tsx
import React, { useState, useRef, useEffect } from 'react';
import { FiBell } from 'react-icons/fi';
import { useNotifications } from '@hooks/notifications/use-notifications';
import { NotificationItem } from './NotificationItem';
import s from './NotificationBell.module.css';

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, archive } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  const handleMarkRead = (id: string) => {
    markAsRead([id]);
  };

  return (
    <div className={s['bell-wrapper']} ref={wrapperRef}>
      <button
        type="button"
        className={s['bell-btn']}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Avisos"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <FiBell size={20} />
        <span className={s['bell-label']}>Avisos</span>
        {unreadCount > 0 && (
          <span className={s.badge}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className={s.dropdown} role="menu">
          <div className={s['dropdown-header']}>
            <h3 className={s['dropdown-title']}>Notificações</h3>
            <button
              type="button"
              className={s['mark-all-btn']}
              onClick={() => markAllAsRead()}
              disabled={unreadCount === 0}
            >
              Marcar todas como lidas
            </button>
          </div>

          <div className={s['dropdown-list']}>
            {notifications.length === 0 ? (
              <div className={s['dropdown-empty']}>
                <FiBell size={28} className={s['dropdown-empty-icon']} />
                <span className={s['dropdown-empty-text']}>Nenhuma notificação</span>
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onMarkRead={handleMarkRead}
                  onArchive={archive}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 3: Commit**

```bash
git add src/components/notifications/NotificationBell.tsx src/components/notifications/NotificationBell.module.css
git commit -m "feat(ui): add NotificationBell with dropdown"
```

---

## Task 7: Integrar `NotificationBell` no Header

**Files:**
- Modify: `src/components/layout/Header/Header.tsx:418-426`

- [ ] **Step 1: Adicionar import**

No topo de `Header.tsx` (após os imports existentes, por volta da linha 23), adicionar:

```tsx
import { NotificationBell } from '@components/notifications/NotificationBell';
```

- [ ] **Step 2: Substituir o placeholder**

Substituir o bloco nas linhas 418-426:

**Antes:**
```tsx
                {/* Avisos */}
                <button
                  type="button"
                  className={`${s['header-cta-btn']} ${s['header-cta-btn--desktop-only']}`}
                  aria-label="Avisos"
                >
                  <FiBell size={20} />
                  <span className={s['cta-label']}>Avisos</span>
                </button>
```

**Depois:**
```tsx
                {/* Avisos — NotificationBell */}
                <div className={s['header-cta-btn--desktop-only']}>
                  <NotificationBell />
                </div>
```

- [ ] **Step 3: Testar visualmente**

Run: `npm run dev`
Expected: Sino aparece no header com a mesma posição e estilo. Clicar abre o dropdown vazio ("Nenhuma notificação"). Badge aparece se houver unread.

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/Header/Header.tsx
git commit -m "feat(header): replace bell placeholder with NotificationBell"
```

---

## Task 8: Edge Function — `notify-seller-new-sale` + notificações

**Files:**
- Modify: `supabase/functions/notify-seller-new-sale/index.ts`

- [ ] **Step 1: Adicionar import**

No topo do arquivo (após o import do `APP_URL`, linha 11):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Inserir notificação do seller (após envio do email S6)**

Após a linha `console.log('[notify-seller-new-sale] Email enviado ao vendedor.');` (linha 195), adicionar:

```ts
    // Notificação in-app para o vendedor
    await insertNotification(supabase, {
      user_id: seller.user_id,
      type: 'new_order',
      title: `Nova venda! Pedido #${order.order_number}`,
      body: `${items.length} ${items.length === 1 ? 'item' : 'itens'} — R$ ${order.total_amount.toFixed(2).replace('.', ',')}`,
      action_url: `/vendedor/pedidos?orderId=${order.id}`,
      metadata: { order_id: order.id, order_number: order.order_number },
      idempotency_key: `order_${order.id}`,
    });
```

- [ ] **Step 3: Inserir notificação do buyer (após envio do email B4)**

Após a linha `else console.log('[notify-seller-new-sale] B4 enviado ao comprador.');` (linha 235), adicionar:

```ts
      // Notificação in-app para o comprador
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'payment_confirmed',
        title: `Pedido #${order.order_number} confirmado!`,
        body: `Sua compra na ${seller.brand_name || 'Loja'} foi confirmada`,
        action_url: `/user/orders/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number, brand_name: seller.brand_name },
        idempotency_key: `order_${order.id}`,
      });
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/notify-seller-new-sale/index.ts
git commit -m "feat(edge): add in-app notifications to notify-seller-new-sale"
```

---

## Task 9: Edge Function — `melhor-envio-webhook` + notificações

**Files:**
- Modify: `supabase/functions/melhor-envio-webhook/index.ts`

- [ ] **Step 1: Adicionar import**

Após o import do `APP_URL` (linha 13):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Notificação de `order.posted` (shipped)**

Dentro do bloco `if (event === 'order.posted')`, antes do `return` na linha 169, adicionar:

```ts
      // Notificações in-app: shipped
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'order_shipped',
        title: `Pedido #${order.order_number} enviado!`,
        body: `Acompanhe pelo código: ${trackingCode || 'em breve'}`,
        action_url: `/user/orders/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number, tracking_code: trackingCode },
        idempotency_key: `shipped_${order.id}`,
      });
```

- [ ] **Step 3: Notificação de `order.delivered`**

Dentro do bloco `if (event === 'order.delivered')`, antes do `return` na linha 208, adicionar:

```ts
      // Notificações in-app: delivered (buyer + seller)
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'order_delivered',
        title: `Pedido #${order.order_number} entregue!`,
        body: `Entregue em ${dataEntrega}. Avalie sua compra!`,
        action_url: `/user/orders/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number },
        idempotency_key: `delivered_buyer_${order.id}`,
      });
      if (seller?.user_id) {
        await insertNotification(supabase, {
          user_id: seller.user_id,
          type: 'order_delivered',
          title: `Pedido #${order.order_number} entregue`,
          body: `O cliente ${nome_cliente} recebeu o pedido`,
          action_url: `/vendedor/pedidos?orderId=${order.id}`,
          metadata: { order_id: order.id, order_number: order.order_number },
          idempotency_key: `delivered_seller_${order.id}`,
        });
      }
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/melhor-envio-webhook/index.ts
git commit -m "feat(edge): add in-app notifications to melhor-envio-webhook"
```

---

## Task 10: Edge Function — `notify-order-cancellation` + notificações

**Files:**
- Modify: `supabase/functions/notify-order-cancellation/index.ts`

- [ ] **Step 1: Adicionar import**

Após o import do `APP_URL` (linha 12):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Notificação seller + buyer**

Antes do `return` final (linha 120), adicionar:

```ts
    // Notificações in-app
    if (seller?.user_id) {
      await insertNotification(supabase, {
        user_id: seller.user_id,
        type: 'order_cancelled',
        title: `Pedido #${order.order_number} ${isCancelled ? 'cancelado' : 'em devolução'}`,
        action_url: `/vendedor/pedidos?orderId=${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number },
        idempotency_key: `cancel_seller_${order.id}`,
      });
    }
    await insertNotification(supabase, {
      user_id: order.user_id,
      type: 'order_cancelled',
      title: `Pedido #${order.order_number} ${isCancelled ? 'cancelado' : 'em devolução'}`,
      action_url: `/user/orders/${order.id}`,
      metadata: { order_id: order.id, order_number: order.order_number },
      idempotency_key: `cancel_buyer_${order.id}`,
    });
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/notify-order-cancellation/index.ts
git commit -m "feat(edge): add in-app notifications to notify-order-cancellation"
```

---

## Task 11: Edge Function — `notify-ticket-resolved` + notificações

**Files:**
- Modify: `supabase/functions/notify-ticket-resolved/index.ts`

- [ ] **Step 1: Adicionar import**

Após os imports existentes (linha 10):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Notificação após envio do email**

Após o `await supabase.from('support_tickets').update(...)` (linha 119-122), adicionar:

```ts
    // Notificação in-app
    await insertNotification(supabase, {
      user_id: t.user_id,
      type: 'ticket_resolved',
      title: `Ticket #${numero_ticket} resolvido`,
      body: assunto_ticket,
      action_url: isSeller ? '/vendedor/suporte' : '/minha-conta/suporte',
      metadata: { ticket_id: String(ticket_id), ticket_number: numero_ticket },
      idempotency_key: `ticket_resolved_${ticket_id}`,
    });
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/notify-ticket-resolved/index.ts
git commit -m "feat(edge): add in-app notifications to notify-ticket-resolved"
```

---

## Task 12: Edge Function — `check-shipping-reminders` + notificações

**Files:**
- Modify: `supabase/functions/check-shipping-reminders/index.ts`

- [ ] **Step 1: Adicionar import**

Após os imports existentes (linha 12):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Notificação no lembrete S8 (12h)**

Após `if (!e) s8Sent++;` (linha 104), adicionar:

```ts
        if (!e) {
          await insertNotification(supabase, {
            user_id: seller.user_id,
            type: 'shipping_reminder',
            title: `Gere a etiqueta do pedido #${order.order_number}`,
            body: 'O pedido foi confirmado há 12h. Gere a etiqueta para enviar.',
            action_url: `${orderUrlBase}?orderId=${order.id}`,
            metadata: { order_id: order.id, order_number: order.order_number },
            idempotency_key: `ship_remind_12h_${order.id}`,
          });
        }
```

Nota: ajustar o `if (!e)` existente — a linha original `if (!e) s8Sent++;` deve virar:

```ts
        if (!e) {
          s8Sent++;
          await insertNotification(supabase, {
            user_id: seller.user_id,
            type: 'shipping_reminder',
            title: `Gere a etiqueta do pedido #${order.order_number}`,
            body: 'O pedido foi confirmado há 12h. Gere a etiqueta para enviar.',
            action_url: orderUrl,
            metadata: { order_id: order.id, order_number: order.order_number },
            idempotency_key: `ship_remind_12h_${order.id}`,
          });
        }
```

- [ ] **Step 3: Notificação no lembrete S9 (30h)**

Mesma abordagem — após `if (!e) s9Sent++;` (linha 114):

```ts
        if (!e) {
          s9Sent++;
          await insertNotification(supabase, {
            user_id: seller.user_id,
            type: 'shipping_reminder',
            title: `Poste o pedido #${order.order_number}`,
            body: 'O pedido foi confirmado há 30h. Prazo de postagem está se esgotando.',
            action_url: orderUrl,
            metadata: { order_id: order.id, order_number: order.order_number },
            idempotency_key: `ship_remind_30h_${order.id}`,
          });
        }
```

- [ ] **Step 4: Notificação no lembrete S10 (44h — urgente)**

Após `if (!e) s10Sent++;` (linha 120):

```ts
        if (!e) {
          s10Sent++;
          await insertNotification(supabase, {
            user_id: seller.user_id,
            type: 'shipping_reminder',
            title: `URGENTE: Poste o pedido #${order.order_number}`,
            body: 'Faltam apenas 4h para o prazo de postagem vencer!',
            action_url: orderUrl,
            metadata: { order_id: order.id, order_number: order.order_number },
            idempotency_key: `ship_remind_44h_${order.id}`,
          });
        }
```

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/check-shipping-reminders/index.ts
git commit -m "feat(edge): add in-app notifications to check-shipping-reminders"
```

---

## Task 13: Edge Function — `check-review-reminder` + notificações

**Files:**
- Modify: `supabase/functions/check-review-reminder/index.ts`

- [ ] **Step 1: Adicionar import**

Após os imports existentes (linha 9):

```ts
import { insertNotification } from '../_shared/notifications.ts';
```

- [ ] **Step 2: Notificação após envio B10**

Após `if (!sendErr) sent++;` (linha 83), adicionar:

```ts
      if (!sendErr) {
        sent++;
        await insertNotification(supabase, {
          user_id: order.user_id,
          type: 'review_reminder',
          title: `Avalie sua compra na ${nome_marca}`,
          body: `Como foi o pedido #${order.order_number}? Sua opinião ajuda outros compradores.`,
          action_url: reviewUrl,
          metadata: { order_id: order.id, order_number: order.order_number, brand_name: nome_marca },
          idempotency_key: `review_${order.id}`,
        });
      }
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/check-review-reminder/index.ts
git commit -m "feat(edge): add in-app notifications to check-review-reminder"
```

---

## Task 14: Verificação final

- [ ] **Step 1: Verificar build**

Run: `npm run build`
Expected: Build completo sem erros TypeScript.

- [ ] **Step 2: Verificar lint**

Run: `npm run lint`
Expected: Sem erros novos.

- [ ] **Step 3: Testar fluxo manualmente**

1. Abrir o site logado como comprador
2. Verificar que o sino aparece no header
3. Clicar → dropdown abre com "Nenhuma notificação"
4. Inserir manualmente uma notificação via SQL Editor:
```sql
INSERT INTO notifications (user_id, type, title, body, action_url)
VALUES ('<seu-user-id>', 'payment_confirmed', 'Teste de notificação', 'Corpo do teste', '/');
```
5. Verificar que a notificação aparece em tempo real (sem reload)
6. Verificar badge com contagem
7. Clicar na notificação → marca como lida
8. "Marcar todas como lidas" funciona
9. Dismiss (X) arquiva a notificação

- [ ] **Step 4: Commit final (se houver ajustes)**

```bash
git add -A
git commit -m "fix: adjustments from notification system testing"
```

---

## Fases Futuras (fora deste plano)

1. **Database trigger para `support_messages`** → notificação `ticket_reply` quando admin/suporte responde
2. **Cron para prazo CDC 7 dias** → `return_deadline_warning` para compradores
3. **Notification preferences** → tabela `notification_preferences` com `disabled_types TEXT[]`
4. **Web Push** → Service Worker + VAPID + tabela `push_subscriptions`
5. **Cleanup cron** → ativar o pg_cron comentado na migration para deletar notificações expiradas
6. **Página "Ver todas"** → rota `/minha-conta/notificacoes` com paginação completa
