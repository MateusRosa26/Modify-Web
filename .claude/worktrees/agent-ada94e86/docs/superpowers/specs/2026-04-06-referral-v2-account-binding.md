# Referral V2 — Vínculo por Conta + Comissão na Primeira Compra

> **Data:** 2026-04-06
> **Branch:** `referal2`

## Resumo da mudança

O sistema de referral muda de "cupom no checkout" para "vínculo permanente na conta". O afiliado ganha comissão **apenas na primeira compra** do indicado. Não existe mais desconto para o comprador. Milestones continuam como sistema de "cashback" para usuários comuns (não afiliados).

## Modelo atual vs V2

| Aspecto | V1 (atual) | V2 (novo) |
|---------|------------|-----------|
| Vínculo | Código aplicado no checkout (por compra) | Conta vinculada ao afiliado (permanente) |
| Desconto comprador | 5-10% por tier | Nenhum |
| Comissão | Toda compra que usa o código | Apenas primeira compra PAID do indicado |
| Momento do vínculo | Checkout | Cadastro ou pós-cadastro |
| Quem indica | Afiliado via código no checkout | Afiliado via vínculo de conta |
| Milestones | Cupons para referrers | Cashback para usuários comuns (não afiliados) |

## Fluxo de vínculo

```
3 formas de vincular:

1. Link de indicação: ?ref=CODE → salva no localStorage → no cadastro, grava referred_by
2. Código no cadastro: campo "Código de indicação" no formulário de signup
3. Pós-cadastro: usuário existente vai em /conta/indicacao e digita o código
```

### Regras do vínculo
- Cada usuário pode ter no máximo 1 `referred_by` (1 afiliado)
- Uma vez vinculado, não pode mudar (exceto admin)
- Admin pode alterar o vínculo, mas a comissão só vale na primeira compra
- Afiliado não pode se auto-vincular
- O vínculo é permanente mesmo que o afiliado seja suspenso depois

## Fluxo de comissão

```
Compra PAID
  → Checar: buyer tem referred_by?
    → Não → skip
    → Sim → Checar: é a primeira compra PAID do buyer?
      → Não → skip (comissão já foi paga ou não aplicável)
      → Sim → Calcular comissão sobre valor cheio (subtotal, sem desconto de referral)
        → Criar commission + atualizar balances + quarentena 14 dias
```

### Cálculo da comissão
- `orderAmount = order.subtotal` (sem desconto de referral, pois não existe mais)
- `commissionAmount = orderAmount * (commissionPercent / 100)`
- Desconto de cupons normais (não referral) continua existindo e deve ser subtraído: `orderAmount = subtotal - discount_amount`

## Mudanças por componente

### 1. Banco de dados — Nova migration

```sql
-- Adicionar vínculo de referral na tabela users
ALTER TABLE users ADD COLUMN referred_by UUID REFERENCES affiliate_profiles(id);
CREATE INDEX idx_users_referred_by ON users(referred_by);

-- RLS: qualquer authenticated pode ler seu próprio referred_by
-- (já coberto pela policy existente de users)

-- Admin pode alterar referred_by de qualquer user
-- (já coberto pela policy de admin)
```

### 2. Edge function `referral-commission` — Lógica nova

**Antes:** Lia `order.referral_code` → buscava affiliate via `referral_codes` table
**Agora:** Lê `users.referred_by` do comprador → busca affiliate direto

Mudanças:
- Fetch order: não precisa mais de `referral_code`
- Fetch buyer: `SELECT referred_by FROM users WHERE id = order.user_id`
- Se `referred_by IS NULL` → skip
- Checar primeira compra: `SELECT count(*) FROM orders WHERE user_id = buyer AND payment_status = 'PAID'`
  - Se count > 1 → skip (já teve outra compra antes)
  - Se count = 1 → esta é a primeira, gerar comissão
- Fetch affiliate profile via `referred_by` (é o `affiliate_profiles.id` direto)
- Calcular comissão: `subtotal - discount_amount` (desconto de cupons normais, NÃO de referral)
- Resto igual: quarentena, tier promotion, email

### 3. Checkout — Remover referral

**Remover:**
- Input de código referral no `CheckoutSummaryPanel`
- `referralCode`, `referralAffiliateId`, `referralDiscountAmount` do `CheckoutContext`
- Lógica de `referral_applied` / `referral_removed` analytics
- Campo `referral_code` não precisa mais ser populado nas orders (pode manter coluna para histórico)
- Hook `use-validate-referral-code.ts` — pode ser removido ou mantido para validação em outras telas

