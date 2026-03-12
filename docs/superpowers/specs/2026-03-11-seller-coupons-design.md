# Cupons Subsidiados pelo Vendedor — Design Spec

**Data:** 2026-03-11
**Status:** Aprovado para implementação
**Escopo:** Planejamento — sem código implementado

---

## Contexto

A Modify já possui um sistema de cupons subsidiados pela plataforma. Esta spec define a extensão para que **vendedores possam criar seus próprios cupons**, cujo desconto sai integralmente do share do vendedor, não da plataforma.

Cupons 50%/50% (plataforma + vendedor) continuam sendo criados **exclusivamente por admins**.

---

## Modelo Financeiro

| Cenário | Comprador paga | Plataforma recebe | Vendedor recebe |
|---|---|---|---|
| Sem cupom | `S + F` | `S × taxa + F` | `S × (1 - taxa)` |
| Cupom da plataforma (D) | `S - D + F` | `(S-D) × taxa` *(perde proporcionalmente)* | `(S-D) × (1-taxa)` |
| Cupom do vendedor (D) | `S - D + F` | `S × taxa + F` *(igual, não perde nada)* | `S × (1-taxa) - D` |

*S = subtotal de produtos, F = frete, D = desconto, taxa = fee% do plano*

**Restrição técnica:** O desconto do cupom do vendedor não pode exceder `S × (1 - taxa)`, para evitar que `application_fee ≥ transaction_amount` (limite do Mercado Pago).

Esta restrição deve ser validada em **dois pontos**:
1. **Frontend (criação):** O modal avisa o vendedor caso o valor do desconto configurado seja inviável para os preços médios da loja. Como o desconto percentual é relativo ao valor da compra, a validação de teto aqui é informativa.
2. **Edge Function (pagamento):** A lógica `Math.min(rawFee, totalAmount - 0.01)` já existe e garante que `marketplaceFee` nunca ultrapasse `transaction_amount - 0.01`. Isso é suficiente como proteção server-side.

---

## Banco de Dados

### Migration

```sql
ALTER TABLE coupons
  ADD COLUMN seller_id uuid REFERENCES seller_profiles(id) ON DELETE CASCADE;

CREATE INDEX idx_coupons_seller_id ON coupons(seller_id);
```

- `seller_id = NULL` → cupom da plataforma (comportamento atual, sem quebra)
- `seller_id = <uuid>` → cupom do vendedor, ownership explícita

### Contrato semântico de `orders.subtotal`

`orders.subtotal` **sempre representa o subtotal de produtos antes do desconto do cupom**. Isso já é verdade hoje (`useCreateOrder` passa `data.subtotal` diretamente, e `totalAmount = subtotal + shipping - discount`). A Edge Function depende desse contrato para calcular o fee sobre o valor original em cupons do vendedor — qualquer mudança futura no preenchimento de `orders.subtotal` deve manter essa semântica.

### Unicidade do código

A coluna `coupons.code` já possui constraint `UNIQUE` a nível de banco. Isso significa que dois vendedores **não podem** criar cupons com o mesmo código. O frontend deve capturar o erro de unicidade do Supabase e exibir: *"Este código já está em uso — tente outro"*.

O botão "Gerar código" deve gerar um código único prefixado com as primeiras 4 letras do slug/brand_name da loja + 4 dígitos aleatórios (ex: `LUMI8432`), reduzindo colisões entre vendedores. Em caso de colisão, gerar novamente automaticamente antes de exibir ao vendedor.

### Campos existentes reutilizados

| Campo | Uso |
|---|---|
| `subsidy_type` | `'seller'` para cupons do vendedor, `'platform'` para plataforma |
| `applicable_product_ids` | Restrição a produtos específicos da loja (JSONB, opcional) |
| `is_public` | `true` → aparece na vitrine; `false` → código privado |
| `created_by` | `user_id` do vendedor criador |
| `seller_subsidy` em `orders` | Valor do desconto absorvido pelo vendedor (hoje fica em 0) |
| `platform_subsidy` em `orders` | Valor do desconto absorvido pela plataforma (hoje fica em 0) |

### RLS Policies

As RLS atuais na tabela `coupons` permitem que qualquer usuário autenticado leia cupons ativos (para validação no checkout). As novas políticas precisam coexistir sem quebrar esse acesso.

