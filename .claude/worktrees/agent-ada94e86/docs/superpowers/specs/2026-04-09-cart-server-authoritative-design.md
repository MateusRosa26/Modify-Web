# Carrinho Server-Authoritative com Optimistic Updates — Design Spec

**Data:** 2026-04-09
**Status:** Draft
**Branch:** `fix/cart-server-authoritative`

## Problema

O carrinho atual usa uma arquitetura **local-first** onde o `localStorage` é a fonte de verdade e o Supabase recebe syncs fire-and-forget. Isso causa múltiplos bugs críticos:

1. **Itens deletados ressuscitam** — `removeFromCart()` atualiza localStorage e dispara `removeServerItem()` sem `await`. Se o usuário faz logout antes do delete completar no Supabase, o item permanece no servidor. No próximo login, `mergeCartItems()` faz merge aditivo (local ∪ server-only) e o item volta.

2. **Logout não limpa estado local** — `handleLogout()` no Header só remove chaves `supabase`/`sb-` do localStorage. As chaves `modify_cart` e `modify:shipping-selection` persistem. No login seguinte, o merge combina state stale local com server.

3. **Merge aditivo nunca remove** — `mergeCartItems()` adiciona itens server-only ao local, mas nunca remove itens que foram deletados localmente mas persistem no server. Isso torna impossível que uma remoção seja propagada corretamente entre sessões.

4. **Shipping selection desvinculada do carrinho** — `modify:shipping-selection` no localStorage persiste por 30min independente de mudanças no carrinho. Se itens são removidos/adicionados, a seleção de frete pode ser aplicada a um carrinho diferente do que gerou a cotação.

5. **Race conditions entre sessões** — Dois devices/abas logados na mesma conta podem divergir porque não há real-time sync nem versionamento.

### Origem do Bug

O sistema de persistência de seleção de frete (spec `2026-04-06-persistent-shipping-selection-design.md`) adicionou mais estado local desconectado do servidor, agravando a arquitetura local-first que já era frágil.

## Decisões de Design

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Fonte de verdade | **Supabase** (server) | Elimina divergência entre sessões |
| Padrão de sync | **Optimistic updates com rollback** | UX instantâneo sem sacrificar consistência |
| localStorage | **Cache otimista** (nunca source of truth) | Evita flash de carrinho vazio no carregamento |
| Carrinho deslogado | **Funciona na sessão corrente** via state React | Não persiste entre sessões/refreshes |
| Anônimo → Login | **Envia itens locais ao server via upsert, depois fetch server** | Local adiciona, nunca subtrai |
| Logout | **Limpa tudo** (state, localStorage, shipping selection) | Carrinho é vinculado à conta |
| Shipping selection | **React state + localStorage com validação por cart hash** | Sobrevive refresh, invalida se carrinho muda |
| Operações server | **Todas com `await`** + rollback em caso de erro | Garante consistência |
| Feedback de erro | **Toast** quando server sync falha | Usuário sabe que a operação não persistiu |

## Arquitetura

### Modelo Mental

```
┌─────────────────────────────────────────────────────┐
│                    React State                       │
│              (cartItems — in-memory)                 │
│                                                      │
│  ┌──────────┐    ┌──────────┐    ┌───────────────┐  │
│  │ addToCart │    │ remove   │    │ updateQty     │  │
│  │          │    │ FromCart  │    │               │  │
│  └────┬─────┘    └────┬─────┘    └──────┬────────┘  │
│       │               │                 │            │
│       ▼               ▼                 ▼            │
│  ┌─────────────────────────────────────────────┐    │
│  │         Optimistic Update Layer              │    │
│  │                                              │    │
│  │  1. Salva snapshot do state atual            │    │
│  │  2. Aplica mudança otimista no state         │    │
│  │  3. await operação no Supabase               │    │
│  │  4a. Sucesso → atualiza cache localStorage   │    │
│  │  4b. Falha → rollback para snapshot + toast  │    │
│  └──────────────┬───────────────────────────────┘    │
│                 │                                     │
└─────────────────┼─────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│              Supabase (Source of Truth)               │
│                                                      │
│  shopping_carts ──< shopping_cart_items               │
│                                                      │
└─────────────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│           localStorage (Cache Otimista)              │
│                                                      │
│  modify_cart          → CartItem[] (espelho do DB)   │
│  modify:shipping-sel  → ShippingSelection[] + hash   │
│                                                      │
│  Regras:                                             │
│  - Escrito APÓS confirmação do server                │
│  - Lido APENAS para evitar flash no carregamento     │
│  - NUNCA sobrescreve dados do server                 │
│  - LIMPO no logout                                   │
└─────────────────────────────────────────────────────┘
```

