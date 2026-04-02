# Spec: Dashboard do Afiliado

> **Data:** 2026-04-02
> **Status:** Aprovado
> **Branch:** `referal2`
> **Spec pai:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` (Seção 5)

---

## 1. Visão Geral

Duas páginas para o afiliado aprovado gerenciar seu programa. Sem sidebar — navegação pelo header dropdown. Layout usa `UserLayout` existente.

---

## 2. Páginas e Rotas

| Rota | Componente | Descrição |
|------|------------|-----------|
| `/user/affiliate` | `AffiliateDashboardPage` | Stats (saldo, pendente, vendas, tier) + código/link compartilhável + tabela de vendas recentes |
| `/user/affiliate/settings` | `AffiliateSettingsPage` | Edição de PIX key + saques (histórico + solicitar) + progresso do tier |
| `/user/affiliate/signup` | `AffiliateSignupPage` | (Já existe) Formulário de cadastro |

Rotas adicionadas em `user.routes.tsx`, protegidas por `UserProtectedRoute` + `UserLayout`.

Cada página verifica se o usuário tem perfil de afiliado aprovado. Se não → redireciona para `/user/affiliate/signup`.

### Navegação no Header

O link "Programa de Afiliados" no dropdown já existe. O destino muda dinamicamente:
- Afiliado aprovado → `/user/affiliate` (dashboard)
- Sem perfil / não aprovado → `/user/affiliate/signup`

---

## 3. Página 1: Dashboard (`/user/affiliate`)

### Stats Cards (4 em grid responsivo)

| Card | Valor | Cor |
|------|-------|-----|
| Saldo disponível | `profile.balance` | Verde (#22c55e) |
| Saldo pendente | `profile.pending_balance` | Laranja (#e6a57e) |
| Vendas este mês | Count de commissions do mês atual | Texto |
| Tier | `tier.name` + `tier.commission_percent`% | Laranja (#e6a57e) |

Grid: 4 colunas desktop, 2 colunas mobile.

### Card de Código/Link

- Código do afiliado em destaque (monospace, bold)
- Botão "Copiar" (copia código para clipboard)
- Botão "Compartilhar" (usa `navigator.share` com fallback para copiar link)
- Link completo: `modifybr.com.br?ref=CODIGO`

### Tabela de Vendas Recentes

| Coluna | Fonte |
|--------|-------|
| Pedido | `orders.order_number` via `affiliate_commissions.order_id` |
| Data | `affiliate_commissions.created_at` |
| Valor base | `affiliate_commissions.order_amount` |
| Comissão | `affiliate_commissions.commission_amount` |
| Status | Badge: pending/available/paid/cancelled |

Mostra as últimas 10 comissões. Link "Ver todas →" expande para lista completa (paginada).

---

## 4. Página 2: Configurações (`/user/affiliate/settings`)

### Seção: Chave PIX

- Input com valor atual da chave PIX
- Botão "Salvar" (usa `updatePixKey` do `useAffiliateProfile`)

### Seção: Saques

- Info: saldo disponível + mínimo para saque (R$ 50)
- Botão "Solicitar saque" → abre `WithdrawalRequestModal`
- Tabela de histórico de saques:

| Coluna | Fonte |
|--------|-------|
| Data | `affiliate_withdrawals.requested_at` |
| Valor | `affiliate_withdrawals.amount` |
| PIX | `affiliate_withdrawals.pix_key` |
| Status | Badge: requested/approved/paid/rejected |

### Seção: Progresso do Tier

- Badge do tier atual (nome + % comissão)
- Info: vendas atuais / vendas para próximo tier
- Barra de progresso visual
- Texto: "X/Y vendas para [Próximo Tier] (Z% comissão)"

---

## 5. Hooks

### Existentes (reutilizados)
- `useAffiliateProfile` — perfil, tiers, signup, PIX update

### Novos

**`useAffiliateCommissions`**
- Query: `affiliate_commissions` por `affiliate_id`, ordenado por `created_at desc`
- Join com `orders` para `order_number`
- Paginação: limit/offset
- Retorna: `{ commissions, isLoading, hasMore, loadMore }`

**`useAffiliateWithdrawals`**
- Query: `affiliate_withdrawals` por `affiliate_id`, ordenado por `requested_at desc`
- Mutation `requestWithdrawal`: chama RPC `request_affiliate_withdrawal`
- Retorna: `{ withdrawals, isLoading, requestWithdrawal, isRequesting }`

**`useAffiliateDashboardStats`**
- Busca: balance, pending_balance, total_sales_count do perfil
- Busca: tier name + commission_percent
- Count: commissions criadas no mês atual
- Retorna: `{ balance, pendingBalance, monthlySales, tierName, commissionPercent, nextTierName, nextTierMinSales }`

---

## 6. Modal de Saque

### `WithdrawalRequestModal`

**Campos:**
- Valor (input numérico, pré-preenchido com saldo disponível)
- Chave PIX (readonly, mostra chave atual)

**Validações:**
- `balance >= 50` (mínimo para saque)
- `valor <= balance`
- `valor >= 50`
- PIX key preenchida

**Ao confirmar:** chama RPC `request_affiliate_withdrawal`

### RPC `request_affiliate_withdrawal`

Database function `SECURITY DEFINER` que executa atomicamente:
1. Valida que o `affiliate_profiles.user_id` = `auth.uid()`
2. Valida `balance >= amount` e `amount >= 50`
3. Insere `affiliate_withdrawals` (status=requested, amount, pix_key)
4. Debita `affiliate_profiles.balance` pelo valor

Necessária porque o trigger `protect_affiliate_profile_columns` bloqueia update de `balance` pelo owner — a RPC roda como `SECURITY DEFINER` e bypassa o trigger.

---

## 7. Componentes

### `AffiliateStatsCards`
Grid de 4 stat cards com ícone + valor + label. Responsivo (4 cols → 2 cols mobile).

### `ReferralShareCard`
Código + link + copiar + compartilhar. Usa `navigator.share` com fallback clipboard.

### `CommissionStatusBadge`
| Status | Cor | Label |
|--------|-----|-------|
| pending | Amarelo | Pendente |
| available | Verde | Disponível |
| paid | Azul | Pago |
| cancelled | Vermelho | Cancelado |

### `WithdrawalStatusBadge`
| Status | Cor | Label |
|--------|-----|-------|
| requested | Amarelo | Solicitado |
| approved | Azul | Aprovado |
| paid | Verde | Pago |
| rejected | Vermelho | Rejeitado |

### `TierProgressBar`
Barra de progresso: vendas atuais / min_sales_count do próximo tier. Badge do tier atual + nome do próximo.

Todos usam CSS Modules com o design system existente (`#e6a57e` primary, Inter font).

