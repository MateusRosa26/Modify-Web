# StorePage — Responsividade Mobile & Tablet

**Data:** 2026-03-23
**Branch:** respvendor
**Arquivos afetados:** `src/pages/store/StorePage.css`, `src/pages/store/StorePage.tsx`
**Escopo:** Apenas frontend — zero alterações em lógica de dados, filtros, autenticação ou outros arquivos.

---

## Contexto

A `StorePage` é a página pública de cada loja do marketplace Modify, acessada por consumidores para navegar e comprar produtos. Atualmente apresenta dois problemas de responsividade:

1. **Mobile (≤640px / iPhone SE):** O header (banner + info + CTAs) consome quase toda a altura da tela antes do fold, deixando os produtos invisíveis sem scroll. Bio, 4 CTAs empilhados e section headers proporcionalmente grandes pioram o problema.

2. **Tablet (641–1024px / iPad Mini):** Dois bugs estruturais:
   - Entre 769–1024px: sidebar (240px) + 3 colunas = cards de ~140px inutilizáveis.
   - Entre 641–768px: `store-info-actions` tem `flex-shrink:0` e pode atingir ~388px, espremendo o nome da loja.

**Desktop (≥1025px) não é alterado.**

---

## Princípio de design

**Separação de responsabilidades:**
- `store-info-section` = identidade da loja (logo, nome, avaliação, badges, seguir, compartilhar)
- `store-products-bar` = controles do produto (filtros, busca, ordenação)

Em desktop (≥1025px), a busca e ordenação ficam no header por questão de layout. Em tablet e mobile, elas migram para o `store-products-bar`, ficando próximas dos produtos onde fazem mais sentido contextualmente.

---

## Sistema de breakpoints

```
≥1025px    Desktop  : sidebar visível, busca no header, 4+ colunas   [sem alteração]
641–1024px Tablet   : sidebar oculta, controles na barra, 3 colunas  [novo]
≤640px     Mobile   : sidebar oculta, controles na barra, 2 colunas  [novo]
```

---

## Tablet — 641px a 1024px

### Store info section
- Layout horizontal mantido: logo (esquerda) + detalhes (flex:1) + CTAs (direita)
- `store-info-search` oculto (`display: none`) — busca e sort migram para a barra de produtos
- CTAs: botão "Seguir" + ícone compartilhar sem texto (`store-action-btn--share-text` oculto)
- Logo: 76px

### Sidebar de filtros
- Oculta (`display: none`) em ≤1024px — estende o comportamento atual de 768px para 1024px
- Bottom sheet já existente é usado para filtros em tablet também

### Barra de controles (`store-products-bar`)
- Visível em ≤1024px (atual: só ≤768px)
- Conteúdo expandido: botão Filtros + campo de busca (`flex: 1`) + seletor de ordenação
- Elementos de busca e sort adicionados ao TSX dentro de `store-products-bar`, ocultos em ≥1025px via CSS

### Grid de produtos
- `section-products`: `repeat(3, 1fr)` em 641–1024px
- A regra `repeat(2, 1fr)` do breakpoint ≤768px existente precisa ser sobrescrita com `min-width: 641px` para evitar conflito de cascade

### Banner
- `aspect-ratio: 3.5 / 1` em 641–1024px

### Mudanças na store-products-layout
- `grid-template-columns: 1fr` em ≤1024px (atual: ≤768px)

---

## Mobile — máx. 640px

### Store info section — layout compacto horizontal

```
[ Logo 38px ] [ Nome da Loja         ] [ + Seguir   ]
              [ ★ 4.8 (120)          ] [ ⬆ (ícone)  ]
              [ badge de estilo      ]
```

- `store-info-content`: `flex-direction: row`, `align-items: flex-start` (reverte o `column` atual)
- Logo: 38×38px, `border-radius: 8px`
- `store-details`: `flex: 1`, `align-items: flex-start`
- Nome: `font-size: 0.875rem` (14px), `text-align: left`
- Rating: `font-size: 0.75rem` (12px)
- Style badges: alinhados à esquerda
- Bio: `display: none` — completamente oculta
- CTAs: "Seguir" (`height: 32px`) + ícone compartilhar (`32×32px`), em coluna (`flex-direction: column`, `gap: 4px`), `flex-shrink: 0`
- `store-info-search`: `display: none` — busca está na barra de produtos

### Barra de controles (`store-products-bar`)
- Mesma estrutura do tablet: Filtros + Busca + Sort em linha

### Chips de navegação de seção (novo componente `StoreSectionChips`)

Barra horizontal com scroll posicionada entre `store-info-section` e `store-main`.

**Comportamento:**
- Clique em chip → `scrollIntoView({ behavior: 'smooth', block: 'start' })` na seção correspondente
- Chip ativo atualiza automaticamente conforme o usuário rola a página (IntersectionObserver)