**Manter:**
- Cupons normais (não referral) continuam funcionando
- `discount_amount` na order continua existindo (de cupons normais)

### 4. Signup — Aceitar código de indicação

**`create-client-user` edge function:**
- Já aceita `isAffiliate` (implementado hoje)
- Adicionar `referralCode?: string` no body
- Se fornecido: validar que o código existe e afiliado está approved
- Salvar `referred_by = affiliate_profiles.id` na tabela `users` durante o insert

**`UserSignupForm`:**
- Adicionar campo opcional "Código de indicação" (input text)
- Passar `referralCode` para `safeCreateUserClient`

**`useReferralTracking` (link ?ref=CODE):**
- Já salva o código no localStorage
- No signup, ler o código do localStorage e passar como `referralCode`
- Se o formulário tem um código preenchido manualmente, priorizar o manual

### 5. Pós-cadastro — Vincular afiliado

**Nova seção em `/conta/dados-pessoais` ou nova rota `/conta/indicacao`:**
- Se `referred_by` é null: input "Código do afiliado" + botão "Vincular"
  - Valida: código existe, afiliado approved, não é auto-vínculo
  - Salva `referred_by` na tabela `users`
- Se `referred_by` não é null: mostra "Você foi indicado por [nome do afiliado]"
  - Sem opção de mudar (só admin)

### 6. Milestones — Cashback para não-afiliados

**Funcionamento atual:** referrers (tipo 'referrer') ganham cupons ao atingir X indicações.
**Novo:** milestones funcionam para qualquer usuário comum que indica outros, como "cashback".

- Manter a lógica de milestones na edge function `referral-commission`
- Mas em vez de checar `affiliate.type === 'referrer'`, checar se o afiliado vinculado é tipo `referrer`
- Na prática: quando um usuário comum indica amigos (via link/código) e esses amigos fazem a primeira compra, o indicador ganha cupons de desconto nos milestones (3 indicações = 5%, 5 = 10%, 10 = 15%)

### 7. `referral_codes` table — Simplificar

- Remover `discount_type` e `discount_value` (não tem mais desconto)
- Ou simplesmente ignorar esses campos (não quebra nada)
- O `is_active` continua sendo usado para ativar/desativar o código
- O código continua sendo usado para: vincular conta, link de indicação

### 8. Dashboard do afiliado — Ajustar labels

- Remover referências a "desconto do comprador"
- Ajustar textos: "Comissão na primeira compra do indicado"
- Na tabela de comissões: em vez de "Pedido #X", mostrar "Primeira compra de [nome]"

### 9. Admin — Ajustar

- `AdminAffiliatesPage`: adicionar campo para ver/editar `referred_by` dos usuários
- `AdminAffiliateTiersPage`: remover coluna `buyer_discount_percent` (ou esconder)
- Poder ver quantos usuários estão vinculados a cada afiliado

## Edge cases

1. **Usuário vinculado faz compra, depois admin muda o vínculo para outro afiliado**
   → Comissão já foi paga ao primeiro afiliado na primeira compra. Segunda compra não gera comissão pra ninguém.

2. **Usuário se vincula a afiliado DEPOIS de já ter feito uma compra**
   → Não gera comissão retroativa. O vínculo só vale para compras futuras, e como só vale a primeira, não gera nada.

3. **Afiliado é suspenso após o vínculo**
   → Vínculo permanece. Se o afiliado for reativado, e o usuário ainda não comprou, a comissão é gerada normalmente.

4. **Dois caminhos de vínculo simultâneos** (link ?ref= + código no form)
   → Priorizar o código digitado manualmente. Se vazio, usar o do localStorage.

5. **Usuário tenta vincular a si mesmo**
   → Bloqueado: `affiliate_profiles.user_id !== current_user.id`

## O que NÃO muda
- Tier system (Bronze/Prata/Ouro) — só comissão, sem desconto comprador
- Quarentena 14 dias + cron release
- Cancelamento por refund
- Saque via PIX + email admin
- Edge function `referral-cron` (lógica igual)
- Self-purchase protection (agora via vínculo, não checkout)

## Ordem de implementação sugerida

1. Migration: `referred_by` na tabela users
2. Edge function: nova lógica de comissão (referred_by + primeira compra)
3. Signup: campo de código + integração com localStorage ref
4. Pós-cadastro: tela de vínculo
5. Checkout: remover referral code input e lógica de desconto
6. Dashboard/Admin: ajustar labels e adicionar vínculo
