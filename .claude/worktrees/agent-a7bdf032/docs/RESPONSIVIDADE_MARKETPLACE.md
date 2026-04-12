# Planejamento de Responsividade — Área Marketplace

**Data:** 2026-02-19
**Escopo:** Toda área pública do Marketplace (Homepage, Explorar Produtos, Explorar Lojas, Loja do Vendedor, Detalhes do Produto, Blog)
**Breakpoints padrão adotados:**
- `xs`: ≤360px (iPhone SE, Android pequeno)
- `sm`: ≤480px (mobile médio)
- `md`: ≤768px (mobile grande / landscape)
- `lg`: ≤1024px (tablet)
- `xl`: ≥1280px (desktop)
- `2xl`: ≥1920px (Full HD+)

---

## 1. Diagnóstico Atual

### O que já funciona bem ✅
| Componente | Status |
|---|---|
| Header — Hamburger menu (≤1024px) | ✅ Implementado |
| Header — Drawer lateral com ações do usuário | ✅ Implementado |
| CartDrawer — Responsive com safe-area | ✅ Implementado |
| ProductCards Carousel — 4→3→2 colunas | ✅ Implementado |
| ProductDetailsPage — 2-col→1-col em 992px | ✅ Implementado |
| StickyCTABar — Aparece apenas em mobile | ✅ Implementado |
| ImageGallery — Thumbnails horizontais no mobile | ✅ Implementado |
| Blog — Grid 4→3→2→1 colunas | ✅ Implementado |
| ExploreProducts — Sidebar colapsável em mobile | ✅ Parcial (UX ruim, ver G2) |
| Banner — Alturas ajustadas por breakpoint | ✅ Implementado |

### Problemas Críticos Identificados ❌
| ID | Componente | Problema | Prioridade |
|---|---|---|---|
| P1 | Category Nav (Header) | Dropdowns hover-only — inacessível em touch | 🔴 Alta |
| P2 | ExploreProductsPage | Filtros inline acima dos produtos no mobile — UX terrível | 🔴 Alta |
| P3 | StorePage — Store Header | Logo 170×170px não stacking verticalmente em mobile | 🟡 Média |
| P4 | ProductDetailsPage | Sem `padding-bottom` mobile p/ StickyCTA não cobrir conteúdo | 🟡 Média |
| P5 | Marketplace Nav | Sem indicador visual de overflow horizontal (fade gradiente) | 🟡 Média |
| P6 | Banner CTAs | `position: absolute` com `left: 6rem` cria overlap em alguns tamanhos | 🟡 Média |
| P7 | BlogPostPage | Tabelas Markdown sem wrapper `overflow-x: auto` | 🟢 Baixa |
| P8 | ExploreStoresPage | Grid `minmax(320px, 1fr)` quebra em single-col muito cedo | 🟢 Baixa |
| P9 | MarketplaceNavigation | `font-size: 0.6875rem` em 320px — abaixo do mínimo legível | 🟡 Média |
| P10 | Footer | Sem arquivo CSS separado — responsividade não auditável | 🟢 Baixa |
| P11 | ExploreProductsPage | `sticky top: 2rem` na sidebar pode colidir com header fixo | 🟡 Média |

---

## 2. Grupos de Tasks

---

### 🔴 G1 — Category Navigation: Touch Support + Overflow Visual Indicator

**Problema detalhado:**
A navegação de categorias no Header usa eventos `onMouseEnter`/`onMouseLeave` para abrir submenus. Em dispositivos touch (iOS/Android), hover não existe — o usuário toca na categoria e navega direto para a página dela, **sem jamais ver as subcategorias**. Além disso, o `overflow-x: auto` da barra de navegação não tem indicador visual (fade gradiente) para mostrar que há mais itens além da viewport.

**Solução proposta (Senior UX):**
1. **Touch-to-toggle** em vez de hover: ao tocar em uma categoria com subcategorias, o primeiro tap abre o dropdown; o segundo tap navega para a categoria. Ou, alternativamente: em mobile, as categorias abrirão um **bottom sheet** com as subcategorias organizadas em grid.
2. **Fade gradient** nas bordas da barra de nav horizontal: `::after` com `linear-gradient(to right, transparent, white)` indicando scroll.
3. Considerar **scroll snap** suave na nav para melhorar a experiência de scroll lateral.

