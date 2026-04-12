# Referral v3 — Redesign: Afiliados + Indicação entre Clientes

**Data:** 2026-04-07
**Branch:** `refral3`
**Status:** Aprovado

---

## Contexto e Problemas

O sistema de referral v2 mistura dois conceitos distintos — afiliados (influenciadores com cashback) e indicação entre clientes (metas com cupons) — num único modelo. Isso causa:

1. **Cupom de meta acumulando com cashback** — são streams separados mas não há guarda contra acumulação
2. **Desconto do comprador foi removido no v2 mas código e campos admin persistem** — `buyer_discount_percent`, `custom_discount_rate`, `referral_codes` criado na aprovação, `useValidateReferralCode.ts`
3. **Não existe página de metas/cupons para clientes comuns** — `ReferralProgressPage` é só para referrers aprovados
4. **Tipo "referrer" no affiliate_profiles exige aprovação admin** — fricção desnecessária para indicação casual
5. **Admin configura desconto do afiliado sem efeito** — campo existe mas checkout não usa

---

## Design: Dois Programas Exclusivos

### Visão Geral

| | Programa de Afiliados | Programa de Indicação |
|---|---|---|
| **Quem** | Influenciadores, aprovados pelo admin | Todo cliente, automaticamente |
| **Recompensa** | Cashback (comissão %) sobre 1º pedido do indicado | Cupom de desconto ao atingir metas |
| **Desconto p/ comprador** | Zero padrão; admin pode definir custom por afiliado | Nenhum |
| **Acesso** | Solicita → admin aprova | Automático no cadastro |
| **Exclusividade** | Se aprovado como afiliado, sai do programa de indicação | Se virar afiliado, perde metas |

---

## 1. Programa de Afiliados

### Sem mudanças estruturais grandes. Ajustes:

**Mantém:**
- `affiliate_profiles` com `type='affiliate'` apenas (remover 'referrer')
- Comissão por tier (Bronze 3%, Prata 5%, Ouro 7%)
- Aprovação admin, withdrawals, quarentena 14 dias
- Comissão incide sobre 1º pedido pago de cada usuário vinculado via `referred_by`

**Muda:**
- `custom_discount_rate` continua existindo — admin pode definir desconto para o comprador por afiliado específico (caso influenciador grande). Padrão = NULL (zero desconto)
- `referral_codes` só é criado na aprovação SE admin definir `custom_discount_rate > 0`. Caso contrário, não cria row em `referral_codes`
- Checkout: se comprador tem `referred_by` apontando para afiliado com `custom_discount_rate`, aplica desconto. Caso contrário, preço cheio.

**Remove:**
- `buyer_discount_percent` da tabela `affiliate_tiers` (não existe mais desconto padrão por tier)
- Tipo `'referrer'` do `affiliate_profiles` (indicação agora é via `users`)

---

## 2. Programa de Indicação entre Clientes

### 2.1 Ativação Automática

No edge function `create-client-user`, após criar `public.users`:
1. Gerar código único (ex: `JOAO4829`) — mesma lógica atual de geração
2. Salvar em nova coluna `users.referral_code` (VARCHAR(20), UNIQUE, nullable)
3. Todo cliente nasce com código. Nenhum cadastro em `affiliate_profiles` necessário.

### 2.2 Vínculo entre Indicador e Indicado

- Reusar `users.referred_by`
- **Mudar FK:** atualmente referencia `affiliate_profiles(id)`. Deve referenciar `users(id)` para funcionar com clientes comuns
- Quando amigo se cadastra via link `?ref=JOAO4829`:
  - Lookup: buscar `users.id` WHERE `referral_code = 'JOAO4829'`
  - Setar `referred_by = user_id` do indicador
- Impedir auto-referência e double-binding (já existente)

### 2.3 Contagem de Indicações

Trigger/edge function quando `orders.payment_status` → `PAID`:
1. Verificar se é o 1º pedido pago do comprador
2. Verificar se comprador tem `referred_by`
3. Determinar quem indicou:
   - Se quem indicou é **afiliado aprovado** → fluxo de comissão (cashback). Para aqui.
   - Se quem indicou é **cliente comum** → incrementa contagem de indicações
4. Incrementar `users.referral_count` (nova coluna, INTEGER DEFAULT 0)
5. Verificar se atingiu alguma meta. Se sim, gerar cupom.

### 2.4 Metas e Cupons

| Indicações (amigos que compraram) | Cupom |
|---|---|
| 1 | 5% desconto (uso único) |
| 5 | 10% desconto (uso único) |
| 10 | 15% desconto (uso único) |

Configuração das metas permanece na tabela `referral_milestones` (admin pode editar via `AdminAffiliateTiersPage`).

Cupons gerados automaticamente:
- Código: `MILE-{PREFIX}{4DIGITS}` (ex: `MILE-JOAO8291`)
- `subsidy_type = 'platform'` (plataforma absorve o custo)
- `max_uses = 1`
- `max_uses_per_user = 1`
- Validade: 90 dias
- **Não acumula** com outros cupons (vendedor ou plataforma). Se o carrinho já tem cupom, cupom de meta não pode ser aplicado e vice-versa.

### 2.5 Página do Usuário

**Rota:** `/minha-conta/indicacoes`
**Visível para:** todo cliente que NÃO seja afiliado aprovado