**Estado interno do componente** (não prop externo):
```tsx
// Gerenciado dentro de StoreSectionChips com useState + useEffect
const [activeId, setActiveId] = useState<string | null>(sections[0]?.id ?? null);
```

**IntersectionObserver:** threshold `0.3`, observa elementos `[data-section-id]`

**IDs nas seções:** cada `<div className="store-section">` recebe `id={`section-${section.id}`}` e `data-section-id={section.id}` para permitir scroll âncora e observação.

**Visibilidade:** `display: none` em `@media (min-width: 641px)` — apenas mobile.

**Props do componente:**
```tsx
interface StoreSectionChipsProps {
  sections: Array<{ id: string; name: string }>;
}
```

### Section headers
- `section-title-pill`: `font-size: 0.6875rem`, padding `0.1875rem 0.625rem` (era `0.3125rem 1rem`)
- `.store-page .store-section .section-header`: `margin-bottom: 0.5rem` (era `0.875rem`)

### Grid de produtos
- `section-products`: `repeat(2, 1fr)`, `gap: 0.5rem` (era `0.75rem`)

### Banner
- `aspect-ratio: 2.5 / 1` — reduz de 3:1 para ~94px de altura em 375px

---

## Mudanças no TSX

### 1. Expandir `store-products-bar` com busca e sort
Adicionar busca e sort dentro de `store-products-bar` (já existe no TSX). Os novos elementos ficam ocultos em `≥1025px` via CSS.

> **Nota:** os controles de busca/sort no header (`store-info-search`) e os da barra (`store-products-bar`) compartilham o mesmo estado (`searchQuery`, `filters.sortOrder`) e os mesmos handlers — não há estado duplicado, apenas dois elementos de UI que controlam o mesmo state. Apenas um deles é visível por vez (CSS show/hide).

```tsx
<div className="store-products-bar">
  {/* Filtros — já existente */}
  <button className="store-filters-trigger" ...>Filtros</button>

  {/* Busca e sort — novos, ocultos em desktop via CSS */}
  <div className="store-search-wrapper store-products-search">
    <FiSearch className="search-icon" />
    <input ... value={searchQuery} onChange={...} />
  </div>
  <ProductSort ... className="store-products-sort" />
</div>
```

### 2. Ocultar texto do botão Compartilhar em ≤1024px
Envolver o texto "Compartilhar" em `<span className="share-btn-text">Compartilhar</span>` para ocultar via CSS no tablet/mobile.

### 3. Criar e adicionar `StoreSectionChips`
**Arquivo:** `src/pages/store/StoreSectionChips.tsx` (co-localizado com StorePage)

Adicionar no render:
```tsx
{/* Entre </section> (store-info) e <main> (store-main) */}
{sections.length > 1 && (
  <StoreSectionChips sections={sections.map(s => ({ id: s.id, name: s.name }))} />
)}
```

### 4. Adicionar `id` e `data-section-id` nas seções
```tsx
<div
  className="store-section"
  id={`section-${section.id}`}
  data-section-id={section.id}
>
```

---

## Gestão do cascade CSS

O breakpoint existente `@media (max-width: 768px)` define `section-products: repeat(2, 1fr)`. Isso conflita com o novo tablet que quer 3 colunas em 641–1024px.

**Solução:** Substituir a regra de `section-products` no bloco 768px por um range explícito:

```css
/* Remover do bloco max-width: 768px: */
/* section-products { grid-template-columns: repeat(2, 1fr); } */

/* Adicionar como regras independentes: */
@media (min-width: 641px) and (max-width: 1024px) {
  .section-products { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 640px) {
  .section-products { grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
}
```

---

## O que NÃO muda

- Desktop (≥1025px): zero alterações visuais ou comportamentais
- Lógica de filtros, ordenação, busca (hooks, state, URL params): intacta
- Bottom sheet de filtros: reutilizado sem modificação
- `ProductCard`, `ProductFilters`, `ProductSort`: sem alteração
- Carrossel de banners: sem alteração
- Share menu (popover + Web Share API): sem alteração
- Comportamento de "Seguir" (toggle UI): sem alteração

---

## Critérios de aceitação

1. **iPhone SE (375px):** Pelo menos 1 linha completa de produtos visível acima do fold (667px) sem scroll
2. **iPad Mini portrait (744–768px):** Cards ≥200px de largura; nome da loja legível sem overflow
3. **iPad Mini landscape (1024px):** Cards ≥200px de largura; sem sidebar; barra com filtros+busca+sort visível
4. **Desktop (1280px+):** Layout idêntico ao atual — zero regressão
5. **Chips:** Clique scroll suave até a seção; chip ativo atualiza durante o scroll
6. **Bio:** Não aparece em nenhuma tela ≤640px
7. **Busca/Sort:** Funcionalmente idênticos (mesmo estado) em qualquer breakpoint