**Arquivos envolvidos:**
- `src/components/layout/Header/Header.tsx` — lógica do CategoryNavItem
- `src/components/layout/Header/Header.css` — estilos da nav e dropdown
- `src/pages/home/marketplace/Navigation.css` — dropdown styles

**Tasks:**
```
G1-T1: Adicionar suporte touch/click ao CategoryNavItem
        → Converter hover em toggle por click para o dropdown no Desktop também (mais seguro)
        → Em mobile (≤768px): tap na categoria com filhos abre bottom sheet com subcategorias
        → Bottom sheet usa o mesmo padrão do drawer (overlay + panel deslizante de baixo)

G1-T2: Indicador visual de overflow na nav horizontal
        → Adicionar wrapper .marketplace-nav-wrapper com position: relative
        → Pseudo-elemento ::after com fade gradient branco da direita
        → Desaparecer o fade quando scrollado até o fim (usar IntersectionObserver)

G1-T3: Melhorar acessibilidade do dropdown
        → Adicionar aria-expanded, aria-haspopup
        → Fechar dropdown com tecla Escape
        → Focus trap dentro do dropdown quando aberto por teclado
```

**Testes G1:**
- [ ] Abrir Chrome DevTools > Toggle device toolbar > iPhone 12 Pro
- [ ] Tocar em uma categoria com subcategorias: deve abrir bottom sheet (não navegar diretamente)
- [ ] Bottom sheet aparece com subcategorias organizadas
- [ ] Fechar bottom sheet e tocar novamente: deve abrir de novo
- [ ] Verificar que o fade gradiente aparece na nav quando há mais categorias fora da viewport
- [ ] Verificar que o fade desaparece ao scrollar até o fim das categorias
- [ ] Testar com teclado: Tab para categoria, Enter para abrir, Escape para fechar
- [ ] Testar no Safari iOS (comportamento de hover diferente)

---

### 🔴 G2 — ExploreProductsPage: Filter Drawer no Mobile

**Problema detalhado:**
Atualmente, em mobile, os filtros aparecem **acima** dos produtos em um painel colapsável. Mesmo colapsado, o usuário precisa scrollar além do header de filtros antes de ver qualquer produto. Isso é um padrão de UX ruim para e-commerce mobile — o usuário quer **ver produtos primeiro, filtrar depois**.

**Solução proposta (Senior UX):**
Adotar o padrão **"Filter Button → Full-Screen/Bottom Sheet Drawer"**:
1. Em mobile (≤768px): esconder completamente a sidebar de filtros
2. Mostrar uma barra flutuante/sticky com: `[Filtrar ▼]` (com badge de filtros ativos) + `[Ordenar ▼]`
3. Ao tocar em "Filtrar": abre um bottom sheet que ocupa 90% da tela com todos os filtros + botão "Aplicar Filtros (X produtos)" no rodapé
4. O ProductSort e ProductFilters existem separados — basta orquestrar a exibição

**Arquivos envolvidos:**
- `src/pages/product/ExploreProductsPage.tsx` — layout principal
- `src/pages/product/ExploreProductsPage.css` — layout CSS
- `src/components/product/ProductFilters.tsx` — componente de filtros
- `src/components/product/ProductFilters.css` — estilos dos filtros
- `src/components/product/ProductSort.tsx` — ordenação

