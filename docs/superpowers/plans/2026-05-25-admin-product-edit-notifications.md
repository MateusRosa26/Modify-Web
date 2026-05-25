# Admin Product Edit + Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow admin to edit any product freely (fix frontend blocks) with seller notification on each edit, and add an admin notifications page for sending manual messages to sellers.

**Architecture:** Two independent features sharing a single migration. Feature 1 fixes `canPublish` gate in `ProductFormSinglePage` and inserts a notification after save. Feature 2 adds a new `AdminNotificationsPage` with form + history table. Both use direct Supabase inserts enabled by a new admin INSERT RLS policy on `notifications`.

**Tech Stack:** React 19, TypeScript, Supabase (RLS + realtime), CSS Modules, React Router, React Query

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `supabase/migrations/20260525000000_admin_notifications.sql` | Create | Migration: expand type CHECK, add admin INSERT policy |
| `src/types/notification.ts` | Modify | Add `admin_product_edit` and `admin_message` types |
| `src/components/notifications/NotificationItem.tsx` | Modify | Render new notification types with appropriate icons/colors |
| `src/components/notifications/NotificationItem.module.css` | Modify | Add `admin` icon variant |
| `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` | Modify | Fix `canPublish` for admin, add note textarea, insert notification after save |
| `src/pages/admin/AdminNotificationsPage.tsx` | Create | Full page: send form + history table |
| `src/pages/admin/AdminNotificationsPage.module.css` | Create | Styles for notifications page |
| `src/constants/routes.ts` | Modify | Add `ADMIN_NOTIFICATIONS` route constant |
| `src/components/layout/AdminLayout/AdminLayout.tsx` | Modify | Add "Notificações" link in sidebar |
| `src/app/routes/admin.routes.tsx` | Modify | Register `/admin/notificacoes` route |

---

## Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260525000000_admin_notifications.sql`

- [ ] **Step 1: Create migration file**

```sql
-- Expand notification type CHECK to include admin types
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'new_order', 'payment_confirmed', 'order_shipped', 'order_delivered',
    'order_cancelled', 'ticket_reply', 'ticket_resolved',
    'shipping_reminder', 'review_reminder', 'product_removed',
    'admin_product_edit', 'admin_message'
  ));

-- Allow admin users to insert notifications directly
CREATE POLICY admin_insert_notifications ON notifications
  FOR INSERT
  WITH CHECK (public.is_admin());

-- Allow admin to read all admin-type notifications (for history in admin panel)
CREATE POLICY admin_read_admin_notifications ON notifications
  FOR SELECT
  USING (
    public.is_admin()
    AND type IN ('admin_product_edit', 'admin_message')
  );
```

- [ ] **Step 2: Apply migration via Supabase Management API**

Run:
```bash
# Extract SUPABASE_ACCESS_TOKEN from .env (handles CRLF)
TOKEN=$(awk -F= '/^SUPABASE_ACCESS_TOKEN/ {gsub(/\r/,""); print $2; exit}' .env)
PROJECT_ID="ubbihsxoyvkprmtaqile"

# Read the migration SQL
SQL=$(cat supabase/migrations/20260525000000_admin_notifications.sql)

# Apply via Management API
curl -s -X POST \
  "https://api.supabase.com/v1/projects/${PROJECT_ID}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"query\": $(echo "$SQL" | jq -Rs .)}" | head -100
```

Expected: Empty array `[]` or success response (no error).

- [ ] **Step 3: Verify migration applied**

Run:
```bash
curl -s -X POST \
  "https://api.supabase.com/v1/projects/${PROJECT_ID}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"query": "SELECT conname, consrc FROM pg_constraint WHERE conname = '\''notifications_type_check'\''"}' | jq .
```