### Fluxo: Usuário Logado — Add/Remove/Update

```
addToCart(item):
  1. snapshot = [...cartItems]
  2. setCartItems(optimistic) → UI atualiza instantaneamente
  3. result = await upsertItem(item)
  4a. Sucesso:
      - localStorage.setItem('modify_cart', JSON.stringify(cartItems))
      - tracking (analytics, Meta Pixel)
  4b. Falha:
      - setCartItems(snapshot) → rollback
      - toast("Não foi possível adicionar ao carrinho. Tente novamente.")

removeFromCart(itemId):
  1. snapshot = [...cartItems]
  2. itemToRemove = find item
  3. setCartItems(filter) → UI remove instantaneamente
  4. result = await removeServerItem(itemToRemove)
  5a. Sucesso:
      - localStorage.setItem('modify_cart', JSON.stringify(cartItems))
      - invalidar shipping selection se seller do item removido ficou sem itens
      - tracking
  5b. Falha:
      - setCartItems(snapshot) → rollback
      - toast("Não foi possível remover o item. Tente novamente.")

updateQuantity(itemId, qty):
  1. snapshot = [...cartItems]
  2. setCartItems(map) → UI atualiza instantaneamente
  3. result = await upsertItem(updatedItem)
  4a. Sucesso → atualiza cache
  4b. Falha → rollback + toast
```

### Fluxo: Login

```
onAuthStateChange(user):
  Se user == null (logout):
    1. setCartItems([])
    2. localStorage.removeItem('modify_cart')
    3. localStorage.removeItem('modify:shipping-selection')
    4. sessionStorage.removeItem(MERGE_FLAG_KEY)

  Se user != null (login):
    1. localItems = cartItems (state atual — pode ter itens de sessão anônima)
    2. serverItems = await fetchServerItems()
    3. Se localItems.length > 0 (sessão anônima tinha itens):
       a. merged = serverItems + localItems que não existem no server
       b. Para cada item local novo: await upsertItem(item)
       c. setCartItems(merged)
    4. Se localItems.length === 0:
       a. setCartItems(serverItems)
    5. localStorage.setItem('modify_cart', JSON.stringify(cartItems))
```

### Fluxo: Usuário Deslogado (Anônimo)

```
addToCart(item):
  1. setCartItems(optimistic) → UI atualiza
  2. NÃO chama server (sem user)
  3. NÃO persiste em localStorage (morre com a sessão)
  4. Se fizer refresh → carrinho vazio (esperado)
  5. Se fizer login → itens são enviados ao server no merge

removeFromCart(itemId):
  1. setCartItems(filter) → UI atualiza
  2. NÃO chama server
```

### Fluxo: Carregamento Inicial (Page Load)

```
CartProvider mount:
  Se user logado:
    1. cache = localStorage.getItem('modify_cart')
    2. Se cache existe: setCartItems(cache) → mostra instantâneo (otimista)
    3. serverItems = await fetchServerItems()
    4. setCartItems(serverItems) → substitui com verdade do server
    5. localStorage.setItem('modify_cart', JSON.stringify(serverItems))
  
  Se user deslogado:
    1. setCartItems([]) → carrinho vazio
    2. (itens adicionados ficam só em state React)
```

### Fluxo: Shipping Selection

A shipping selection continua em localStorage + React state, mas com duas mudanças:

**1. Vinculação ao conteúdo do carrinho via hash:**

```ts
function cartHash(items: CartItem[]): string {
  // Hash baseado nos IDs + quantidades dos itens
  const key = items
    .map(i => `${i.id}:${i.quantity}`)
    .sort()
    .join('|');
  return btoa(key).slice(0, 16);
}
```

Cada `ShippingSelectionEntry` ganha um campo `cartHash: string`. Na leitura, se o hash não bate com o carrinho atual, a seleção é descartada.

**2. Limpeza no logout:**

