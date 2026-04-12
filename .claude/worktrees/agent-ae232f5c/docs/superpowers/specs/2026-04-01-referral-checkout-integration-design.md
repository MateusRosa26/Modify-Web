# Spec: Integração de Referral Codes no Checkout

> **Data:** 2026-04-01
> **Status:** Aprovado
> **Branch:** `referal2`
> **Abordagem:** A — Campo unificado com validação em cascata
> **Spec pai:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` (Fluxo E)

---

## 1. Visão Geral

Integrar códigos de referral (afiliado e indicação) no checkout existente da Modify. O comprador usa **um único campo** para digitar cupom OU código de referral. A validação tenta cupom primeiro, depois referral. Um código por pedido, mutuamente exclusivos.

---

## 2. Regras de Desconto

### Afiliados (type = 'affiliate')

O desconto para o comprador vem do **tier do afiliado**:

| Tier | Commission (afiliado ganha) | Desconto (comprador ganha) |
|------|----------------------------|---------------------------|
| Bronze | 3% | 5% |
| Prata | 5% | 7% |
| Ouro | 7% | 10% |

Se `custom_discount_rate` estiver preenchido no `affiliate_profiles`, usa esse valor em vez do tier. Se NULL, usa `tier.buyer_discount_percent`.

Mesma lógica para influencers/parceiros — são afiliados com campos custom opcionais.

### Referrers (type = 'referrer')

- Desconto fixo: **10%**
- **Válido apenas na primeira compra do indicado** (comprador com 0 pedidos anteriores)
- Se o comprador já comprou antes, o código é rejeitado com mensagem explicativa

### Comissão custom vs desconto custom

| Campo | Afeta | Quando usar |
|-------|-------|-------------|
| `custom_commission_rate` | O que o afiliado **ganha** (cashback) | Influencers/parceiros com comissão negociada |
| `custom_discount_rate` | O desconto que o **comprador** recebe | Influencers/parceiros com desconto negociado |

Ambos: se preenchido → usa custom; se NULL → usa padrão do tier.

---

## 3. Mudanças no Banco

### `affiliate_tiers` — nova coluna

```sql
ALTER TABLE affiliate_tiers
  ADD COLUMN buyer_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0;

UPDATE affiliate_tiers SET buyer_discount_percent = 5 WHERE name = 'Bronze';
UPDATE affiliate_tiers SET buyer_discount_percent = 7 WHERE name = 'Prata';
UPDATE affiliate_tiers SET buyer_discount_percent = 10 WHERE name = 'Ouro';
```

### `affiliate_profiles` — nova coluna

```sql
ALTER TABLE affiliate_profiles
  ADD COLUMN custom_discount_rate NUMERIC(5,2) NULL CHECK (custom_discount_rate <= 15);
```

O trigger `protect_affiliate_profile_columns` deve ser atualizado para proteger `custom_discount_rate` (só admin/service_role pode alterar).

### `referral_codes.discount_type` / `discount_value`

Campos ficam ociosos. A lógica de validação ignora eles — desconto vem do tier ou custom. Não removemos para não quebrar a migration existente.

---

## 4. Novo Hook: `useValidateReferralCode`

**Arquivo:** `src/hooks/referral/use-validate-referral-code.ts`

### Interface

```typescript
interface ReferralValidationResult {
  affiliateId: string;
  code: string;
  discountPercent: number;
  discountAmount: number;  // calculado: subtotal × (discountPercent / 100)
  affiliateName: string;   // para feedback visual
}
```

### Passos de validação

1. Busca `referral_codes` pelo `code` + `is_active = true`
2. Busca `affiliate_profiles` pelo `affiliate_id` → checa `status = 'approved'`
3. Bloqueia auto-compra: `affiliate.user_id !== auth.uid()`
4. Determina desconto:
   - Se `type = 'referrer'`: verifica se comprador tem 0 pedidos → 10%. Se já comprou → rejeita
   - Se `type = 'affiliate'`: `custom_discount_rate ?? tier.buyer_discount_percent`
5. Calcula `discountAmount = subtotal × (discountPercent / 100)`
6. Retorna resultado ou erro descritivo

---

## 5. Mudanças no CheckoutContext

### Novos campos de estado

```typescript
referralCode: string | null;
referralDiscountAmount: number;
referralAffiliateId: string | null;
```

### Novas funções

```typescript
applyReferral: (result: ReferralValidationResult) => void;
removeReferral: () => void;
```

### Regra de exclusividade

`couponCode` e `referralCode` são mutuamente exclusivos. Aplicar um limpa o outro. O `discountAmount` no resumo vem de um ou outro.

---

## 6. Mudanças no CheckoutSummaryPanel

### Campo de código

- Label muda de "Tem cupom de desconto?" para **"Tem cupom ou código de indicação?"**
- Auto-preenchimento: ao montar, verifica `getSavedReferralCode()` do localStorage. Se existe e não expirou, pré-preenche o campo (não aplica automaticamente)

### Fluxo ao clicar "Aplicar"

1. Tenta `useValidateCoupon` → se válido, aplica como cupom (fluxo existente)
2. Se cupom não encontrado → tenta `useValidateReferralCode` → se válido, aplica como referral
3. Se nenhum → "Código inválido"

### Feedback visual

- Cupom aplicado: mantém comportamento atual
- Referral aplicado: "Código de indicação aplicado — X% de desconto"
- Linha no resumo: `Desconto (CODIGO) -R$ XX,XX` — mesmo padrão do cupom

---

## 7. Mudanças no useCreateOrder

### Interface `CreateOrderData` — novos campos

```typescript
referralCode?: string | null;
referralAffiliateId?: string | null;
```

### No insert de `orders`

Salva `referral_code` no pedido (coluna já existe).

### Pós-pedido (se referralCode presente)

1. Chama edge function `referral-commission` com `{ orderId, referralCode, affiliateId, orderAmount }`
2. Limpa localStorage via `clearSavedReferralCode()`
3. Atualiza `referral_tracking`: marca `converted_order_id` para o visitor

### Resiliência

A chamada à edge function é fire-and-forget. Se falhar, o pedido já foi criado — comissão pode ser reconciliada depois.

### Edge function `referral-commission`

Fora do escopo deste sub-projeto. Será implementada separadamente. O `useCreateOrder` faz a chamada, mas o erro é silenciado se a function não existir.

---

## 8. Testes

### Cenários de validação

| Cenário | Resultado esperado |
|---------|-------------------|
| Código é cupom válido | Aplica como cupom (fluxo existente) |
| Código é referral de afiliado aprovado | Aplica desconto do tier |
| Código é referral de afiliado com custom_discount_rate | Aplica custom |
| Código é referral de referrer + 1ª compra | Aplica 10% |
| Código é referral de referrer + já comprou antes | Rejeita: "Válido apenas para primeira compra" |
| Comprador usa próprio código | Rejeita: "Não pode usar seu próprio código" |
| Afiliado não aprovado | Rejeita: "Código inválido" |
| Código inativo | Rejeita: "Código inválido" |
| Código inexistente | Rejeita: "Código inválido" |
| Aplica referral depois de cupom | Remove cupom, aplica referral |
| Aplica cupom depois de referral | Remove referral, aplica cupom |
| localStorage tem ref salvo | Pré-preenche campo (não aplica auto) |
| localStorage ref expirado | Ignora |

### Testes unitários

- `useValidateReferralCode` — mock Supabase, testar cada cenário acima
- `CheckoutSummaryPanel` — testar cascata de validação e mutua exclusividade
- `useCreateOrder` — testar que `referral_code` é salvo no pedido