**Tasks:**
```
G2-T1: Criar componente MobileFilterDrawer
        → Bottom sheet animado (slide de baixo) com overlay
        → Recebe os mesmos props do ProductFilters
        → Header do drawer: "Filtros" + botão Fechar (X)
        → Footer fixo: botão "Ver X resultados" + "Limpar tudo"
        → Mesmo ProductFilters renderizado dentro (sem duplicar lógica)

G2-T2: Criar barra "Filter/Sort" mobile sticky
        → Posicionada logo abaixo do breadcrumb/banner
        → Dois botões: [🔧 Filtrar] + [↕ Ordenar]
        → Badge no botão Filtrar mostrando nº de filtros ativos
        → ProductSort como dropdown inline ao tocar "Ordenar"

G2-T3: Condicional de renderização por breakpoint
        → Desktop/Tablet (>768px): sidebar fixa à esquerda (comportamento atual)
        → Mobile (≤768px): barra sticky + drawer
        → Usar CSS `display: none` / `display: flex` (já existe padrão no projeto)
        → Sem JS para detectar breakpoint: usar refs + ResizeObserver ou CSS-only

G2-T4: Animação e polish do drawer
        → Entrada: translateY(100%) → translateY(0) com ease-out 280ms
        → Saída: translateY(0) → translateY(100%) com ease-in 240ms
        → Body lock (overflow: hidden) enquanto drawer aberto
        → Fechar ao tocar overlay ou arrastar para baixo (swipe-to-dismiss opcional)
```

**Testes G2:**
- [ ] Em mobile (375px), a sidebar de filtros NÃO deve aparecer na página
- [ ] Botão "Filtrar" deve estar visível logo após o banner/breadcrumb
- [ ] Ao tocar "Filtrar", bottom sheet deve deslizar de baixo
- [ ] Filtros dentro do drawer devem funcionar normalmente
- [ ] Badge no botão mostra número correto de filtros ativos
- [ ] Botão "Ver X resultados" exibe contagem atualizada
- [ ] Ao tocar "Ver X resultados", drawer fecha e produtos são filtrados
- [ ] Limpar filtros no drawer: badge reseta, produtos voltam ao estado inicial
- [ ] Em tablet (768px-1024px), sidebar ainda aparece lateralmente ✓
- [ ] Testar scroll dentro do drawer quando filtros são muitos

---

### 🟡 G3 — StorePage Pública: Layout do Header da Loja

**Problema detalhado:**
O header da loja pública exibe logo (170×170px) + detalhes em `flex-direction: row`. Em mobile (≤375px), o logo ocupa ~45% da largura, deixando apenas ~55% para nome + avaliação + bio. Em mobile estreito, o nome da loja pode ser cortado e a bio truncada sem legibilidade.

**Além disso:**
O layout `store-info-section .container` em desktop usa `flex-direction: row` (info + search/sort side by side), que em `768px` muda para `column`. Mas o `store-info-content` (logo + detalhes) permanece em row, apenas com logo menor.

**Solução proposta:**
1. Em mobile (≤640px): stack vertical — logo centralizado acima, store name + rating + bio abaixo centralizados
2. Logo reduzido para 100×100px em mobile, com cantos arredondados menores
3. Bio com máximo 3 linhas em mobile (expansível com "Ver mais")

**Arquivos envolvidos:**
- `src/pages/store/StorePage.css`
- `src/pages/store/StorePage.tsx`

**Tasks:**
```
G3-T1: Reorganizar store-info-content em mobile (≤640px)
        → flex-direction: column com align-items: center
        → Logo fica centralizado no topo
        → Nome, rating, badges, bio centralizados abaixo

G3-T2: Ajustar tamanho do logo em mobile
        → ≤640px: width/height: 100px, border-radius: 16px
        → ≤480px: width/height: 80px, border-radius: 12px

G3-T3: Melhorar barra de busca/sort na StorePage mobile
        → Em mobile, a barra de busca full-width + sort abaixo
        → Ou botão "Filtrar" + "Ordenar" semelhante ao G2

G3-T4: Review seções de produtos da loja em mobile
        → section-products: auto-fill minmax(220px) pode criar 1 coluna muito cedo
        → ≤480px: usar 2 colunas explícitas (igual ao ExploreProductsPage)
```

**Testes G3:**
- [ ] Abrir uma loja em 375px: logo deve estar centralizado acima, nome abaixo
- [ ] Nome da loja não deve ser cortado
- [ ] Bio deve mostrar 3 linhas com "Ver mais" se necessário
- [ ] Rating e badges devem ser legíveis
- [ ] Barra de busca full-width em mobile
- [ ] Produtos da loja em 2 colunas em mobile (≤480px)
- [ ] Verificar que o banner da loja tem altura correta em cada breakpoint