---

## 8. Migration: RPC `request_affiliate_withdrawal`

```sql
CREATE OR REPLACE FUNCTION request_affiliate_withdrawal(
  p_amount NUMERIC,
  p_pix_key TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_affiliate_id UUID;
  v_balance NUMERIC;
  v_withdrawal_id UUID;
BEGIN
  -- Get affiliate profile for current user
  SELECT id, balance INTO v_affiliate_id, v_balance
  FROM affiliate_profiles
  WHERE user_id = auth.uid()
    AND status = 'approved';

  IF v_affiliate_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de afiliado não encontrado ou não aprovado';
  END IF;

  IF p_amount < 50 THEN
    RAISE EXCEPTION 'Valor mínimo para saque: R$ 50,00';
  END IF;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'Saldo insuficiente';
  END IF;

  IF p_pix_key IS NULL OR p_pix_key = '' THEN
    RAISE EXCEPTION 'Chave PIX não informada';
  END IF;

  -- Create withdrawal
  INSERT INTO affiliate_withdrawals (affiliate_id, amount, pix_key, status)
  VALUES (v_affiliate_id, p_amount, p_pix_key, 'requested')
  RETURNING id INTO v_withdrawal_id;

  -- Debit balance
  UPDATE affiliate_profiles
  SET balance = balance - p_amount
  WHERE id = v_affiliate_id;

  RETURN v_withdrawal_id;
END;
$$;
```
