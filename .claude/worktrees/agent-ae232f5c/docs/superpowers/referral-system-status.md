# Sistema de Referral/Afiliados — Status e Acoes Manuais

> **Data:** 2026-04-05
> **Branch:** `referal2`
> **Status:** Codigo completo, aguardando deploy

---

## O que foi implementado

### Database (7 migrations)

| Migration | Descricao |
|-----------|-----------|
| `20260401100000_referral_affiliate_system.sql` | 8 tabelas, indexes, RLS, seed data (tiers + milestones) |
| `20260401200000_fix_referral_security.sql` | Unique index anti-spam, trigger protecao de colunas |
| `20260401300000_checkout_referral_integration.sql` | `buyer_discount_percent`, `custom_discount_rate`, trigger atualizado |
| `20260402100000_referral_cron_schedule.sql` | pg_cron: referral-cron a cada 6h |
| `20260402200000_referral_commission_trigger.sql` | DB trigger: chama referral-commission quando pedido vira PAID |
| `20260403100000_affiliate_withdrawal_rpc.sql` | RPC `request_affiliate_withdrawal` (atomico, SECURITY DEFINER) |
| `20260404100000_allow_admin_affiliate_updates.sql` | Trigger permite admin, RPC `admin_process_withdrawal_rejection` |

### Edge Functions (2)

| Function | Descricao |
|----------|-----------|
| `supabase/functions/referral-commission/index.ts` | Calcula comissao, atualiza saldos, verifica tier, milestones, emails |
| `supabase/functions/referral-cron/index.ts` | Libera comissoes da quarentena (14 dias), cancela se pedido cancelado |

### Frontend — Hooks (8)

| Hook | Arquivo |
|------|---------|
| `useReferralTracking` | `src/hooks/referral/use-referral-tracking.ts` |
| `useValidateReferralCode` | `src/hooks/referral/use-validate-referral-code.ts` |
| `useAffiliateProfile` | `src/hooks/referral/use-affiliate-profile.ts` |
| `useAffiliateCommissions` | `src/hooks/referral/use-affiliate-commissions.ts` |
| `useAffiliateWithdrawals` | `src/hooks/referral/use-affiliate-withdrawals.ts` |
| `useAffiliateDashboardStats` | `src/hooks/referral/use-affiliate-dashboard-stats.ts` |
| `useReferralProgress` | `src/hooks/referral/use-referral-progress.ts` |
| `useAdminAffiliates` | `src/hooks/admin/use-admin-affiliates.ts` |
| `useAdminWithdrawals` | `src/hooks/admin/use-admin-withdrawals.ts` |

### Frontend — Pages (8)

| Rota | Pagina | Descricao |
|------|--------|-----------|
| `/afiliados` | `AffiliateLandingPage` | Landing publica — beneficios, tiers, CTA |
| `/user/affiliate/signup` | `AffiliateSignupPage` | Formulario PIX, status do cadastro |
| `/user/affiliate` | `AffiliateDashboardPage` | Saldo, vendas, tier, link, comissoes recentes |
| `/user/affiliate/settings` | `AffiliateSettingsPage` | PIX, saques, progresso tier |
| `/user/referrals` | `ReferralProgressPage` | Indicacoes do cliente, milestones, cupons |
| `/admin/affiliates` | `AdminAffiliatesPage` | Lista, aprovar/rejeitar/suspender afiliados |
| `/admin/affiliates/withdrawals` | `AdminWithdrawalsPage` | Processar saques (pagar/rejeitar) |
| `/admin/affiliates/tiers` | `AdminAffiliateTiersPage` | Editar tiers e milestones |

### Integracoes feitas

- **App.tsx:** `<ReferralTracker />` detecta `?ref=CODE` na URL
- **Checkout:** Campo unificado cupom/referral, validacao cascata
- **CheckoutContext:** Estado referral mutuamente exclusivo com cupom
- **useCreateOrder:** Salva `referral_code` no pedido, chama edge function
- **Header:** Link "Programa de Afiliados" no dropdown do usuario
- **Admin sidebar:** Link "Afiliados" na navegacao

---

## Status do deploy (verificado via MCP em 2026-04-05)

### JA APLICADO

- 8 tabelas de referral (com RLS) — OK
- Seed data (3 tiers + 3 milestones) — OK
- `orders.referral_code` column — OK
- `affiliate_tiers.buyer_discount_percent` — OK
- `affiliate_profiles.custom_discount_rate` — OK
- `pg_cron` extensao — Instalada v1.6
- `pg_net` extensao — Instalada v0.19.5
- Edge function `referral-commission` — ACTIVE
- Edge function `referral-cron` — ACTIVE

### PRECISA VERIFICAR MANUALMENTE (SQL Editor)

Executar no SQL Editor do Supabase Dashboard:

```sql
-- 1. RPC request_affiliate_withdrawal existe?
SELECT proname FROM pg_proc WHERE proname = 'request_affiliate_withdrawal';

-- 2. RPC admin_process_withdrawal_rejection existe?
SELECT proname FROM pg_proc WHERE proname = 'admin_process_withdrawal_rejection';

-- 3. Trigger de protecao tem admin bypass? (deve conter 'user_type')
SELECT prosrc FROM pg_proc WHERE proname = 'protect_affiliate_profile_columns';
```