---

### 🟡 G4 — ProductDetailsPage: Mobile Polish

**Problema detalhado:**
1. O `StickyCTABar` está `position: fixed; bottom: 0` mas a página não tem `padding-bottom` suficiente no mobile para evitar que ele cubra o último elemento visível (accordion de detalhes)
2. O `pricing-block` tem `min-width: 200px` que em telas muito pequenas (≤320px) pode forçar overflow horizontal
3. A `ImageGallery` em mobile: quando thumbnails são horizontais abaixo, o `main-image-wrapper` usa `calc(100% - 80px - 0.75rem)` apenas no desktop — no mobile isso some (flex-direction: column), ok. Mas o container pode ter altura insuficiente.
4. O `actions-group` com `flex` e gap de `1rem`: no mobile muito pequeno, os botões podem ficar pequenos demais

**Solução proposta:**
1. Adicionar `padding-bottom: 80px` ao `.product-info-section` quando StickyCTABar está visível (mobile)
2. Remover `min-width: 200px` do `.pricing-block` e usar `width: 100%` no mobile
3. Garantir que os botões de ação tenham mínimo 48px de altura (área de toque)

**Arquivos envolvidos:**
- `src/pages/product/ProductDetailsPage.css`
- `src/components/product/StickyCTABar/StickyCTABar.css`
- `src/components/product/ImageGallery/ImageGallery.css`

**Tasks:**
```
G4-T1: Corrigir padding-bottom na página em mobile
        → Adicionar ao .product-details-page em ≤767px:
          padding-bottom: 88px (altura do StickyCTABar + safe area)

G4-T2: Fix pricing-block min-width em mobile
        → ≤480px: min-width: auto
        → ≤360px: min-width: unset

G4-T3: Melhorar área de toque dos botões de ação
        → .btn-buy, .btn-add-cart: min-height: 52px (já têm 56px ✓)
        → .btn-wishlist: min-width: 52px, min-height: 52px (já têm 56px ✓)
        → Verificar espaçamento entre botões no actions-group

G4-T4: Review ImageGallery mobile
        → Verificar se imagem principal tem proporção correta (3/4) em mobile
        → Thumbnails horizontais: garantir que não tenham scroll sem indicador
        → Considerar swipe horizontal para navegar imagens no mobile
```

**Testes G4:**
- [ ] Em 375px, scroll até o fim da página: último elemento não deve estar atrás do StickyCTABar
- [ ] StickyCTABar deve ter espaço seguro no bottom (safe-area-inset-bottom)
- [ ] Pricing block não deve causar overflow horizontal em 320px
- [ ] Todos os botões de ação com área de toque ≥44×44px
- [ ] Galeria de imagens: tocar na imagem principal abre modal fullscreen ✓
- [ ] Accordion de detalhes do produto abre/fecha corretamente em mobile
- [ ] Botão "Guia de tamanhos" visível e clicável em mobile
- [ ] Modal de tabela de tamanhos abre corretamente, tabela com scroll horizontal ✓

---

### 🟡 G5 — Banner Marketplace: CTAs e Imagem de Fundo

**Problema detalhado:**
O banner tem dois tipos de conteúdo:
1. **Banner com texto**: `.banner-content` centralizado — funciona bem ✅
2. **Banner image-only** (ex: "Venda na Modify"): CTAs em `position: absolute; bottom: 4.5rem; left: 6rem`. Em mobile, o `left: 1.5rem` e `bottom: 1.5rem` ainda usa posicionamento absoluto que pode se sobrepor ao sujeito da imagem.

**O mais crítico**: O banner ocupa `min-height: 500px` em desktop, `400px` em 768px, `350px` em 480px. Em landscape mobile (667×375px por exemplo), o banner pode ocupar mais de 90% da viewport antes de qualquer produto ser visto.

**Solução proposta:**
1. Em landscape mobile, reduzir altura do banner para `250px`
2. Para banners image-only, considerar mover os CTAs para um overlay panel abaixo da imagem em mobile (não mais absoluto sobre a imagem)

