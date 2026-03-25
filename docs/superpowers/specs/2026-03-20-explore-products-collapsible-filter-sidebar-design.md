# Design: Sidebar de Filtros Recolhível na Página Explorar Produtos

**Data:** 2026-03-20
**Status:** Aprovado
**Autor:** Claude + Mateus

---

## Objetivo

Portar o padrão de sidebar de filtros recolhível da `StorePage` (página do vendedor) para a `ExploreProductsPage` (página Explorar Produtos), mantendo comportamento e visual idênticos — exceto pela adição dos ícones de Cor e Marca no ícone strip.

---

## Contexto

A `StorePage` possui uma sidebar de filtros com dois estados:
- **Expandida** (260–320px): exibe o `ProductFilters` completo com header próprio (seta ← + título "Filtros" + badge de contagem + botão "Limpar")
- **Recolhida** (44px): exibe uma tira vertical escura com ícones representando cada categoria de filtro; ícones com ponto laranja indicam filtro ativo naquela categoria

A `ExploreProductsPage` atualmente tem uma sidebar estática sempre expandida com `<ProductFilters>` sem `variant="sheet"`, e não persiste todos os filtros na URL.

---

## Decisões de Design

| Decisão | Escolha | Motivo |
|---|---|---|
| Comportamento da sidebar | Idêntico ao StorePage | Consistência de UX entre páginas |
| Ícones na tira recolhida | 8 ícones (inclui Cor e Marca) | Explorar tem esses filtros; StorePage não |
| Comportamento do grid de cards | Dinâmico (auto-fill) | Ganha coluna ao recolher, perde ao expandir |
| Persistência de estado | localStorage | Não reseta ao recarregar |
| URL params | Todos os filtros | Reload consistente + compartilhamento de link |
| Arquivos novos | Nenhum | Mudanças apenas em ExploreProductsPage.tsx e .css |
| Mobile | Sem mudança | Bottom sheet já funciona corretamente |

---

## Ícone Strip — 8 ícones para ExploreProductsPage

| Key | Ícone (react-icons/fi) | Label | isActive quando... |
|---|---|---|---|
| `gender` | `FiUsers` | Gênero | `filters.gender` definido |
| `price` | `FiDollarSign` | Preço | `priceRanges.length > 0` ou `minPrice/maxPrice` definidos |
| `category` | `FiTag` | Categ. | `categoryIds.length > 0` ou `subcategoryIds.length > 0` |
| `size` | `FiMaximize2` | Tam. | `sizes.length > 0` |
| `color` | `FiDroplet` | Cor | `colors.length > 0` |
| `material` | `FiLayers` | Mat. | `fabricIds.length > 0` |
| `quality` | `FiAward` | Qual. | `qualityLevels.length > 0` |
| `brand` | `FiBriefcase` | Marca | `brandIds.length > 0` |

---

## URL Params — Expansão

Atualmente a `ExploreProductsPage` persiste: `sort`, `category`, `subcategory`, `brandIds`, `gender`.

Após a implementação, também persiste: `priceRange`, `minPrice`, `maxPrice`, `sizes`, `colors`, `fabricIds`, `qualityLevels`.

Padrão idêntico ao `getStoreFiltersFromURL` do StorePage.

---

## Comportamento dos Cards com Sidebar

- **Expandida:** `grid-template-columns: minmax(260px, 320px) 1fr` → product grid com `repeat(auto-fill, minmax(280px, 1fr))` → tipicamente 3 colunas em desktop
- **Recolhida:** `grid-template-columns: 44px 1fr` → product grid ganha espaço → tipicamente 4 colunas em desktop
- Transição CSS: `0.25s ease` na propriedade `grid-template-columns` do layout
- Usa `:has(.explore-filters-sidebar--collapsed)` para a transição (suporte ≥ 95%)

---

## Mudanças por Arquivo

### `ExploreProductsPage.tsx`

1. **Constante** `EXPLORE_SIDEBAR_COLLAPSED_KEY = 'explore-sidebar-collapsed'`
2. **Estado** `isSidebarCollapsed` inicializado do `localStorage`
3. **Callbacks** `toggleSidebar` e `expandSidebar` com persistência no `localStorage`
4. **Função** `isExploreFilterActive(key, filters)` — inclui `colors` e `brandIds` além dos 6 do StorePage
5. **Componente inline** `ExploreIconStrip` com 8 ícones (definido antes do componente principal, igual ao padrão do StorePage)
6. **JSX da sidebar** refatorada:
   - Estado recolhido: botão toggle (FiChevronRight) + `<ExploreIconStrip>`
   - Estado expandido: div wrapper com header (FiChevronLeft + "Filtros" + badge + "Limpar") + `<ProductFilters variant="sheet">`
7. **`getFiltersFromURL`** expandida para parsear todos os filtros
8. **`handleFiltersChange`** expandida para serializar todos os filtros na URL
9. **`clearAllFilters`** mantido (já funciona corretamente)
10. **`activeFiltersCount`** mantido (já conta todos os filtros)

### `ExploreProductsPage.css`

1. Renomear `.filters-sidebar` → `.explore-filters-sidebar` (com `.explore-filters-sidebar--collapsed`)
2. Adicionar transição no `.explore-products-layout`:
   - Default: `grid-template-columns: minmax(260px, 320px) 1fr`
   - `:has(.explore-filters-sidebar--collapsed)`: `grid-template-columns: 44px 1fr`
   - `transition: grid-template-columns 0.25s ease`
3. Estilos de sidebar: copiar `.store-filters-sidebar`, `.store-sidebar-toggle`, `.store-sidebar-filters-header`, `.store-sidebar-filters-badge`, `.store-sidebar-clear-btn`, `.store-sidebar-icon-strip`, `.sidebar-icon-btn` do StorePage.css com prefixo `explore-` onde necessário
4. Ajuste no breakpoint 768px: `.explore-filters-sidebar { display: none }` (mobile usa bottom sheet)

---

## Fora do Escopo

- Nenhuma mudança em `ProductFilters.tsx`
- Nenhuma mudança em `StorePage.tsx`
- Nenhuma mudança no mobile (bottom sheet permanece igual)
- Nenhuma extração de componentes compartilhados
- Nenhuma mudança na ordenação (`ProductSort`) que já está na barra de controles

---

## Referência Visual

- Estado recolhido: tira escura (#1a1a1a) com 8 ícones brancos/laranjas, 44px de largura
- Estado expandido: idêntico ao StorePage — `ProductFilters` com `variant="sheet"`, cards brancos arredondados com borda, ícone + título uppercase + chevron por seção, faixas de preço em laranja, checkboxes laranja
- Mockups salvos em: `.superpowers/brainstorm/1625-1774045973/`