**Conteúdo:**
- Código de indicação + link compartilhável + botão copiar
- Progresso das metas (barra visual: "1 de 5 amigos compraram")
- Lista de cupons ganhos (código, %, validade, status usado/disponível)
- Explicação breve de como funciona

**Esconder:** se o cliente for afiliado aprovado (mostrar mensagem "Você participa do programa de afiliados" com link para o dashboard de afiliado)

---

## 3. Transição Afiliado ↔ Indicação

**Cliente vira afiliado aprovado:**
- Página `/minha-conta/indicacoes` esconde e mostra link para dashboard de afiliado
- Contagem de indicações para. Metas não progridem mais.
- Cupons de meta já ganhos continuam válidos até expirar.
- `referral_code` em `users` pode ser diferente do `affiliate_profiles.referral_code` — ao aprovar afiliado, o código do affiliate_profiles é o que vale para comissões.

**Afiliado perde aprovação (rejeitado/suspenso):**
- Volta a participar do programa de indicação automaticamente
- Contagem de indicações retoma de onde parou

---

## 4. Mudanças no Banco de Dados

### Novas colunas em `users`:
```sql
ALTER TABLE users ADD COLUMN referral_code VARCHAR(20) UNIQUE;
ALTER TABLE users ADD COLUMN referral_count INTEGER NOT NULL DEFAULT 0;
```

### Alterar FK de `referred_by`:
```sql
-- Dropar FK atual (affiliate_profiles)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_referred_by_fkey;
-- Nova FK para users
ALTER TABLE users ADD CONSTRAINT users_referred_by_fkey
  FOREIGN KEY (referred_by) REFERENCES users(id);
```

### Remover de `affiliate_tiers`:
```sql
ALTER TABLE affiliate_tiers DROP COLUMN IF EXISTS buyer_discount_percent;
```

### Manter `referral_milestones` e `referral_milestone_rewards`:
- `referral_milestone_rewards.affiliate_id` precisa virar referência a `users(id)` (não mais affiliate_profiles)
- Ou criar nova tabela `user_milestone_rewards` com FK para `users(id)` e `referral_milestones(id)`

### Manter `referral_codes`:
- Usado apenas quando admin define `custom_discount_rate` para um afiliado específico
- Checkout valida: se comprador tem `referred_by` → busca afiliado → se tem `custom_discount_rate` → aplica desconto

---

## 5. Limpeza de Código

### Remover:
- `type = 'referrer'` como opção em `affiliate_profiles` (migrar dados existentes para programa de indicação)
- `useValidateReferralCode.ts` (órfão, não usado no checkout v2)
- Lógica de milestones dentro de `referral-commission` edge function (mover para handler separado)
- `buyer_discount_percent` da seed de tiers e da UI de admin tiers

### Refatorar:
- `create-client-user`: gerar `referral_code` para o novo usuário
- `referral-commission` edge function: separar fluxo afiliado (cashback) vs cliente (indicação)
- `useReferralBinding.ts`: lookup por `users.referral_code` (não mais `referral_codes` table para clientes)
- `AdminAffiliatesPage`: remover referência a tipo 'referrer', campo `custom_discount_rate` fica no modal de aprovação
- `AdminAffiliateTiersPage`: remover coluna `buyer_discount_percent`, manter edição de metas

### Criar:
- Página `/minha-conta/indicacoes` (UserReferralPage)
- Hook `useUserReferral` — código, contagem, metas, cupons
- Lógica no trigger de pedido pago para contar indicações de clientes

---

## 6. Checkout — Interação com Cupons

### Regra de não-acumulação:
O checkout já tem lógica de cupom único. Cupons de meta (`MILE-*`) seguem as mesmas regras:
- Se já tem cupom aplicado → não pode aplicar cupom de meta
- Se cupom de meta está aplicado → não pode aplicar outro cupom
- Validação no frontend (CheckoutContext) e no backend (useCreateOrder)

### Desconto custom de afiliado:
- Se comprador tem `referred_by` → buscar `affiliate_profiles` do referrer
- Se afiliado aprovado com `custom_discount_rate > 0` → aplicar desconto automaticamente (sem cupom)
- Esse desconto **é independente** do sistema de cupons — é um desconto de vínculo, não um cupom
- `subsidy_type = 'platform'` (plataforma absorve)

---

## 7. Fluxo de Dados Resumido

```
CADASTRO:
  Cliente se cadastra → create-client-user gera users.referral_code
  → Página /minha-conta/indicacoes disponível

INDICAÇÃO:
  Cliente compartilha link (?ref=JOAO4829)
  → Amigo se cadastra → referred_by = users.id do indicador

COMPRA DO AMIGO (payment_status=PAID, 1º pedido):
  → Trigger verifica referred_by
  → Se referrer é AFILIADO APROVADO:
      → Gera comissão (cashback) no affiliate_profiles
      → Se afiliado tem custom_discount_rate, desconto já foi aplicado no checkout
  → Se referrer é CLIENTE COMUM:
      → Incrementa users.referral_count
      → Verifica metas → gera cupom MILE-* se atingiu
      → Envia email com cupom

EXCLUSIVIDADE:
  → Cliente aprovado como afiliado → esconde /indicacoes, mostra /afiliado
  → Cupons já ganhos permanecem válidos
```