Expected: Shows constraint with `admin_product_edit` and `admin_message` in the check expression.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260525000000_admin_notifications.sql
git commit -m "feat(db): add admin notification types and INSERT policy"
```

---

## Task 2: Update Notification Types

**Files:**
- Modify: `src/types/notification.ts`

- [ ] **Step 1: Add new types to NotificationType union**

In `src/types/notification.ts`, add `admin_product_edit` and `admin_message` to the type union and add `admin_note` to metadata:

```typescript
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
  | 'product_removed'
  | 'admin_product_edit'
  | 'admin_message';

export interface NotificationMetadata {
  order_id?: string;
  order_number?: string;
  ticket_id?: string;
  ticket_number?: string;
  product_id?: string;
  product_name?: string;
  brand_name?: string;
  admin_note?: string;
  [key: string]: string | undefined;
}
```

- [ ] **Step 2: Verify types compile**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No new errors related to notification types.

- [ ] **Step 3: Commit**

```bash
git add src/types/notification.ts
git commit -m "feat(types): add admin_product_edit and admin_message notification types"
```

---

## Task 3: Update NotificationItem to Render Admin Types

**Files:**
- Modify: `src/components/notifications/NotificationItem.tsx`
- Modify: `src/components/notifications/NotificationItem.module.css`

- [ ] **Step 1: Add admin icon variants to ICON_MAP**

In `src/components/notifications/NotificationItem.tsx`, add the import for `FiShield` and `FiMail`, then add entries to `ICON_MAP`:

Add `FiShield, FiMail` to the existing `react-icons/fi` import (line 3):

```typescript
import {
  FiShoppingBag, FiTruck, FiPackage, FiMessageSquare,
  FiAlertTriangle, FiXCircle, FiStar, FiX, FiShield, FiMail,
} from 'react-icons/fi';
```

Add these two entries at the end of the `ICON_MAP` object (after `product_removed`):

```typescript
  admin_product_edit: { icon: <FiShield size={15} />, variant: 'admin' },
  admin_message:      { icon: <FiMail size={15} />,   variant: 'admin' },
```

- [ ] **Step 2: Add CSS variant for admin icon**

In `src/components/notifications/NotificationItem.module.css`, add after the `.icon-wrapper--cancel` block:

```css
.icon-wrapper--admin {
  background: #e8eaf6;
  color: #3949ab;
}
```

- [ ] **Step 3: Verify build compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/notifications/NotificationItem.tsx src/components/notifications/NotificationItem.module.css
git commit -m "feat(notifications): render admin_product_edit and admin_message types"
```

---

## Task 4: Fix Admin Product Editing + Notification on Save

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

This is the core task. Three changes in this file:

1. Fix `canPublish` to be `true` when admin is editing
2. Add a "Nota para o vendedor" textarea in the admin badge
3. Insert notification after successful save

- [ ] **Step 1: Add state for admin note**

After the `const [showDiagnostics, setShowDiagnostics] = useState(false);` line (around line 131), add:

```typescript
  const [adminNote, setAdminNote] = useState('');
```

- [ ] **Step 2: Fix canPublish for admin**

Replace line 73:
```typescript
  const canPublish = sellerProfile?.approval_status === 'approved';
```
with:
```typescript
  const canPublish = isAdminEditRoute || sellerProfile?.approval_status === 'approved';
```

Note: `isAdminEditRoute` is derived from `getEditRouteContext()` on line 98. Since `canPublish` is used before `isAdminEditRoute` is set (line 73 vs 98), we need to move the route context detection earlier. Move the route context block (lines 98-103) to BEFORE the `canPublish` line.

Concretely, reorganize so the order is:

```typescript
  // Move these BEFORE canPublish (currently at lines 94-103)
  const { productId: productIdFromParams } = useParams<{ productId?: string }>();
  const location = useLocation();
  const { isAdminEditRoute, isEditRoute, productIdFromUrl } = getEditRouteContext(
    location.pathname,
    productIdFromParams,
  );
  const exitPath = isAdminEditRoute ? '/admin/produtos' : '/vendedor/produtos';

  // NOW canPublish can reference isAdminEditRoute
  const canPublish = isAdminEditRoute || sellerProfile?.approval_status === 'approved';
```