**Se alguma falhar, aplicar no SQL Editor:**

1. Se `request_affiliate_withdrawal` nao existir:
   → Executar `supabase/migrations/20260403100000_affiliate_withdrawal_rpc.sql`

2. Se `admin_process_withdrawal_rejection` nao existir OU se `protect_affiliate_profile_columns` nao menciona 'user_type':
   → Executar `supabase/migrations/20260404100000_allow_admin_affiliate_updates.sql`

### DEPLOY DO FRONTEND

Merge da branch `referal2` na `main` e push para Vercel.

---

## Fluxo de teste pos-deploy

### Teste 1: Cadastro de afiliado
1. Logar como usuario normal
2. Acessar `/afiliados` → clicar "Quero ser afiliado"
3. Preencher chave PIX → submeter
4. Verificar que `affiliate_profiles` tem row com `status=pending`

### Teste 2: Aprovacao pelo admin
1. Logar como admin
2. Acessar `/admin/affiliates`
3. Encontrar o afiliado pendente → clicar "Aprovar"
4. Verificar que `affiliate_profiles.status = approved`
5. Verificar que `referral_codes` tem row com o codigo do afiliado

### Teste 3: Link de referral
1. Abrir `www.modifybr.com.br?ref=CODIGO` (codigo do afiliado aprovado)
2. Verificar que localStorage tem `modify_referral`
3. Verificar que `referral_tracking` tem row

### Teste 4: Checkout com codigo
1. Adicionar produto ao carrinho
2. No checkout, digitar o codigo do afiliado
3. Verificar que desconto e aplicado
4. Finalizar compra
5. Verificar que `orders.referral_code` foi preenchido

### Teste 5: Comissao
1. Apos pagamento confirmado (PAID), verificar que `affiliate_commissions` tem row
2. Verificar que `affiliate_profiles.pending_balance` aumentou
3. Apos 14 dias (ou forcar manualmente chamando referral-cron), verificar que comissao mudou para `available`

### Teste 6: Saque
1. Logar como afiliado com saldo >= R$50
2. Acessar `/user/affiliate/settings` → "Solicitar saque"
3. Admin acessar `/admin/affiliates/withdrawals` → processar

---

## Bugs encontrados e corrigidos (code review 2026-04-05)

### Criticos (corrigidos)

1. **`users` table usa `first_name`, nao `name`** — 5 arquivos corrigidos (2 hooks referral, 2 hooks admin, 2 edge functions). Sem correcao, admin pages falhavam e codigos eram gerados como "USER".

2. **`referral_codes` sem RLS INSERT/UPDATE para admin** — nova migration `20260405100000_fix_referral_codes_admin_rls.sql`. Sem isso, aprovacao de afiliados criava perfil approved mas sem codigo funcional no checkout.

3. **Race condition read-then-write nos balances** — nova migration `20260405200000_atomic_balance_rpcs.sql` com 3 RPCs atomicas (`add_affiliate_commission_stats`, `release_affiliate_commission`, `cancel_affiliate_commission`). Edge functions atualizadas para usar RPCs.

### Medios (corrigidos)

4. **`navigate()` durante render** em AffiliateDashboardPage e AffiliateSettingsPage — movido para `useEffect`.

5. **Admin page sem links para sub-paginas** — adicionados botoes "Saques" e "Tiers e Metas" no header da AdminAffiliatesPage.

### Pendentes (baixo risco, corrigir no futuro)

- `referral_codes.discount_value` e `discount_type` ignorados na validacao (sempre usa tier/custom rate)
- Cron sem batch limit (pode timeout se muitas comissoes)
- `referral_tracking` update marca todos os visitors nao-convertidos de um codigo (nao so o comprador)
- Milestone loop pula milestones intermediarios (recompensa so o maior)

## Migrations pendentes de aplicar (2026-04-05)

Aplicar no SQL Editor do Supabase **nesta ordem**:

1. `supabase/migrations/20260405100000_fix_referral_codes_admin_rls.sql`
2. `supabase/migrations/20260405200000_atomic_balance_rpcs.sql`

Depois fazer re-deploy das edge functions:

```bash
supabase functions deploy referral-commission --project-ref ubbihsxoyvkprmtaqile
supabase functions deploy referral-cron --project-ref ubbihsxoyvkprmtaqile
```

---

## Nao implementado (fora do escopo atual)

| Item | Prioridade | Descricao |
|------|-----------|-----------|
| Fluxo C: auto-referrer na 1a compra | Baixa | Trigger para criar perfil referrer automaticamente quando cliente faz 1a compra |
| Email de aprovacao/rejeicao | Media | Enviar email quando admin aprova/rejeita afiliado |
| Email de novo cadastro para admin | Media | Notificar admin quando novo afiliado se cadastra |
| `referral-notifications` hub | Baixa | Spec original previa function separada para emails; foi inlined |
| Link "Minhas indicacoes" no menu lateral | Baixa | Adicionar link no UserLayout sidebar para referrers |