**Arquivos envolvidos:**
- `src/pages/home/marketplace/Banners.css`
- `src/pages/home/MarketplacePage.tsx` (render dos banners)

**Tasks:**
```
G5-T1: Altura do banner em landscape mobile
        → @media (max-width: 768px) and (orientation: landscape):
          min-height: 250px !important
          .banner-carousel: min-height: 250px

G5-T2: Review CTAs do banner image-only em mobile
        → ≤480px: CTAs movem para bottom fixo com fundo semi-transparente
        → Ou simplificar: mostrar apenas 1 CTA primário em mobile

G5-T3: Review .banner-custom-content (Banner Peças Únicas)
        → Título 2.8rem→2rem→1.75rem→1.5rem — já implementado ✓
        → Verificar se logo abaixo do título está visível em 320px
```

**Testes G5:**
- [ ] Banner em 375px portrait: altura não deve ultrapassar 60vh
- [ ] Banner em 667×375px landscape: altura ≤250px
- [ ] CTAs do banner "Venda na Modify" visíveis e clicáveis em 375px
- [ ] Texto do banner legível (contraste) sobre a imagem de fundo
- [ ] Transição entre banners (slide) funciona suavemente em mobile
- [ ] Dots de navegação do banner com área de toque adequada (≥44px)

---

### 🟡 G6 — Homepage Marketplace: Seções de Produtos e Lojas

**Problema detalhado:**
A seção de lojas usa `grid-template-columns: repeat(auto-fill, minmax(320px, 1fr))`. Em mobile (375px), `minmax(320px, 1fr)` faz com que a grid tente criar colunas de no mínimo 320px — em telas de 375px isso resulta em **1 coluna de 375px**, o que está correto, mas o card de loja ocupa toda a largura, o que pode ser melhor aproveitado com 2 colunas compactas em tablets.

As seções de título (ex: "Novidades", "Mais Vendidos") têm o padrão `section-header` — verificar se título + botão "Ver todos" ficam alinhados corretamente em mobile.

**Arquivos envolvidos:**
- `src/pages/home/marketplace/Stores.css`
- `src/pages/home/marketplace/Header.css`
- `src/pages/home/marketplace/Sections.css`

**Tasks:**
```
G6-T1: Review section-header em mobile
        → Verificar alinhamento título + "Ver todos" em ≤480px
        → Título não deve quebrar em 2 linhas se possível
        → "Ver todos" deve ter área de toque adequada

G6-T2: Stores grid em tablet (768px-1024px)
        → Atualmente minmax(280px, 1fr) em 1024px e minmax(280px, 1fr) em 768px
        → Resultado: ~2 colunas em 768px, que é OK
        → Verificar se o store-card tem espaçamento correto no grid tablet

G6-T3: Review Explore section na homepage
        → A seção "Explorar Lojas" tem CTAs específicos — verificar em mobile
        → Link "Ver todas as lojas" deve ser clicável em mobile
```

**Testes G6:**
- [ ] Homepage em 375px: seções de produtos com 2 produtos por linha (carousel)
- [ ] Section header: título + "Ver todos" na mesma linha, sem overflow
- [ ] Seção de lojas: cards com altura e proporção corretas em mobile
- [ ] Carousel de produtos: setas aparecem dentro da área visível em mobile ✓
- [ ] Scroll horizontal do carousel funciona por touch (swipe)
- [ ] Seção de explorar lojas: botão CTA visível e clicável
- [ ] Testar homepage completa em 320px sem scroll horizontal indesejado

---

### 🟢 G7 — Blog: Polish Responsivo

**Problema detalhado:**
1. **Tabelas Markdown** em `BlogPostPage`: `.blog-body table` tem `width: 100%` mas sem wrapper `overflow-x: auto`. Em mobile, uma tabela larga causará scroll horizontal na página inteira.
2. **BlogCard** (componente): não foi auditado ainda — verificar se o card tem proporção correta em single-column (mobile ≤480px).

**Arquivos envolvidos:**
- `src/pages/blog/BlogPostPage.css`
- `src/pages/blog/BlogPostPage.tsx`
- `src/components/blog/BlogCard.tsx` e `BlogCard.css`