```sql
-- Qualquer usuário autenticado pode ler cupons ativos (checkout + vitrine autenticada)
-- (verificar se já existe; criar apenas se ausente)
CREATE POLICY "authenticated_read_active_coupons" ON coupons
  FOR SELECT TO authenticated
  USING (is_active = true);

-- Visitantes anônimos podem ver cupons públicos ativos (vitrine pública da loja)
CREATE POLICY "anon_read_public_coupons" ON coupons
  FOR SELECT TO anon
  USING (is_active = true AND is_public = true);

-- Vendedor cria cupons apenas para si, forçando subsidy_type correto
CREATE POLICY "seller_create_own_coupons" ON coupons
  FOR INSERT WITH CHECK (
    seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
    AND subsidy_type = 'seller'
    AND (platform_share_percent IS NULL OR platform_share_percent = 0)
  );

-- Vendedor edita apenas seus cupons
CREATE POLICY "seller_update_own_coupons" ON coupons
  FOR UPDATE USING (
    seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
  );

-- Vendedor apaga apenas seus cupons
CREATE POLICY "seller_delete_own_coupons" ON coupons
  FOR DELETE USING (
    seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
  );
```

> **Nota de implementação:** Verificar as RLS atuais antes de aplicar para evitar conflito com políticas existentes.

---

## Campos do Cupom do Vendedor

| Campo | Obrigatório | Notas |
|---|---|---|
| `code` | Sim | Gerado automaticamente ou digitado pelo vendedor (uppercase, UNIQUE global) |
| `discount_type` | Sim | `'percentage'` ou `'fixed'` |
| `discount_value` | Sim | Valor do desconto |
| `max_discount_amount` | Não | Teto em R$ (ex: "até R$50 de desconto") |
| `min_purchase_amount` | Não | Valor mínimo de compra |
| `max_uses` | Não | Limite global de usos |
| `max_uses_per_user` | Não | Padrão: 1 |
| `valid_from` | Não | Data de início |
| `valid_until` | Não | Data de expiração |
| `applicable_product_ids` | Não | Lista de product IDs da loja (restrição opcional) |
| `is_public` | Sim | `true` = aparece na vitrine; `false` = código privado |
| `seller_id` | Sim | FK para `seller_profiles.id` |
| `subsidy_type` | Fixo | Sempre `'seller'` para cupons criados pelo vendedor |

**Campos não disponíveis para o vendedor:** `applicable_user_ids`, `applicable_user_emails`, `applicable_plans`, `platform_share_percent`.

---

## Lógica de Validação no Checkout

### `CouponValidationResult` — extensão da interface

O hook `useValidateCoupon` deve retornar `subsidyType` além de `couponId` e `discountAmount`:

```typescript
export interface CouponValidationResult {
  couponId: string;
  discountAmount: number;
  subsidyType: 'seller' | 'platform'; // novo campo
}
```

### `CheckoutState` e `applyCoupon` — extensão

`CheckoutState` deve guardar o `subsidyType` do cupom aplicado:

```typescript
export interface CheckoutState {
  // ... campos existentes ...
  couponCode: string | null;
  couponSubsidyType: 'seller' | 'platform' | null; // novo campo
  discountAmount: number;
}
```

A assinatura de `applyCoupon` no `CheckoutContext` deve ser atualizada:

```typescript
// antes
applyCoupon: (code: string, discount: number) => void;

// depois
applyCoupon: (code: string, discount: number, subsidyType: 'seller' | 'platform') => void;
```

`removeCoupon` deve limpar `couponSubsidyType` junto com `couponCode` e `discountAmount`.

### `useValidateCoupon` — novas validações e assinatura

O hook deve receber `cartItems` (lista com `productId` e `price`) além do `productSubtotal` atual:

```typescript
validateCoupon(code: string, productSubtotal: number, cartItems: CartItem[])
```

**Ordem de execução das validações (relevante para escopo):**

1. Buscar cupom ativo
2. Validar datas
3. Validar limite global de usos
4. Determinar itens elegíveis (novo — ver abaixo), pois o valor mínimo deve ser checado sobre o subtotal elegível, não o total do carrinho
5. Validar `min_purchase_amount` contra o **subtotal elegível** (não o subtotal total)
6. Validar elegibilidade do usuário
7. Validar limite de usos por usuário
8. Calcular desconto sobre o subtotal elegível