- [ ] **Step 3: Add note textarea to admin badge**

Replace the existing admin badge block (lines 1063-1081):

```tsx
      {isAdminEditRoute && (
        <div className="product-form__admin-badge" role="status" aria-live="polite">
          <div className="product-form__admin-badge-header">
            <FiShield aria-hidden="true" />
            <span>
              Editando como administrador — Loja:{' '}
              <strong>{state.data.brandName ?? '—'}</strong>
            </span>
            {state.data.sellerSlug && (
              <a
                href={`/loja/${state.data.sellerSlug}`}
                target="_blank"
                rel="noreferrer"
                className="product-form__admin-badge-link"
              >
                ver loja
              </a>
            )}
          </div>
          <textarea
            className="product-form__admin-note"
            placeholder="Nota para o vendedor (opcional) — ex: Ajustamos o preço para a campanha de inverno"
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            maxLength={500}
            rows={2}
          />
        </div>
      )}
```

- [ ] **Step 4: Add CSS for the admin note textarea**

In `src/pages/seller/products/wizard/ProductFormSinglePage.css`, find the existing `.product-form__admin-badge` styles and add after them:

```css
.product-form__admin-badge-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.product-form__admin-note {
  width: 100%;
  margin-top: 8px;
  padding: 8px 12px;
  border: 1px solid #c5cae9;
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
  resize: vertical;
  min-height: 48px;
  max-height: 120px;
  background: #fff;
  color: #333;
}

.product-form__admin-note::placeholder {
  color: #999;
}

.product-form__admin-note:focus {
  outline: none;
  border-color: #3949ab;
  box-shadow: 0 0 0 2px rgba(57, 73, 171, 0.15);
}
```

- [ ] **Step 5: Insert notification after successful admin save**

Inside the `saveProduct` function, after `setSaveSuccess(true);` (around line 895) and before `localStorage.removeItem('product_edit_data');`, add the notification insertion block. This runs only when `isAdminEditRoute && editingProductId`:

```typescript
        // Notify seller about admin edit
        if (isAdminEditRoute && editingProductId && state.data.sellerId) {
          try {
            const { data: sellerProfile } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', state.data.sellerId)
              .single();

            if (sellerProfile?.user_id) {
              await supabase.from('notifications').insert({
                user_id: sellerProfile.user_id,
                type: 'admin_product_edit' as const,
                title: `A equipe Modify editou seu produto "${state.data.name}"`,
                body: adminNote.trim() || null,
                action_url: `/produto/${result.productId}`,
                metadata: {
                  product_id: result.productId,
                  product_name: state.data.name,
                  brand_name: state.data.brandName ?? undefined,
                },
              });
            }
          } catch (notifErr) {
            console.error('Erro ao enviar notificação ao vendedor:', notifErr);
          }
        }
```

Note: The variable name `sellerProfile` conflicts with the hook-level `const { sellerProfile } = useSellerProfile();` on line 72. Rename the inner variable:

```typescript
            const { data: sellerData } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', state.data.sellerId)
              .single();

            if (sellerData?.user_id) {
              await supabase.from('notifications').insert({
                user_id: sellerData.user_id,
```

- [ ] **Step 6: Verify build compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No errors.

- [ ] **Step 7: Commit**

```bash
git add src/pages/seller/products/wizard/ProductFormSinglePage.tsx src/pages/seller/products/wizard/ProductFormSinglePage.css
git commit -m "feat(admin): fix product editing permissions and notify seller on edit"
```

---

## Task 5: Add Route Constant and Sidebar Link

**Files:**
- Modify: `src/constants/routes.ts`
- Modify: `src/components/layout/AdminLayout/AdminLayout.tsx`

- [ ] **Step 1: Add ADMIN_NOTIFICATIONS route constant**

In `src/constants/routes.ts`, add after `ADMIN_ANALYTICS_VISITOR_DETAIL` (line 115):

```typescript
  ADMIN_NOTIFICATIONS: '/admin/notificacoes',
```