**Tasks:**
```
G7-T1: Wrapper overflow para tabelas Markdown
        → Em BlogPostPage.tsx, quando renderiza o markdown:
          Envolver tabelas em <div class="table-responsive">
        → Ou via CSS: .blog-body table { display: block; overflow-x: auto }
        → Solução CSS é mais simples e robusta

G7-T2: Audit do BlogCard em mobile
        → Verificar proporção da imagem (height: auto vs aspect-ratio)
        → Verificar texto truncado (título, resumo) em 1 coluna
        → Verificar área de toque (o card inteiro deve ser clicável)

G7-T3: BlogListPage — título "Blog" em mobile
        → .section-title: 2.5rem em desktop, deve ser ≤1.75rem em mobile
        → Verificar se já está ajustado (→ 2rem em 768px, OK)
        → Em ≤480px: considerar 1.5rem
```

**Testes G7:**
- [ ] Abrir post de blog com tabela em 375px: tabela deve ter scroll horizontal próprio, não a página
- [ ] Blog list em 375px: grid de 1 coluna com cards legíveis
- [ ] Blog card: imagem com proporção correta, texto não cortado
- [ ] Blog card clicável em área inteira (não só no título)
- [ ] Blog post: tipografia legível (`font-size: 1rem`, `line-height: 1.8`)
- [ ] Posts relacionados: 1 coluna em ≤768px ✓

---

### 🟡 G8 — MarketplaceNavigation: Font-size mínimo + Sticky Sidebar Fix

**Problema detalhado:**
1. O componente `MarketplaceNavigation` (separado do Header) usa `font-size: 0.6875rem` em 320px. Abaixo de `0.75rem` (12px) o texto fica ilegível. O padrão mínimo de legibilidade é 12px.
2. A sidebar de filtros em `ExploreProductsPage` usa `position: sticky; top: 2rem`. Com o header de ~90-100px de altura, o `top: 2rem` pode fazer a sidebar ficar parcialmente atrás do header em alguns casos de scroll. O correto é `top: calc(header-height + 1rem)` ou usar CSS variable.

**Arquivos envolvidos:**
- `src/components/marketplace/MarketplaceNavigation.css`
- `src/pages/product/ExploreProductsPage.css`

**Tasks:**
```
G8-T1: Corrigir font-size mínimo na MarketplaceNavigation
        → @media (max-width: 320px): font-size mínimo 0.75rem (não 0.6875rem)
        → Rever todos os breakpoints para garantir mínimo 0.75rem em textos de UI

G8-T2: Corrigir sticky top da sidebar de filtros
        → Usar top: 5.5rem (aproximado do header) ou CSS variable --header-height
        → Garantir que a sidebar nunca fique atrás do header
```

**Testes G8:**
- [ ] Em 320px, textos da navegação legíveis sem zoom
- [ ] Sidebar de filtros sticky: não fica atrás do header ao scrollar
- [ ] Sidebar sticky em desktop permanece visível durante scroll da lista de produtos

---

### 🟢 G9 — ExploreStoresPage: Grid e Layout

**Problema detalhado:**
A `ExploreStoresPage` não foi auditada em detalhe. Precisa de verificação de estrutura de grid e filtros, similar ao G2.

**Arquivos envolvidos:**
- `src/pages/store/ExploreStoresPage.css`
- `src/pages/store/ExploreStoresPage.tsx`

**Tasks:**
```
G9-T1: Audit completo da ExploreStoresPage
        → Verificar layout da página (header, filtros, grid)
        → Se tiver filtros sidebar: aplicar mesmo padrão do G2 (drawer em mobile)

G9-T2: Review store card no grid de exploração
        → Ajustar proporções se necessário
```

**Testes G9:**
- [ ] ExploreStoresPage em 375px: sem scroll horizontal
- [ ] Cards de loja com proporção correta em single column
- [ ] Filtros (se existirem) acessíveis em mobile

---

## 3. Ordem de Execução Recomendada

