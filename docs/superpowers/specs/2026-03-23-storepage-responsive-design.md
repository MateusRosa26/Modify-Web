# StorePage — Responsividade Mobile & Tablet

**Data:** 2026-03-23
**Branch:** respvendor
**Arquivos afetados:** `src/pages/store/StorePage.css`, `src/pages/store/StorePage.tsx`
**Escopo:** Apenas frontend — zero alterações em lógica de dados, filtros, autenticação ou outros arquivos.

---

## Contexto

A `StorePage` é a página pública de cada loja do marketplace Modify, acessada por consumidores para navegar e comprar produtos. Atualmente apresenta dois problemas de responsividade:

1. **Mobile (≤640px / iPhone SE):** O header da loja (banner + info + CTAs) consome quase toda a altura da tela antes do fold, deixando os produtos invisíveis sem scroll. Além disso, a bio, os 4 CTAs empilhados e o nome de seção muito grande prejudicam a experiência de compra.

2. **Tablet (641–1024px / iPad Mini):** Dois bugs estruturais:
   - Entre 769–1024px, a sidebar (240px mínimo) + 3 colunas de produto resulta em cards de ~140px — inutilizáveis.
   - Entre 641–768px, `store-info-actions` tem `flex-shrink:0` e pode atingir ~388px, espremendo o nome da loja para ~180px.

**Desktop (≥1025px) não é alterado.**

---

## Sistema de Breakpoints Proposto

```
≥1025px  → Desktop    : comportamento atual, sem alteração
641–1024px → Tablet   : sidebar oculta, bottom sheet, 3 colunas, barra unificada
≤640px   → Mobile     : sidebar oculta, bottom sheet, 2 colunas, layout compacto
```

---

## Breakpoint Tablet — 641px a 1024px

### Objetivo
Aproveitar a largura disponível sem sidebar, com cards de produto em tamanho adequado (~220px+).

### Mudanças no layout

**Store info section:**
- Layout permanece horizontal (logo esquerda + detalhes direita)
- `store-info-search` (busca + ordenar) fica **oculto** nesse range — migra para a barra de produtos
- Store-info-actions mostra apenas: botão "Seguir" + ícone "Compartilhar" (sem texto)
- Logo: 76px

**Sidebar de filtros:**
- `display: none` em ≤1024px (extensão do comportamento mobile atual de 768px para 1024px)
- Bottom sheet de filtros já existente passa a ser usado também em tablet

**Barra acima dos produtos (nova, substituindo `store-products-bar` apenas em mobile):**
- Visível em ≤1024px (atual: só ≤768px)
- Contém: botão "Filtros" (abre bottom sheet) + campo de busca (flex:1) + seletor de ordenação
- Substitui funcionalmente o `store-info-search` que fica oculto no header

**Grid de produtos:**
- `section-products`: `repeat(3, 1fr)` em 641–1024px
- Com padding lateral de 1.5rem, cards ficam ~220px em iPad Mini portrait (~720px útil ÷ 3)

**Banner:**
- `aspect-ratio: 3.5 / 1` em 641–1024px (levemente mais baixo que o desktop 4:1 atual nesse range)

### Classes CSS afetadas
- `.store-filters-sidebar` — `display: none` extendido para `max-width: 1024px`
- `.store-products-bar` — visível em `max-width: 1024px` (atual: 768px)
- `.store-info-search` — `display: none` em `max-width: 1024px`
- `.store-action-btn--share` — texto oculto, só ícone em ≤1024px
- `.section-products` — `repeat(3, 1fr)` em range 641–1024px
- `.store-products-layout` — `grid-template-columns: 1fr` em ≤1024px
- `.store-hero-banner` — `aspect-ratio: 3.5 / 1` em range 641–1024px

---

## Breakpoint Mobile — máx. 640px

### Objetivo
Mostrar pelo menos 1.5 linhas de produtos acima do fold no iPhone SE (375×667px).

### Mudanças no layout

**Banner:**
- `aspect-ratio: 2.5 / 1` — reduz de 3:1 atual para ~94px de altura em 375px

**Store info section — nova estrutura horizontal:**
```
[ Logo 38px ] [ Nome da Loja        ] [ + Seguir  ]
              [ ★ 4.8 (120)         ] [  ⬆ Part.  ]
              [ badge de estilo     ]
[ Buscar produtos...          ] [ ↑↓ Ord. ]
```
- `store-info-content`: permanece `flex-direction: row` em ≤640px (reversão do empilhamento atual)
- Logo: 38×38px, `border-radius: 8px`
- Store details: `flex: 1`, nome em `0.875rem` (14px) bold, rating em `0.75rem` (12px), badge em destaque
- Bio: `display: none` — completamente oculta no mobile
- CTAs: "Seguir" (`height: 32px`) + ícone share (`32×32px`) em coluna à direita (`flex-shrink: 0`)
- Busca + Ordem: linha única abaixo da primeira linha, `width: 100%`; input com `height: 32px`, padding interno `0.375rem 0.75rem`; o container da linha se adapta à altura dos inputs (`align-items: center`)