- [ ] **Step 2: Add sidebar link in AdminLayout**

In `src/components/layout/AdminLayout/AdminLayout.tsx`:

First, add `FiBell` to the import (line 5):

```typescript
import { FiHome, FiShoppingBag, FiLogOut, FiPackage, FiUsers, FiUser, FiTag, FiShare2, FiBarChart2, FiCalendar, FiBell } from 'react-icons/fi';
```

Then add the NavLink after the Campanhas link (after line 120, before the closing `</nav>`):

```tsx
          <NavLink
            to={ROUTES.ADMIN_NOTIFICATIONS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiBell size={20} />
            <span>Notificações</span>
          </NavLink>
```

- [ ] **Step 3: Verify build compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/constants/routes.ts src/components/layout/AdminLayout/AdminLayout.tsx
git commit -m "feat(admin): add notifications route and sidebar link"
```

---

## Task 6: Create AdminNotificationsPage

**Files:**
- Create: `src/pages/admin/AdminNotificationsPage.tsx`
- Create: `src/pages/admin/AdminNotificationsPage.module.css`

- [ ] **Step 1: Create the page component**

Create `src/pages/admin/AdminNotificationsPage.tsx`:

```tsx
import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { FiSend, FiSearch } from 'react-icons/fi';
import { AlertModal } from '@components/common/AlertModal';
import type { AlertType } from '@components/common/AlertModal';
import s from './AdminNotificationsPage.module.css';

interface SellerOption {
  id: string;
  user_id: string;
  brand_name: string;
}

interface SentNotification {
  id: string;
  title: string;
  body: string | null;
  type: string;
  created_at: string;
  user_id: string;
}

