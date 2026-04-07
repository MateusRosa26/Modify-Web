# Spec: Edge Functions do Sistema de Referral

> **Data:** 2026-04-02
> **Status:** Aprovado
> **Branch:** `referal2`
> **Spec pai:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` (Seção 6)

---

## 1. Visão Geral

Duas edge functions standalone + modificações em webhooks existentes + remoção de chamada no frontend:

| Function | Tipo | Trigger |
|----------|------|---------|
| `referral-commission` | Edge function | Chamada por `mp-webhook` e `mp-process-payment` após pagamento PAID |
| `referral-cron` | Edge function | pg_cron a cada 6h |

Emails são montados inline em cada function e enviados via `send-email` (Resend API).

---

## 2. `referral-commission`

### Trigger
Chamada por `mp-webhook` (PIX) e `mp-process-payment` (cartão) após confirmação de pagamento.

### Input
```json
{ "orderId": "uuid", "orderNumber": "string" }
```

### Fluxo

1. Busca o pedido → verifica se tem `referral_code`
2. Se não tem → retorna `{ success: true, skipped: true }` (maioria dos pedidos)
3. Busca `referral_codes` pelo código → pega `affiliate_id`
4. Busca `affiliate_profiles` → valida `status = 'approved'`
5. Bloqueia auto-comissão: `affiliate.user_id !== order.user_id`
6. **Idempotência:** verifica se já existe `affiliate_commissions` para esse `order_id` → se sim, retorna
7. Determina taxa de comissão: `custom_commission_rate ?? tier.commission_percent`
8. Calcula comissão: `(order.subtotal - order.discount_amount) × rate`
9. Insere `affiliate_commissions`:
   - `affiliate_id`, `order_id`, `order_amount`, `commission_percent`, `commission_amount`
   - `status = 'pending'`
   - `quarantine_until = now() + 14 dias`
10. Atualiza `affiliate_profiles`:
    - `total_sales_count += 1`
    - `total_sales_amount += order_amount`
    - `pending_balance += commission_amount`
11. Atualiza `referral_tracking`: marca `converted_order_id` para o visitor
12. **Promoção de tier:** compara `total_sales_count` com `affiliate_tiers.min_sales_count`. Se qualifica para tier superior, atualiza `tier_id`.
13. **Milestones (se type=referrer):** conta indicações convertidas, compara com `referral_milestones`, gera cupom se atingiu novo milestone.
14. **Email ao afiliado:** "Nova venda atribuída!"
15. **Email ao cliente (se milestone atingido):** "Parabéns! Cupom de X%!"

### Idempotência
Verifica `affiliate_commissions` por `order_id` (UNIQUE constraint) antes de inserir. Se já existe, retorna sem duplicar.

---

## 3. `referral-cron`

### Trigger
pg_cron a cada 6h.

### Fluxo

1. Busca `affiliate_commissions` com `status = 'pending'` E `quarantine_until <= now()`
2. Para cada comissão:
   - Busca `orders` pelo `order_id`
   - Se `orders.status = 'CANCELLED'` OU `orders.payment_status = 'REFUNDED'`:
     - Atualiza comissão: `status = 'cancelled'`
     - Debita `affiliate_profiles.pending_balance` pelo valor da comissão
   - Se pedido OK:
     - Atualiza comissão: `status = 'available'`
     - Move valor: `pending_balance -= commission_amount`, `balance += commission_amount`
   - **Email ao afiliado (se liberada):** "Comissão de R$X liberada!"
3. Retorna `{ released: N, cancelled: M }`

### Idempotência
Só processa comissões com `status = 'pending'`. Uma vez alterado para `available` ou `cancelled`, não é processado de novo.

### pg_cron setup
```sql
SELECT cron.schedule(
  'referral-quarantine-release',
  '0 */6 * * *',
  $$SELECT net.http_post(
    url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/referral-cron',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('supabase.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  )$$
);
```

---

## 4. Modificações em webhooks existentes

### `mp-webhook` (PIX async)
Após atualizar pedido para `PAID` e chamar `notify-seller-new-sale`, adicionar:
```typescript
try {
  await supabaseAdmin.functions.invoke('referral-commission', {
    body: { orderId: order.id, orderNumber: order.order_number }
  });
} catch (e) {
  console.error('[mp-webhook] Erro referral-commission:', e);
}
```

### `mp-process-payment` (cartão síncrono)
Mesmo bloco, após atualizar pedido para `PAID` quando `paymentStatus === 'approved'`.

### Ambos: não-bloqueante
O erro na chamada de `referral-commission` é logado mas **não** falha o webhook. O pedido e pagamento procedem normalmente.

---

## 5. Remoção da chamada no frontend

### `useCreateOrder.ts`
Remover o bloco "7. Trigger referral commission" adicionado no Sub-projeto 4:
- Remover: `supabase.functions.invoke('referral-commission', ...)`
- Remover: atualização de `referral_tracking.converted_order_id`
- **Manter:** `referral_code` no insert do pedido (a function precisa)
- **Manter:** `localStorage.removeItem('modify_referral')` (limpeza do cookie)

---

## 6. Geração de cupom no milestone (referrer)

Quando `referral-commission` detecta que um referrer atingiu um milestone:

1. Conta indicações convertidas: `affiliate_commissions` com `status != 'cancelled'` para o afiliado
2. Compara com `referral_milestones.required_referrals`
3. Se atingiu milestone não recompensado (não existe em `referral_milestone_rewards`):
   - Cria cupom na tabela `coupons`:
     - `code`: `MILE-{NOME}{4 dígitos}` (ex: `MILE-JOAO2847`)
     - `discount_type`: `'percentage'`
     - `discount_value`: `milestone.reward_discount_percent`
     - `max_uses`: 1
     - `max_uses_per_user`: 1
     - `subsidy_type`: `'platform'`
     - `is_active`: true
     - `valid_until`: now() + 90 dias
   - Insere `referral_milestone_rewards` (affiliate_id, milestone_id, coupon_id)
4. Envia email com o cupom

---

## 7. Emails (3 inline)

Todos montam HTML inline na function e enviam via `supabase.functions.invoke('send-email', { body: { to, subject, html, text } })`.

### Email 1: Venda atribuída (`referral-commission`)
- **Destinatário:** Afiliado
- **Assunto:** "Nova venda atribuída! 🎉"
- **Conteúdo:** Nome do afiliado, nº do pedido, valor da comissão, data de liberação (+14 dias), saldo pendente, CTA para dashboard

### Email 2: Milestone atingido (`referral-commission`)
- **Destinatário:** Cliente referrer
- **Assunto:** "Parabéns! Você ganhou um cupom de desconto!"
- **Conteúdo:** Quantidade de indicações, código do cupom, % desconto, validade, CTA para usar

### Email 3: Comissão liberada (`referral-cron`)
- **Destinatário:** Afiliado
- **Assunto:** "Comissão liberada! 💰"
- **Conteúdo:** Valor liberado, saldo disponível total, CTA para solicitar saque

Os outros 3 emails do spec original (affiliate_approved, affiliate_rejected, withdrawal_processed) ficam para os sub-projetos Admin/Dashboard.

---

## 8. Padrão técnico (Deno edge functions)

Seguir o padrão existente do projeto:
```typescript
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req: Request) => {
  // CORS headers
  // POST only
  // Service role client
  // Business logic
  // Return JSON response
});
```

- Deno runtime, JSR imports
- Service role para acesso total ao banco
- CORS headers padrão
- Logs via `console.log/error`
- Cada function é self-contained (sem `_shared`)
