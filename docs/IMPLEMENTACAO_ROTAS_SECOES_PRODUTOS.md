# Implementação: Rotas para Seções de Produtos (Em Alta, Novidades, Promoções)

## ✅ Resumo da Implementação

Foram adicionadas rotas para as seções "Em Alta", "Novidades" e "Promoções" que redirecionam para a página de explorar produtos com os filtros apropriados aplicados automaticamente.

---

## 🎯 O que foi implementado

### 1. Novos Filtros de Seção
**Arquivo:** `src/components/product/ProductFilters.tsx`

Adicionado campo `section` na interface `ProductFiltersData`:
```typescript
export interface ProductFiltersData {
  // ... outros filtros
  section?: 'trending' | 'new' | 'promotions';
}
```

### 2. Suporte a Filtros de Seção no Hook
**Arquivo:** `src/hooks/product/use-products-explore.ts`

O hook `useProductsExplore` agora suporta filtros de seção:

- **`trending` (Em Alta):**
  - Ordena por `views_count` (decrescente)
  - Depois por `sales_count` (decrescente)
  - Mostra produtos mais populares

- **`new` (Novidades):**
  - Filtra produtos criados nos últimos 30 dias
  - Ordena por `created_at` (mais recentes primeiro)

- **`promotions` (Promoções):**
  - Filtra produtos com desconto ativo
  - Busca produtos onde `sale_price` não é null OU `discount_value > 0`
  - Filtra no código para garantir que `sale_price < price` (desconto real)
  - Ordena por `discount_value` (maior desconto primeiro)

### 3. Página de Explorar Produtos Atualizada
**Arquivo:** `src/pages/product/ExploreProductsPage.tsx`

- Detecta a seção pela URL usando `useLocation`
- Aplica o filtro automaticamente quando acessa uma rota de seção
- Atualiza o título da página conforme a seção:
  - `/explore/products/trending` → "Em Alta"
  - `/explore/products/new` → "Novidades"
  - `/explore/products/promotions` → "Promoções"

### 4. Novas Rotas
**Arquivo:** `src/app/routes/public.routes.tsx`

Adicionadas 3 novas rotas:
- `/explore/products/trending` - Em Alta
- `/explore/products/new` - Novidades
- `/explore/products/promotions` - Promoções

### 5. Constantes de Rotas
**Arquivo:** `src/constants/routes.ts`

Adicionadas constantes:
- `EXPLORE_PRODUCTS_TRENDING: '/explore/products/trending'`
- `EXPLORE_PRODUCTS_NEW: '/explore/products/new'`
- `EXPLORE_PRODUCTS_PROMOTIONS: '/explore/products/promotions'`

### 6. Marketplace Page Atualizada
**Arquivo:** `src/pages/home/MarketplacePage.tsx`

Os botões "Ver todos" agora navegam para as rotas corretas:
- Seção "Em Alta" → `/explore/products/trending`
- Seção "Novidades" → `/explore/products/new`
- Seção "Promoções" → `/explore/products/promotions`

---

## 🔄 Como Funciona

1. **Usuário clica em "Ver todos" em uma seção:**
   - Navega para a rota específica (ex: `/explore/products/trending`)

2. **ExploreProductsPage detecta a seção:**
   - Lê a URL e identifica a seção
   - Aplica o filtro automaticamente

3. **Hook busca produtos:**
   - Aplica os filtros de seção na query
   - Ordena conforme a seção
   - Retorna produtos filtrados

4. **Usuário pode aplicar filtros adicionais:**
   - Os filtros de seção são mantidos
   - Filtros adicionais (gênero, categoria, preço, etc.) são combinados

---

## 📋 Lógica de Filtros por Seção

### Em Alta (trending)
- **Ordenação:** `views_count` (decrescente) → `sales_count` (decrescente)
- **Sem filtro de data ou campo específico**
- Mostra produtos mais populares

### Novidades (new)
- **Filtro:** `created_at >= (hoje - 30 dias)`
- **Ordenação:** `created_at` (decrescente)
- Mostra produtos criados recentemente

### Promoções (promotions)
- **Filtro:** `sale_price IS NOT NULL OR discount_value > 0`
- **Filtro adicional no código:** `sale_price < price` (garante desconto real)
- **Ordenação:** `discount_value` (decrescente)
- Mostra produtos com desconto ativo

---

## 🎨 Experiência do Usuário

1. **Na página do Marketplace:**
   - Usuário vê seções: "Em Alta", "Novidades", "Promoções"
   - Cada seção tem um botão "Ver todos"

2. **Ao clicar em "Ver todos":**
   - Navega para a página de explorar produtos
   - Filtro da seção é aplicado automaticamente
   - Título da página muda conforme a seção

3. **Na página de explorar:**
   - Usuário vê produtos filtrados pela seção
   - Pode aplicar filtros adicionais (gênero, categoria, preço, etc.)
   - Todos os filtros funcionam em conjunto

---

## ✅ Arquivos Modificados

1. `src/components/product/ProductFilters.tsx` - Interface atualizada
2. `src/hooks/product/use-products-explore.ts` - Lógica de filtros
3. `src/pages/product/ExploreProductsPage.tsx` - Detecção de seção
4. `src/app/routes/public.routes.tsx` - Novas rotas
5. `src/constants/routes.ts` - Constantes de rotas
6. `src/pages/home/MarketplacePage.tsx` - Navegação atualizada

---

## 🧪 Testes Recomendados

1. ✅ Navegar para `/explore/products/trending` e verificar se mostra produtos ordenados por popularidade
2. ✅ Navegar para `/explore/products/new` e verificar se mostra apenas produtos dos últimos 30 dias
3. ✅ Navegar para `/explore/products/promotions` e verificar se mostra apenas produtos com desconto
4. ✅ Clicar em "Ver todos" em cada seção do marketplace e verificar navegação
5. ✅ Aplicar filtros adicionais em cada seção e verificar se funcionam corretamente
6. ✅ Verificar se o título da página muda conforme a seção

---

## 📝 Observações

1. **Filtro de Promoções:**
   - A query busca produtos com `sale_price` não nulo OU `discount_value > 0`
   - Um filtro adicional no código garante que `sale_price < price` (desconto real)
   - Isso evita mostrar produtos onde `sale_price` é igual a `price`

2. **Filtro de Trending:**
   - Não usa `trending_score` pois pode não existir no banco
   - Usa `views_count` e `sales_count` como indicadores de popularidade

3. **Filtro de Novidades:**
   - Considera produtos dos últimos 30 dias
   - Pode ser ajustado conforme necessário

4. **Compatibilidade:**
   - A rota `/explore/products` (sem seção) continua funcionando normalmente
   - Filtros de seção são opcionais e não quebram funcionalidades existentes
