# Seleção de Frete Persistente — Design Spec

**Data:** 2026-04-06
**Status:** Aprovado

## Problema

Hoje a cotação de frete na página de produto e no carrinho é apenas informativa. O usuário vê as opções mas não pode selecionar. Ao chegar no checkout, precisa re-cotar e selecionar do zero, perdendo contexto e criando fricção na experiência de compra.

## Solução

Permitir que o usuário selecione a opção de frete preferida diretamente na cotação (página de produto e carrinho), persistindo essa escolha via localStorage até o checkout, onde a opção é pré-selecionada automaticamente.

## Decisões de Design

| Decisão | Escolha |
|---------|---------|
| Onde permitir seleção | Página de produto + CartDrawer |
| Prioridade de seleção | Carrinho sobrescreve produto (por vendedor) |
| Persistência | localStorage com expiração de 30min |
| Sobrevive a F5/fechar | Sim |
| Visual da seleção | Radio buttons ao lado de cada opção |
| Checkout com pré-seleção | Step inicia fechado/completo, expansível para trocar |
| Multi-vendedor | Array no localStorage, uma entrada por vendedor |
| Preço no checkout | Sempre re-cotado via API (seleção salva apenas indica qual opção pré-marcar) |

## Arquitetura

### Arquivo Novo

#### `src/hooks/shipping/useShippingSelection.ts`

Hook central que encapsula leitura/escrita no localStorage + estado reativo.

**Estrutura do localStorage** (chave: `modify:shipping-selection`):

```ts
type ShippingSelectionEntry = {
  sellerId: string;
  source: 'product' | 'cart';
  shippingId: string;
  cost: number;
  name: string;
  company: string;
  estimatedDays: number;
  cep: string;
  savedAt: number; // Date.now()
};

// localStorage armazena: ShippingSelectionEntry[]
```

**API do hook:**

```ts
interface UseShippingSelectionReturn {
  /** Todas as seleções válidas (não expiradas) */
  selections: ShippingSelectionEntry[];

  /** Busca seleção para um vendedor específico. Retorna null se não existe ou expirada */
  getSelection(sellerId: string): ShippingSelectionEntry | null;

  /** Salva seleção. Se source='product' e já existe source='cart' para o mesmo vendedor, ignora */
  selectShipping(option: Omit<ShippingSelectionEntry, 'savedAt'>, source: 'product' | 'cart'): void;

  /** Remove seleção de um vendedor específico */
  clearSelection(sellerId: string): void;

  /** Limpa todas as seleções */
  clearAll(): void;
}
```

**Regras internas:**
- Na inicialização, lê do localStorage e descarta entradas com `savedAt` > 30min
- `selectShipping`: se `sellerId` for vazio/nulo, a chamada é ignorada (guard contra produtos sem vendedor)
- `selectShipping`: se `source='product'` e já existe entrada com `source='cart'` para o mesmo `sellerId`, a chamada é ignorada (prioridade do carrinho)
- `selectShipping` com `source='cart'` sempre sobrescreve qualquer entrada anterior do mesmo vendedor
- Cada escrita atualiza localStorage e estado React simultaneamente
- Comparação de CEPs sempre normalizada para 8 dígitos (`.replace(/\D/g, '')`) antes de comparar

### Arquivos Modificados

#### 1. `src/pages/product/ProductDetailsPage.tsx`

**Mudanças:**
- Importar `useShippingSelection`
- **Extrair `id` da resposta da edge function** no `handleCalculateShipping` — hoje o resultado local armazena `{ name, price, delivery_time, company }`, deve passar a incluir `id: string` (campo já retornado pela edge function `me-shipping-quote` como `cheapest.id` / `fastest.id`). O tipo do estado `shippingResult` muda para incluir `id` em cada opção
- Nas opções de resultado de frete (Econômico / Rápido): adicionar radio button em cada linha
- Ao selecionar: chamar `selectShipping({ sellerId: product.seller_id, shippingId: option.id, cost, name, company, estimatedDays, cep: shippingCep }, 'product')`
- Ao carregar resultados: se existe seleção salva para o seller com mesmo CEP (normalizado 8 dígitos), pré-marcar a opção correspondente
- Estado local `selectedShippingId` para controlar qual radio está marcado

#### 2. `src/components/cart/CartDrawer/CartDrawer.tsx`

**Mudanças:**
- Importar `useShippingSelection`
- **Ajustar `groupCartBySeller`** para retornar `{ sellerName, sellerId, items }` em vez de apenas `{ sellerName, items }`. O `sellerId` vem de `items[0].sellerId` (campo já existe em `CartItem`). Isso é necessário porque o hook de seleção indexa por `sellerId` (UUID), não por `sellerName` (string)
- **Extrair `id` da resposta** no `handleCalculateShipping` — mesmo ajuste do ProductDetailsPage, incluir `id: string` no tipo de resultado de cada opção
- Em cada grupo de vendedor, nas opções de frete: adicionar radio button em cada linha
- Ao selecionar: chamar `selectShipping({ sellerId, shippingId: option.id, cost, name, company, estimatedDays, cep: shippingCep }, 'cart')`
- Ao carregar resultados: se existe seleção salva para o seller com mesmo CEP (normalizado 8 dígitos), pré-marcar
- Suporta seleção independente por vendedor (cada grupo tem seus próprios radios)

