# Planejamento: Regra de frete grátis acima de X reais

Documento de **planejamento apenas** — sem alterações de código ou banco. Descreve como implementar a regra com base na leitura do DB (MCP Supabase) e na análise do código.

---

## Objetivo

Permitir que pedidos com **subtotal ≥ valor configurável** (ex.: R$ 400) tenham **frete grátis**, com possibilidade de:

- **Ativar/desativar** a regra sem deploy  
- **Alterar o valor mínimo** quando necessário  

---

## Situação atual (levantamento)

### Banco (Supabase, via MCP)

- **Tabela `orders`**: existe e tem `subtotal`, `shipping_cost`, `total_amount`, etc. O frete é gravado em `shipping_cost`.
- **Configurações globais**: não existe hoje tabela tipo `site_settings` ou `app_config`. As regras de frete grátis precisarão de um lugar novo no banco (ex.: tabela `site_settings` com chave/valor).

### Código

- **Cotação**: `useShippingCalculation` + `getShippingQuotes` (Melhor Envio) retornam opções com `id`, `name`, `price`, `estimatedDays`, `company`. O preço vem da API.
- **Seleção**: `CheckoutShippingSection` exibe as opções e chama `onShippingSelect(option.id, option.price)`. O valor escolhido vira `state.shippingCost` no `CheckoutContext`.
- **Validação**: `isStep1Valid` exige `state.shippingCost > 0`. Ou seja, hoje “frete grátis” (custo 0) seria considerado inválido.
- **Pedido**: `useCreateOrder` / `createOrder` recebem `subtotal` e `shippingCost` e gravam em `orders` (`subtotal`, `shipping_cost`, `total_amount`). O subtotal já é o do carrinho no checkout (`checkoutTotalPrice` do `useCart()`).

Conclusão: para frete grátis condicional, é preciso (1) um lugar no DB para “regra ativa?” e “valor mínimo”, (2) usar o subtotal do carrinho na tela de frete, (3) quando a regra se aplicar, enviar custo 0 e (4) aceitar `shippingCost === 0` na validação do passo 1.

---

## Proposta de regra (onde definir e como alterar)

### Onde a regra ficaria

- **Banco**: criar tabela **`site_settings`** (ou equivalente) com, por exemplo:
  - `key` (text, PK): ex. `free_shipping_enabled`, `free_shipping_min_amount`
  - `value` (jsonb): ex. `true`/`false` e `400` (valor em reais)
  - `updated_at` (timestamptz)
- **Ativar/desativar**: alterar a linha `free_shipping_enabled` (ex.: `value = true` ou `false`).
- **Alterar o valor**: alterar a linha `free_shipping_min_amount` (ex.: `value = 400` ou `500`).

Formas de alterar (sem redeploy):

1. **SQL no Supabase**: `UPDATE site_settings SET value = ... WHERE key = '...'` (com RLS/papéis restringindo escrita a admin).
2. **Painel admin (futuro)**: tela que lê/edita essas chaves (checkbox “Frete grátis ativo” + campo “Valor mínimo (R$)”).

---

## Fluxo no checkout (proposto)

1. **Cotação**: manter como está — Melhor Envio continua devolvendo opções com preço real.
2. **Regra**: se `free_shipping_enabled = true` e **subtotal do carrinho ≥ free_shipping_min_amount**:
   - na UI, exibir as opções com **“Grátis”** (ou equivalente) em vez do valor;
   - ao selecionar, chamar `onShippingSelect(option.id, 0)` para que `shippingCost` seja 0.
3. **Pedido**: sem mudança de contrato — `orders.shipping_cost` pode ser 0; `total_amount = subtotal - discount_amount` (sem somar frete).
4. **Validação**: ajustar `isStep1Valid` para considerar válido quando há opção de frete selecionada **e** `shippingCost >= 0` (permitindo 0 para frete grátis).

---

## Onde implementar (checklist de planejamento)

| O quê | Onde (planejado) |
|-------|-------------------|
| Tabela e dados iniciais | Migration: criar `site_settings`, RLS (leitura pública, escrita só admin), inserir `free_shipping_enabled` e `free_shipping_min_amount`. |
| Ler a regra no front | Novo hook (ex. `useFreeShippingRule`) com React Query lendo `site_settings` para essas duas chaves e expondo `{ enabled, minAmount }`. |
| Usar subtotal + regra na UI | Em `CheckoutShippingSection` (ou equivalente): receber subtotal (ex. `checkoutTotalPrice`); se regra ativa e subtotal ≥ mínimo, ao exibir opções usar “Grátis” e ao selecionar passar `0` como custo. |
| Aceitar frete 0 no passo 1 | Em `CheckoutContext`, em `isStep1Valid`: trocar `state.shippingCost > 0` por algo como “tem opção selecionada e `shippingCost >= 0`” (ex.: `state.shippingCost >= 0` desde que `selectedShippingId` esteja preenchido). |

---

## Observações

- O **subtotal** a usar é o mesmo do carrinho no checkout (uma loja por vez), já disponível como `checkoutTotalPrice` em `useCart()`.
- A integração com Melhor Envio e a geração de etiqueta não precisam mudar; apenas o valor cobrado do cliente pode ser 0 quando a regra se aplicar.