function useApprovedSellers() {
  return useQuery({
    queryKey: ['admin', 'approved-sellers'],
    queryFn: async (): Promise<SellerOption[]> => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, user_id, brand_name')
        .eq('approval_status', 'approved')
        .order('brand_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as SellerOption[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

function useAdminNotificationHistory() {
  return useQuery({
    queryKey: ['admin', 'notification-history'],
    queryFn: async (): Promise<SentNotification[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, body, type, created_at, user_id')
        .in('type', ['admin_product_edit', 'admin_message'])
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as SentNotification[];
    },
    staleTime: 30 * 1000,
  });
}

export const AdminNotificationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: sellers = [], isLoading: loadingSellers } = useApprovedSellers();
  const { data: history = [], isLoading: loadingHistory } = useAdminNotificationHistory();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [recipient, setRecipient] = useState<'all' | string>('all');
  const [sellerSearch, setSellerSearch] = useState('');
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    type: AlertType;
    title: string;
    message: string;
  }>({ isOpen: false, type: 'info', title: '', message: '' });

  const filteredSellers = sellers.filter((sel) =>
    sel.brand_name.toLowerCase().includes(sellerSearch.toLowerCase())
  );

  const sendMutation = useMutation({
    mutationFn: async () => {
      const targetSellers =
        recipient === 'all'
          ? sellers
          : sellers.filter((sel) => sel.id === recipient);

      if (targetSellers.length === 0) throw new Error('Nenhum vendedor encontrado');

      const notifications = targetSellers.map((sel) => ({
        user_id: sel.user_id,
        type: 'admin_message' as const,
        title: title.trim(),
        body: body.trim() || null,
        action_url: null,
        metadata: { brand_name: sel.brand_name },
      }));

      const { error } = await supabase.from('notifications').insert(notifications);
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle('');
      setBody('');
      setRecipient('all');
      queryClient.invalidateQueries({ queryKey: ['admin', 'notification-history'] });
      setAlertModal({
        isOpen: true,
        type: 'success',
        title: 'Notificação enviada',
        message:
          recipient === 'all'
            ? `Notificação enviada para ${sellers.length} lojas.`
            : 'Notificação enviada para a loja selecionada.',
      });
    },
    onError: (err: Error) => {
      setAlertModal({
        isOpen: true,
        type: 'error',
        title: 'Erro ao enviar',
        message: err.message || 'Erro ao enviar notificação. Tente novamente.',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!body.trim()) return;

    const recipientLabel =
      recipient === 'all'
        ? `todas as ${sellers.length} lojas`
        : sellers.find((sel) => sel.id === recipient)?.brand_name ?? 'loja selecionada';

    if (!confirm(`Enviar notificação para ${recipientLabel}?`)) return;

    sendMutation.mutate();
  };

  const selectedSellerName =
    recipient !== 'all'
      ? sellers.find((sel) => sel.id === recipient)?.brand_name
      : null;

  // Build a map of user_id → brand_name for the history table
  const sellerByUserId = new Map(sellers.map((sel) => [sel.user_id, sel.brand_name]));

  return (
    <div className={s.page}>
      <h1 className={s.heading}>Notificações</h1>

      <form className={s.form} onSubmit={handleSubmit}>
        <h2 className={s['form-title']}>Enviar notificação</h2>

        <label className={s.label}>
          Destinatário
          <select
            className={s.select}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          >
            <option value="all">Todas as lojas ({sellers.length})</option>
            {sellers.map((sel) => (
              <option key={sel.id} value={sel.id}>
                {sel.brand_name}
              </option>
            ))}
          </select>
        </label>

        <label className={s.label}>
          Título
          <input
            className={s.input}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Campanha de inverno começa amanhã"
            maxLength={200}
            required
          />
        </label>

        <label className={s.label}>
          Mensagem
          <textarea
            className={s.textarea}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ex: Prepare seus produtos para a campanha. Produtos com desconto terão destaque na vitrine."
            maxLength={1000}
            rows={4}
            required
          />
        </label>

        <button
          type="submit"
          className={s['submit-btn']}
          disabled={sendMutation.isPending || !title.trim() || !body.trim()}
        >
          <FiSend size={16} />
          {sendMutation.isPending ? 'Enviando...' : 'Enviar Notificação'}
        </button>
      </form>

      <section className={s.history}>
        <h2 className={s['history-title']}>Histórico de envios</h2>

        {loadingHistory ? (
          <p className={s['history-loading']}>Carregando...</p>
        ) : history.length === 0 ? (
          <p className={s['history-empty']}>Nenhuma notificação enviada ainda.</p>
        ) : (
          <table className={s.table}>
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Título</th>
                <th>Destinatário</th>
              </tr>
            </thead>
            <tbody>
              {history.map((notif) => (
                <tr key={notif.id}>
                  <td className={s['table-date']}>
                    {new Date(notif.created_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td>
                    <span
                      className={`${s.badge} ${
                        notif.type === 'admin_message'
                          ? s['badge--message']
                          : s['badge--edit']
                      }`}
                    >
                      {notif.type === 'admin_message' ? 'Mensagem' : 'Edição'}
                    </span>
                  </td>
                  <td className={s['table-title']}>{notif.title}</td>
                  <td>{sellerByUserId.get(notif.user_id) ?? 'Vendedor'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <AlertModal
        isOpen={alertModal.isOpen}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
```

- [ ] **Step 2: Create CSS module**

Create `src/pages/admin/AdminNotificationsPage.module.css`:

```css
.page {
  padding: 24px;
  max-width: 900px;
}

.heading {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 24px;
  color: #1a1a1a;
}

/* --- Form --- */
.form {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 24px;
  margin-bottom: 32px;
}

.form-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 20px;
  color: #333;
}

.label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #444;
  margin-bottom: 16px;
}

.select,
.input,
.textarea {
  font-size: 14px;
  font-family: inherit;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  color: #1a1a1a;
  background: #fff;
  transition: border-color 0.15s;
}

.select:focus,
.input:focus,
.textarea:focus {
  outline: none;
  border-color: #e6a57e;
  box-shadow: 0 0 0 2px rgba(230, 165, 126, 0.15);
}

.textarea {
  resize: vertical;
  min-height: 80px;
  max-height: 200px;
}

.submit-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: #e6a57e;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
}

.submit-btn:hover:not(:disabled) {
  background: #d4916a;
}

.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* --- History --- */
.history {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 24px;
}

.history-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px;
  color: #333;
}

.history-loading,
.history-empty {
  font-size: 14px;
  color: #888;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.table th {
  text-align: left;
  padding: 10px 12px;
  font-weight: 600;
  color: #555;
  border-bottom: 2px solid #e5e7eb;
  white-space: nowrap;
}

.table td {
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f0;
  color: #333;
}

.table tbody tr:hover {
  background: #faf8f6;
}

.table-date {
  white-space: nowrap;
  color: #888;
  font-size: 12px;
}

.table-title {
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.badge--message {
  background: #e8eaf6;
  color: #3949ab;
}

.badge--edit {
  background: #e3f2fd;
  color: #1565c0;
}

/* --- Responsive --- */
@media (max-width: 768px) {
  .page {
    padding: 16px;
  }

  .form,
  .history {
    padding: 16px;
  }

  .table {
    font-size: 12px;
  }

  .table th,
  .table td {
    padding: 8px;
  }

  .table-title {
    max-width: 150px;
  }
}
```

- [ ] **Step 3: Verify build compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/pages/admin/AdminNotificationsPage.tsx src/pages/admin/AdminNotificationsPage.module.css
git commit -m "feat(admin): create notifications page with send form and history"
```

---

## Task 7: Register Route

**Files:**
- Modify: `src/app/routes/admin.routes.tsx`

- [ ] **Step 1: Add lazy import**

After the existing lazy imports (around line 41), add:

```typescript
const AdminNotificationsPage = lazy(() =>
  import('@pages/admin/AdminNotificationsPage').then(m => ({ default: m.AdminNotificationsPage }))
);
```

- [ ] **Step 2: Add route in adminRoutes (JSX fragment)**

In the `adminRoutes` JSX fragment, add after the Campanhas `:id` route (after line 197, before the analytics route):

```tsx
    <Route
      path={ROUTES.ADMIN_NOTIFICATIONS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <AdminNotificationsPage />
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
```

- [ ] **Step 3: Add route in AdminRoutesComponent**

In the `AdminRoutesComponent` function, add after the `campanhas/:id` line (after line 261):

```typescript
    {adminRelativeRoute('/notificacoes', AdminNotificationsPage)}
```

- [ ] **Step 4: Verify build compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`

Expected: No errors.

- [ ] **Step 5: Full build check**

Run: `npm run build 2>&1 | tail -20`

Expected: Build succeeds. The new page is included in the `seller-admin` chunk.

- [ ] **Step 6: Commit**

```bash
git add src/app/routes/admin.routes.tsx
git commit -m "feat(admin): register /admin/notificacoes route"
```

---

## Task 8: Visual Verification

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Verify admin product editing**

1. Navigate to `/admin/produtos`
2. Click "Editar" on any product
3. Confirm the "Publicar Produto" / "Salvar Alterações" button is visible (not the "Após a aprovação da loja..." message)
4. Confirm the admin badge shows the textarea for "Nota para o vendedor"
5. Make a minor change, add a note, and click save
6. Confirm save succeeds

- [ ] **Step 3: Verify notification was created**

Check the seller's notification bell, or query the DB:
```sql
SELECT * FROM notifications WHERE type = 'admin_product_edit' ORDER BY created_at DESC LIMIT 5;
```

- [ ] **Step 4: Verify admin notifications page**

1. Navigate to `/admin/notificacoes`
2. Confirm the sidebar shows "Notificações" link
3. Fill in the form (title, message, select a seller or "all")
4. Send notification
5. Confirm success modal appears
6. Confirm the history table updates with the sent notification

- [ ] **Step 5: Verify seller receives notification**

Log in as the seller who received the notification. Check the bell icon shows the new notification with the admin shield icon and correct title/body.