No fluxo de logout, `localStorage.removeItem('modify:shipping-selection')` é chamado junto com a limpeza do cart.

**3. Invalidação ao remover itens:**

Quando `removeFromCart` é bem-sucedido, verificar se o seller do item removido ainda tem itens no carrinho. Se não tiver, `clearSelection(sellerId)`. Se tiver mas a composição mudou, o hash vai invalidar a seleção automaticamente na próxima leitura.

### Tipo Atualizado: ShippingSelectionEntry

```ts
interface ShippingSelectionEntry {
  sellerId: string;
  source: 'product' | 'cart';
  shippingType?: 'cheapest' | 'fastest';
  shippingId: string;
  cost: number;
  name: string;
  company: string;
  estimatedDays: number;
  cep: string;
  savedAt: number;
  cartHash: string; // NOVO — hash dos itens do seller no carrinho
}
```

## Rollback Strategy

### Rollback de Operação Individual (Optimistic Update)

Cada operação (`addToCart`, `removeFromCart`, `updateQuantity`) segue o padrão:

```ts
const snapshot = [...cartItems]; // antes da mutação
try {
  setCartItems(optimistic);      // UI instantânea
  await serverOperation();       // aguarda server
  updateCache();                 // persiste em localStorage
} catch (error) {
  setCartItems(snapshot);        // rollback para estado anterior
  showToast(errorMessage);       // feedback ao usuário
}
```

### Rollback de Migração (se o deploy quebrar)

Se após o deploy o carrinho apresentar problemas críticos:

1. **Reverter o deploy** — Vercel permite instant rollback para deploy anterior
2. **Dados no Supabase estão seguros** — O schema `shopping_carts`/`shopping_cart_items` não muda. A migração é apenas client-side (React + localStorage)
3. **localStorage do usuário** — O formato de `modify_cart` não muda (continua `CartItem[]`). O código antigo consegue ler o que o novo escreveu e vice-versa
4. **Shipping selection** — O campo `cartHash` é novo mas o código antigo ignora campos extras no JSON parse. Compatível backward.

### Estratégia de Feature Flag (opcional)

Se desejado, podemos adicionar um flag `VITE_CART_SERVER_AUTH=true` que alterna entre o comportamento antigo (local-first) e o novo (server-authoritative). Isso permite deploy gradual e rollback sem reverter código.

## Mudanças por Arquivo

### Arquivos Modificados

#### 1. `src/contexts/CartContext.tsx` — **Mudança principal**

- Remover `loadCartFromStorage()` como inicializador do `useState`
- Adicionar estado `isLoading: boolean` para mostrar skeleton enquanto busca do server
- Adicionar `showToast` (importar sistema de toast existente ou criar simples)
- `addToCart`: snapshot → optimistic → await upsert → success/rollback
- `removeFromCart`: snapshot → optimistic → await remove → success/rollback
- `updateQuantity`: snapshot → optimistic → await upsert → success/rollback
- `clearCart`: snapshot → optimistic → await clearServer → success/rollback
- Login effect: server é verdade, local só adiciona (nunca subtrai)
- Logout effect: limpa state + localStorage (`modify_cart`, `modify:shipping-selection`)
- Remover listener de `StorageEvent` (não mais necessário — server é verdade)
- Adicionar `useEffect` de initial load: se logado, fetch server e substituir state
- Expor `isLoading` no context para componentes mostrarem loading

#### 2. `src/hooks/cart/use-cart-sync.ts` — **Retorno de resultado**

- `upsertItem`: retornar `{ success: boolean, error?: string }` em vez de void
- `removeItem`: retornar `{ success: boolean, error?: string }` em vez de void
- `clearServerCart`: retornar `{ success: boolean, error?: string }` em vez de void
- `syncToServer`: retornar `{ success: boolean, error?: string }` em vez de void
- Manter `mergeCartItems` mas mudar semântica: agora é `addLocalToServer` (local adiciona ao server, não substitui)

#### 3. `src/hooks/shipping/useShippingSelection.ts` — **Adicionar cartHash**

- `ShippingSelectionEntry` ganha campo `cartHash: string`
- `selectShipping` recebe `cartItems: CartItem[]` para calcular hash
- `getSelection` recebe `cartItems: CartItem[]` e valida hash antes de retornar
- Adicionar função exportada `cartHash(items: CartItem[]): string`
- Adicionar `clearOnLogout()` que é chamado pelo CartContext no logout