**Determinação dos itens elegíveis (passo 4):**

```
Se coupon.seller_id não é null:
  - Buscar seller_id de todos os productIds do cartItems em uma única query IN()
  - Se produto não encontrado → tratar como não-elegível (produto deletado)
  - Filtrar cartItems: apenas itens cujo seller_id === coupon.seller_id
  - Se nenhum item elegível → erro:
    "Este cupom é válido apenas para produtos de [nome da loja]"

Se coupon.applicable_product_ids não está vazio:
  - Interseção com o filtro anterior: itens elegíveis devem estar em applicable_product_ids
  - Se nenhum item elegível → erro: "Este cupom não é válido para os produtos selecionados"

Se coupon.seller_id é null E applicable_product_ids está vazio:
  - Todos os itens são elegíveis (comportamento atual)

subtotalElegível = soma de (item.price × item.quantity) para itens elegíveis
```

> O marketplace hoje processa um vendedor por vez no checkout, então na prática o carrinho de checkout já terá apenas itens de um vendedor. A busca de `seller_id` via query `IN()` é eficiente e garante corretude.

### Correção de bug existente: `current_uses` não é incrementado

`useValidateCoupon` checa `coupon.current_uses >= coupon.max_uses`, mas `useCreateOrder` nunca incrementa `current_uses`. Isso é um bug preexistente que torna `max_uses` ineficaz para todos os cupons. A implementação desta feature deve incluir a correção:

**Opção recomendada:** criar um DB trigger `AFTER INSERT ON coupon_usage` que incremente `coupons.current_uses`. Isso centraliza a lógica e evita race conditions.

```sql
CREATE OR REPLACE FUNCTION increment_coupon_uses()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE coupons SET current_uses = current_uses + 1 WHERE id = NEW.coupon_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_coupon_usage_increment
AFTER INSERT ON coupon_usage
FOR EACH ROW EXECUTE FUNCTION increment_coupon_uses();
```

### `CreateOrderData` — extensão da interface

Para que `useCreateOrder` possa preencher os campos de subsídio, o `couponSubsidyType` deve ser passado junto com o cupom:

```typescript
export interface CreateOrderData {
  // ... campos existentes ...
  couponCode?: string | null;
  couponSubsidyType?: 'seller' | 'platform' | null; // novo campo
  discountAmount: number;
}
```

`useValidateCoupon` retorna `subsidyType` → `CheckoutContext.applyCoupon` armazena em `couponSubsidyType` → `useCreateOrder` recebe via `CreateOrderData`.

### `useCreateOrder` — preencher subsídios

Ao criar o pedido, preencher `seller_subsidy` e `platform_subsidy` com base no `subsidyType` recebido:

```typescript
const isSellerCoupon = data.couponSubsidyType === 'seller';

// no insert do orders:
seller_subsidy: isSellerCoupon ? data.discountAmount : 0,
platform_subsidy: isSellerCoupon ? 0 : (data.discountAmount || 0),
```

---

## Edge Function `mp-process-payment`

### Problema com a lógica atual

O código atual usa `subsidyTotal = platformSubsidy + sellerSubsidy` para **reduzir** o fee da plataforma em ambos os casos. Isso é correto para cupons da plataforma (a plataforma abre mão de parte do fee), mas **errado** para cupons do vendedor (a plataforma não deve perder fee).

### Nova lógica do split (substitui o trecho existente nas linhas ~142-148)

```typescript
const shippingCost = Number(order.shipping_cost) || 0;
const totalAmount = Number(order.total_amount);
const platformSubsidy = Number(order.platform_subsidy) || 0;
const sellerSubsidy = Number(order.seller_subsidy) || 0;

let platformFeeBase: number;

if (sellerSubsidy > 0 && platformSubsidy === 0) {
  // Cupom do vendedor: plataforma cobra fee sobre subtotal ORIGINAL (antes do desconto)
  // order.subtotal = subtotal original antes do desconto (salvo em useCreateOrder)
  platformFeeBase = Number(order.subtotal) * feeRate;
} else {
  // Cupom da plataforma, cupom 50/50 (admin), ou sem cupom
  // Plataforma cobra fee sobre subtotal com desconto, depois reduz pelo subsídio da plataforma
  const productSubtotal = totalAmount - shippingCost;
  platformFeeBase = Math.max(0, productSubtotal * feeRate - platformSubsidy);
  // Para cupons 50/50: platformSubsidy cobre a parte da plataforma,
  // sellerSubsidy representa a contribuição do vendedor (já embutida na redução do totalAmount)
}

const rawFee = shippingCost + platformFeeBase;
// Garantia MP: application_fee < transaction_amount
const marketplaceFee = parseFloat(Math.min(rawFee, totalAmount - 0.01).toFixed(2));
```