```
Sprint 1 (Alto Impacto, Usuário Final):
  G2 → G1 → G3

Sprint 2 (Product Detail + Homepage):
  G4 → G5 → G6

Sprint 3 (Lower Impact + Polish):
  G7 → G8 → G9
```

---

## 4. Padrões e Convenções a Seguir

### Padrão de Drawer/Bottom Sheet (reutilizar em G1 e G2)
```css
/* Overlay */
.drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 10002;
  animation: fadeIn 0.2s ease;
}

/* Drawer de baixo */
.bottom-drawer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  max-height: 90dvh;
  background: #fff;
  border-radius: 20px 20px 0 0;
  z-index: 10003;
  display: flex;
  flex-direction: column;
  animation: slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  padding-bottom: env(safe-area-inset-bottom, 0);
}

@keyframes slideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
```

### Padrão de "Handle" no Bottom Sheet (drag indicator)
```css
.bottom-drawer::before {
  content: '';
  display: block;
  width: 36px;
  height: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  margin: 12px auto 0;
  flex-shrink: 0;
}
```

### Área de Toque Mínima (WCAG 2.5.5)
```css
/* Todos os botões interativos: mínimo 44×44px */
button, a, [role="button"] {
  min-height: 44px;
  min-width: 44px;
}
```

### Fade Gradiente para Overflow Horizontal
```css
.scrollable-container {
  position: relative;
}
.scrollable-container::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 48px;
  background: linear-gradient(to right, transparent, white);
  pointer-events: none;
  z-index: 1;
}
```

---

## 5. Checklist de QA Final (por device)

### Devices de Teste Prioritários
| Device | Resolução | Prioridade |
|---|---|---|
| iPhone SE (3rd gen) | 375×667px | 🔴 Crítico |
| iPhone 14 Pro | 390×844px | 🔴 Crítico |
| Samsung Galaxy S23 | 360×780px | 🔴 Crítico |
| iPad (portrait) | 768×1024px | 🟡 Importante |
| iPad (landscape) | 1024×768px | 🟡 Importante |
| Desktop 1280px | 1280×800px | 🟡 Importante |
| iPhone landscape | 667×375px | 🟡 Importante |
| iPhone SE small | 320×568px | 🟢 Nice to have |

### Checklist por Página (após completar todos os grupos)
- [ ] **Header** — hamburger, drawer, nav categories (touch), search expand
- [ ] **Homepage** — banner, carrosséis, seção lojas, section headers
- [ ] **ExploreProducts** — filter drawer, product grid, sort, pagination
- [ ] **ExploreStores** — store grid, filtros
- [ ] **ProductDetails** — galeria, sticky CTA, accordions, table de tamanhos
- [ ] **StorePage** — banner, header loja, seções, produtos
- [ ] **Blog List** — grid de cards, paginação
- [ ] **Blog Post** — tipografia, tabelas, imagens, related posts
- [ ] **Cart Drawer** — itens, quantidades, checkout CTA
- [ ] **Checkout** — (escopo de outra área)

---

## 6. Notas de Implementação

1. **Não usar `!important` desnecessariamente** — O projeto já tem muitos `!important` por conflicts de especificidade. Preferir adicionar classes BEM ou aumentar especificidade via seletor pai.

2. **Mobile-first para código novo** — Toda nova CSS para responsividade deve começar mobile e usar `min-width` para escalar para desktop, não `max-width` para degradar.

3. **Usar `dvh` em vez de `vh` para modais/drawers** — `100dvh` respeita a barra de endereço do iOS/Chrome mobile. O projeto já usa isso no CartDrawer (`max-height: 100dvh`).

4. **Usar `env(safe-area-inset-*)` para iOS notch/island** — O CartDrawer já usa este padrão. Replicar para o StickyCTABar e bottom drawers.

5. **Não reduzir `font-size` abaixo de `0.75rem` (12px)** — Abaixo disso, iOS força zoom automático nos inputs. Usar `16px` mínimo em inputs para evitar zoom.

6. **Testar com `pointer: coarse` media query** — `@media (pointer: coarse)` identifica touch devices. Pode ser usado para aumentar áreas de toque sem afetar desktop.
