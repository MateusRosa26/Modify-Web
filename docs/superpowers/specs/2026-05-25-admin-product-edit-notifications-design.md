# Admin Product Edit + Notifications System

**Data:** 2026-05-25
**Status:** Aprovado
**Escopo:** 2 features independentes

---

## Feature 1: Admin Editar Produtos Livremente + Notificação ao Seller

### Problema

O admin não consegue salvar alterações em produtos pelo painel admin. Causas (100% frontend):

1. `canPublish` em `ProductFormSinglePage.tsx:73` depende de `sellerProfile?.approval_status === 'approved'`. Admin não tem seller profile → `canPublish = false`.
2. `saveProduct()` linha 350 força `DRAFT` quando `canPublish` é false → admin nunca consegue salvar como `ACTIVE`.
3. UI mostra "Após a aprovação da loja, você poderá publicar produtos" em vez do botão Publicar.

O RLS no banco já permite admin editar (migration `20260430120000_admin_product_editor.sql`). O problema é exclusivamente no frontend.

### Solução

**Correção do `canPublish`:**
- Quando `isAdminEditRoute === true`, `canPublish` deve ser `true` independente do seller profile.
- Na função `saveProduct()`, admin bypassa a restrição de forçar DRAFT.

**Nota para o vendedor (opcional):**
- Adicionar um `<textarea>` no banner de admin (o banner com ícone de escudo que já mostra "Editando como administrador — Loja: X").
- Placeholder: "Nota para o vendedor (opcional) — ex: Ajustamos o preço para a campanha de inverno"
- Campo 100% opcional. Se vazio, notificação vai sem body.

**Notificação após salvar:**
- Após `saveProduct()` retornar sucesso E `isAdminEditRoute === true`:
  1. Buscar o `user_id` do seller via `seller_profiles` usando o `sellerId` do produto
  2. Inserir notificação na tabela `notifications`:
     - `user_id`: user_id do seller
     - `type`: `admin_product_edit`
     - `title`: `A equipe Modify editou seu produto "${productName}"`
     - `body`: conteúdo do textarea (ou null se vazio)
     - `action_url`: `/produto/${productId}` (link para ver o produto)
     - `metadata`: `{ product_id, product_name, brand_name }`

### Arquivos Alterados

| Arquivo | Mudança |
|---------|---------|
| `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` | Fix `canPublish` para admin, textarea de nota, insert notificação após save |
| `src/types/notification.ts` | Adicionar `admin_product_edit` e `admin_message` ao tipo |
| `src/hooks/notifications/use-notifications.ts` | Atualizar se necessário para renderizar novos tipos |
| `src/components/notifications/NotificationItem.tsx` | Renderizar novos tipos com ícone/texto apropriado |
| Migration SQL | ALTER CHECK constraint, nova RLS policy INSERT para admin |

---

## Feature 2: Aba de Notificações no Admin

### Funcionalidade

Nova página no painel admin para enviar notificações manuais para lojas.

**Formulário de envio:**
- **Título** (input text, obrigatório, max 200 chars)
- **Mensagem** (textarea, obrigatório, max 1000 chars)
- **Destinatário** (select):
  - "Todas as lojas" — envia para todos os sellers com `approval_status = 'approved'`
  - Loja específica — dropdown com busca, mostra `brand_name` das lojas aprovadas
- **Botão:** "Enviar Notificação" com confirmação antes de enviar

**Histórico de envios:**
- Abaixo do formulário, tabela com as últimas 50 notificações tipo `admin_message` ou `admin_product_edit`
- Colunas: Data, Título, Destinatário(s), Tipo
- Ordenado por `created_at DESC`

**Lógica de envio:**
- Loja individual: 1 insert em `notifications`
- Todas as lojas: buscar `user_id` de todos os sellers aprovados, fazer batch insert (Supabase aceita array no `.insert([...])`)
- Tipo: `admin_message`
- `action_url`: null (mensagem informativa, sem link)

### Arquivos Novos/Alterados

| Arquivo | Mudança |
|---------|---------|
| `src/pages/admin/AdminNotificationsPage.tsx` | **NOVO** — página completa |
| `src/pages/admin/AdminNotificationsPage.module.css` | **NOVO** — estilos |
| `src/app/routes/admin.routes.tsx` | Adicionar rota `/admin/notificacoes` |
| `src/components/layout/AdminLayout/AdminLayout.tsx` | Adicionar link "Notificações" na sidebar |
| `src/constants/routes.ts` | Adicionar `ADMIN_NOTIFICATIONS` se existir padrão de constantes de rota |

---

## Mudanças no Banco (Migration)

Uma única migration para ambas as features:

```sql
-- 1. Adicionar novos tipos ao CHECK constraint
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'new_order', 'payment_confirmed', 'order_shipped', 'order_delivered',
    'order_cancelled', 'ticket_reply', 'ticket_resolved',
    'shipping_reminder', 'review_reminder', 'product_removed',
    'admin_product_edit', 'admin_message'
  ));

-- 2. Permitir admin inserir notificações
CREATE POLICY admin_insert_notifications ON notifications
  FOR INSERT
  WITH CHECK (public.is_admin());
```

---

## Tipo Notification Atualizado

```typescript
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
```

---

## Renderização dos Novos Tipos no NotificationItem

| Tipo | Ícone | Cor | Texto padrão |
|------|-------|-----|-------------|
| `admin_product_edit` | `FiEdit` ou `FiShield` | Azul | Título dinâmico do campo `title` |
| `admin_message` | `FiBell` ou `FiMail` | Roxo | Título dinâmico do campo `title` |

---

## Fora de Escopo

- Notificações por email (futuro)
- Agendamento de envio
- Templates reutilizáveis
- Push notifications
- Diff automático de campos alterados