**Chips de seção (novo componente `StoreSectionChips`):**
- Barra horizontal com scroll (`overflow-x: auto`, `scroll-behavior: smooth`, sem scrollbar visível)
- Cada chip: pill preto/laranja (ativo) com nome da seção
- Chip ativo: `background: #1a1a1a; color: #fff`
- Chip inativo: `background: #f3f4f6; color: #6b7280`
- Ao clicar: `element.scrollIntoView({ behavior: 'smooth', block: 'start' })` na seção correspondente
- O chip ativo atualiza conforme o usuário scrolla (IntersectionObserver)
- Posição: logo abaixo do store-info-section, acima dos produtos
- Visível apenas em `max-width: 640px`

**Section headers:**
- Fonte: `0.6875rem` (era `1.125rem`) — redução de ~40%
- `text-transform: uppercase`
- `letter-spacing: 0.8px`
- Contagem de produtos: exibida ao lado (`font-size: 0.625rem; color: #9ca3af`)

**Grid de produtos:**
- `section-products`: `repeat(2, 1fr)` — sem alteração
- `gap: 0.5rem` (era 0.75rem) — leve compactação

### Classes CSS afetadas
- `.store-info-content` — reverter de `flex-direction: column` para `row`, `align-items: flex-start`
- `.store-details` — `align-items: flex-start` (era `center`)
- `.store-details-header` — `justify-content: flex-start` (era `center`)
- `.store-name` — `text-align: left` (era `center`), `font-size: 0.875rem`
- `.store-stats` — `justify-content: flex-start`
- `.store-style-badges` — `justify-content: flex-start`
- `.store-page .store-bio-wrapper` — `display: none`
- `.store-info-actions` — `align-self: flex-start`, `padding-top: 0`
- `.store-action-btn--share` — texto oculto, só ícone
- `.store-action-btn` — `height: 32px`, `padding: 0 0.75rem`, `font-size: 0.8125rem`
- `.store-info-search` — reorganizado em linha fina de 24px
- `.store-hero-banner` — `aspect-ratio: 2.5 / 1` (já existe em 480px; mover/ajustar para 640px)
- `.section-title-pill` — font-size reduzido, padding reduzido
- `.store-page .store-section .section-header` — margin-bottom reduzido

### Novo componente: `StoreSectionChips`
- **Localização no TSX:** entre `</section>` (store-info) e `<main>` (store-main)
- **Props:** `sections: Array<{id: string; name: string}>`, `activeId: string | null`
- **Lógica de scroll ativo:** `IntersectionObserver` com threshold 0.3 nos elementos `.store-section[data-section-id]`
- **IDs:** cada `<div className="store-section">` recebe `data-section-id={section.id}` + `id={`section-${section.id}`}`
- **Renderização condicional:** visível apenas em ≤640px via CSS (`display: none` em `@media (min-width: 641px)`)

---

## O que NÃO muda

- Desktop (≥1025px): zero alterações
- Lógica de filtros, ordenação, busca — apenas a posição visual dos controles muda
- Bottom sheet de filtros: mantido sem alteração
- Cards de produto (`ProductCard`): mantidos sem alteração
- Carrossel de banners: mantido sem alteração
- Share menu (popover): mantido sem alteração
- Comportamento de "Seguir" (toggle UI): mantido
- Toda a lógica TypeScript de estado, hooks, URL params: mantida

---

## Critérios de aceitação

1. **iPhone SE (375px):** Pelo menos 1 linha completa de produtos visível acima do fold (667px), sem scroll
2. **iPad Mini portrait (744–768px):** Cards de produto com largura ≥200px; nome da loja não truncado por overflow
3. **iPad Mini landscape (~1024px):** Cards de produto com largura ≥200px; sem sidebar ocupando espaço
4. **Desktop (1280px+):** Layout idêntico ao atual — nenhuma regressão
5. **Chips de seção:** Clique em qualquer chip faz scroll suave até a seção correspondente
6. **Bio oculta no mobile:** Não aparece em nenhuma tela ≤640px
7. **Filtros tablet:** Botão "Filtros" abre o bottom sheet existente em ≤1024px