#### 4. `src/components/layout/Header/Header.tsx` — **Logout cleanup**

- No `handleLogout`: adicionar `localStorage.removeItem('modify_cart')` e `localStorage.removeItem('modify:shipping-selection')` no bloco de limpeza (junto com as chaves supabase/sb-)

#### 5. `src/components/layout/SellerSidebar/SellerSidebar.tsx` — **Logout cleanup**

- Mesmo ajuste do Header para consistência

#### 6. `src/components/layout/AdminLayout/AdminLayout.tsx` — **Logout cleanup**

- Mesmo ajuste para consistência

#### 7. `src/components/cart/CartDrawer/CartDrawer.tsx` — **Passar cartItems ao shipping**

- Ao chamar `selectShipping`, passar os cartItems do seller para cálculo do hash

#### 8. `src/components/checkout/CheckoutShippingSection.tsx` — **Validar hash**

- Ao chamar `getSelection`, passar cartItems para validação de hash

### Arquivos de Teste

#### 9. `src/hooks/cart/__tests__/use-cart-sync.test.ts` — **Atualizar testes**

- Atualizar testes de `mergeCartItems` para nova semântica
- Adicionar testes para `cartHash`
- Adicionar testes para cenários de rollback

#### 10. `src/contexts/__tests__/CartContext.test.tsx` — **Novo**

- Testar fluxo completo: add → server success → cache updated
- Testar rollback: add → server fail → state reverts
- Testar login: server items substituem local
- Testar logout: tudo limpo
- Testar anônimo → login: itens locais adicionados ao server

## Estado do localStorage Após Cada Ação

| Ação | `modify_cart` | `modify:shipping-selection` |
|------|---------------|----------------------------|
| Page load (logado) | Cache → substituído por server fetch | Mantém se hash válido |
| Page load (deslogado) | Vazio (não escrito) | Vazio |
| Add item (sucesso) | Atualizado com novo item | Inalterado |
| Add item (falha) | Inalterado (rollback) | Inalterado |
| Remove item (sucesso) | Atualizado sem item | Invalida se seller vazio |
| Remove item (falha) | Inalterado (rollback) | Inalterado |
| Select shipping | Inalterado | Escrito com cartHash |
| Login | Escrito com dados do server | Mantém se hash válido |
| Logout | **Removido** | **Removido** |
| Refresh (logado) | Lido como cache → substituído por fetch | Lido e validado por hash |
| Refresh (deslogado) | Não existe → carrinho vazio | Não existe |

## Tratamento de Erro — UX

| Cenário | Comportamento |
|---------|---------------|
| Server timeout ao adicionar | Rollback + toast "Não foi possível adicionar ao carrinho" |
| Server timeout ao remover | Rollback + toast "Não foi possível remover o item" |
| Server timeout ao atualizar qty | Rollback + toast "Não foi possível atualizar a quantidade" |
| Fetch inicial falha (page load) | Mostrar cache local se existir + banner "Carrinho pode estar desatualizado" |
| Fetch inicial falha (sem cache) | Mostrar carrinho vazio + toast "Erro ao carregar carrinho" |
| Login merge falha | Mostrar server items (o que conseguiu buscar) + toast |

## Fora de Escopo

- Real-time subscriptions (Supabase Realtime) para sync entre abas/devices — melhoria futura
- Migração do schema de banco (tabelas não mudam)
- Alterar fluxo de checkout ou pagamento
- Alterar lógica de cotação de frete (Melhor Envio API)
- Feature flag para rollback gradual (pode ser adicionado se necessário)

## Riscos

| Risco | Mitigação |
|-------|-----------|
| Latência do Supabase torna add/remove lentos | Custom fetch wrapper já tem 30s timeout. Optimistic update garante UX instantâneo. Rollback só se falhar. |
| Usuário sem internet não consegue usar carrinho | Carrinho deslogado funciona offline (state only). Logado precisa de rede — é o comportamento esperado. |
| Duplo-click adiciona 2x | `upsertItem` usa delete+insert por product+color+size. Segundo click incrementa qty, não duplica. |
| Cache localStorage fica stale | É substituído por fetch do server em todo page load. Só serve para evitar flash. |