O campo `orders.subtotal` deve ser incluído no `SELECT` do pedido:
```typescript
.select("id, seller_id, subtotal, total_amount, shipping_cost, discount_amount, payment_status, coupon_code, platform_subsidy, seller_subsidy")
```

---

## Interface do Vendedor

### Página: Gestão de Cupons (`/seller/cupons`)

**Layout:** Grid de cards com métricas + botão "Novo Cupom" que abre modal.

**Cards exibem:**
- Código (monospace, destaque)
- Tipo e valor do desconto
- Badges de status (ativo/inativo) e visibilidade (público/privado)
- Métricas: total de usos, total de desconto concedido em R$, valor mínimo, validade
- Indicador se há restrição de produtos
- Ações: Editar, Ativar/Desativar, Apagar

**Filtros rápidos:** Todos / Ativos / Inativos / Públicos / Privados

**Modal de criação/edição:**
- Código com botão "Gerar código" automático; erro inline se código já em uso
- Tipo de desconto (% ou R$) + valor
- Compra mínima + desconto máximo (teto em R$)
- Limite total de usos + usos por comprador (padrão: 1)
- Validade (data início e fim)
- Campo de busca para restringir a produtos específicos da loja
- Seleção de visibilidade: Privado (padrão) ou Público com descrição de cada opção

### Vitrine da Loja (`/loja/:slug`) — Cupons Públicos

Botão discreto **"🏷 X cupons"** no header da loja (visível apenas se houver cupons públicos ativos). Funciona para visitantes anônimos (RLS anon permite leitura de cupons públicos ativos).

Ao clicar: abre popup com lista de cupons públicos ativos, cada um exibindo código + descrição do desconto + botão "Copiar" (copia para clipboard).

O popup fecha ao clicar fora ou pressionar Escape.

---

## Arquivos Afetados

### Banco de dados
- `supabase/migrations/` — migration: `ADD COLUMN seller_id` + índice
- RLS policies para `coupons` (verificar existentes antes de criar novas)
- DB trigger `trg_coupon_usage_increment` para incrementar `current_uses` (corrige bug existente)

### Backend
- `supabase/functions/mp-process-payment/index.ts` — substituir cálculo do split; adicionar `subtotal` ao SELECT do pedido

### Frontend — interfaces e hooks de checkout
- `src/hooks/checkout/useValidateCoupon.ts` — nova assinatura, retornar `subsidyType`, validar escopo do vendedor e restrição de produtos
- `src/hooks/checkout/useCreateOrder.ts` — interface `CreateOrderData` + preencher `seller_subsidy`/`platform_subsidy`
- `src/contexts/CheckoutContext.tsx` — repassar `subsidyType` do cupom validado para `CreateOrderData`

### Frontend — seller
- `src/pages/seller/coupons/CouponsManagement.tsx` — nova página (criar)
- `src/pages/seller/coupons/CouponsManagement.css` — estilos
- `src/hooks/seller/use-seller-coupons.ts` — CRUD de cupons do vendedor (criar)
- `src/app/routes/seller.routes.tsx` — adicionar rota `/seller/cupons`
- `src/components/layout/SellerLayout/SellerLayout.tsx` — adicionar link no menu lateral

### Frontend — vitrine
- `src/pages/store/StorePage.tsx` — badge + popup de cupons públicos
- `src/pages/store/StorePage.css` — estilos do badge/popup

---

## Fora do Escopo (MVP)

- Cupons 50%/50% criados por vendedor (apenas admin pode criar)
- Filtro de compradores por email em cupons do vendedor
- Notificação ao comprador quando novo cupom público é criado
- Analytics de cupons no painel de analytics do vendedor (fase 2)