#### 3. `src/components/checkout/CheckoutShippingSection.tsx`

**Mudanças:**
- Importar `useShippingSelection`
- Receber nova prop `sellerId: string` do CheckoutPageV2 (extraído do primeiro item do checkout scope)
- Após receber `shippingOptions` da cotação fresca (e `!isLoading && shippingOptions.length > 0`):
  1. Buscar seleção salva via `getSelection(sellerId)` para o vendedor do scope ativo
  2. Validar: CEP da seleção (normalizado 8 dígitos) bate com o CEP do endereço selecionado? O CEP do endereço vem do `addresses.find(a => a.id === selectedAddressId)?.postal_code`
  3. Se válida: encontrar opção correspondente pelo `shippingId` (comparar com `option.id`) nos resultados
  4. Se match encontrado: auto-chamar `onShippingSelect` com os dados da cotação fresca (preço atualizado)
  5. Se CEP não bate ou opção não existe mais: descartar seleção, comportamento normal
- **Timing:** A auto-seleção só acontece quando as opções de frete chegam. Nesse ponto o accordion já está na seção de frete (endereço já foi selecionado), então `completeSection('shipping', ...)` funciona normalmente e avança para payment. Não precisa de mudança no `useCheckoutAccordion`
- Usar `useRef` para garantir que a auto-seleção execute apenas uma vez (evitar loop de re-render)

#### 4. `src/pages/checkout/CheckoutPageV2.tsx`

**Mudanças:**
- Extrair `sellerId` do primeiro item do checkout scope (via query ao banco, padrão já usado no `getSellerIdFromCart` do CheckoutContext) e passar como prop para `CheckoutShippingSection`
- A auto-seleção no CheckoutShippingSection chama `onShippingSelect` → `handleShippingSelect` → `completeSection('shipping', summary)`, que automaticamente fecha a seção e avança para payment. Não precisa de lógica extra no accordion
- Usuário pode expandir e trocar a qualquer momento (comportamento existente do `reopenSection`)
- Importar `useShippingSelection` e chamar `clearSelection(sellerId)` quando a compra for finalizada com sucesso (no mesmo ponto onde o carrinho é limpo)

## Visual

### Página de Produto / CartDrawer — Opções de Frete

```
( ) Econômico — Correios PAC      R$ 18,90    5-8 dias úteis
(•) Rápido   — Correios SEDEX     R$ 32,50    2-3 dias úteis
```

Radio buttons alinhados à esquerda de cada opção. Opção selecionada com radio preenchido + leve destaque de fundo na linha (mesma linguagem visual do checkout).

### Checkout — Step Fechado com Pré-seleção

```
✓ Entrega                          ▼
  SEDEX - Correios · Chega entre 8 e 10 de abril · R$ 32,50
```

Step aparece fechado com resumo. Clicando expande para trocar.

## Regras de Invalidação

| Cenário | Ação |
|---------|------|
| Seleção com > 30min | Descartada na leitura |
| CEP do checkout ≠ CEP da seleção | Descartada, step abre normalmente |
| `shippingId` não existe na cotação fresca | Descartada, step abre normalmente |
| Compra finalizada com sucesso | `clearSelection(sellerId)` |

## Gaps Corrigidos na Revisão

| # | Gap | Correção |
|---|-----|----------|
| 1 | Produto/carrinho não extraem `id` da resposta da edge function | Incluir `id: string` no tipo de resultado de cada opção (campo já retornado pela API) |
| 2 | `groupCartBySeller` agrupa por `sellerName`, não `sellerId` | Ajustar para retornar `{ sellerName, sellerId, items }` usando `items[0].sellerId` |
| 3 | Accordion não tem API para iniciar seção como "complete" | Não precisa — a auto-seleção acontece quando o accordion já está em `activeSection = 'shipping'`, então `completeSection` funciona normalmente |
| 4 | Comparação de CEPs pode falhar por formatação diferente | Normalizar para 8 dígitos antes de comparar (`.replace(/\D/g, '')`) |
| 5 | `product.seller_id` pode ser nulo/vazio | Guard no `selectShipping`: ignorar se `sellerId` for vazio |

## Fora de Escopo

- Alterar a lógica de cotação em si (Melhor Envio API / edge function)
- Alterar o fluxo de cupom de frete grátis
- Persistência do CEP digitado (apenas a seleção de opção é persistida)
- Alterar a quantidade de opções retornadas (continua 2: econômico e rápido)
