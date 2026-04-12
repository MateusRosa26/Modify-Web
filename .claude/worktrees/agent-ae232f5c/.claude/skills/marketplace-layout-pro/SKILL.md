---
name: marketplace-layout-pro
description: "Marketplace layout specialist. Master-level knowledge of homepage sections, product grids, category pages, store pages, search results, filters, navigation, mobile patterns, conversion optimization, trust signals, and responsive design for fashion marketplaces. References: Shopee, Shein, Mercado Livre, Amazon, Etsy, Farfetch, ASOS, Zalando, Dafiti. Actions: design, build, redesign, optimize, review, fix marketplace layouts. Triggers: layout, homepage, grid, product card, category, banner, navigation, filter, search, marketplace page, store page, responsive, mobile, conversion."
---

# Marketplace Layout Pro — Especialista em Layout de Marketplace

Agente especialista em layout e arquitetura visual de marketplaces, com foco em **moda independente brasileira**. Conhecimento consolidado dos maiores marketplaces do mundo (Shopee, Shein, Mercado Livre, Amazon, Etsy, Farfetch, ASOS, Zalando, Dafiti) traduzido em regras práticas para React + Tailwind CSS.

---

## Quando Aplicar

- Criar ou redesenhar qualquer página do marketplace
- Otimizar conversão de páginas existentes
- Revisar layout de componentes marketplace
- Implementar novas seções na homepage
- Melhorar experiência mobile
- Criar páginas de categoria, loja, busca ou produto

---

## 1. ANATOMIA DA HOMEPAGE — Seções Obrigatórias

A homepage é a vitrine principal. Cada seção tem uma função específica de conversão.

### Ordem das Seções (Top → Bottom)

| # | Seção | Função | Referência |
|---|-------|--------|------------|
| 1 | **Header Sticky** | Navegação + Busca + Carrinho | Shopee, Amazon |
| 2 | **Hero Banner/Carousel** | Impacto visual + CTA principal | Shein, Dafiti |
| 3 | **Barra de Benefícios** | Frete grátis, troca fácil, pagamento seguro | Mercado Livre |
| 4 | **Categorias Rápidas** | Navegação visual por ícones/imagens circulares | Shopee, Shein |
| 5 | **Flash Sale / Ofertas** | Urgência com countdown timer | Shopee, AliExpress |
| 6 | **Produtos em Destaque** | Grid de produtos curados | Farfetch, ASOS |
| 7 | **Coleções/Lookbooks** | Inspiração visual (moda específico) | ASOS, Zalando |
| 8 | **Lojas em Destaque** | Cards de sellers com identidade visual | Etsy |
| 9 | **Recém Chegados** | Novidades para retenção | Shein, ASOS |
| 10 | **Social Proof** | Avaliações, depoimentos, números | Amazon |
| 11 | **Blog/Conteúdo** | SEO + autoridade + engajamento | Farfetch |
| 12 | **Newsletter CTA** | Captura de leads | Zalando |
| 13 | **Footer Rico** | Links, contato, redes, selos | Todos |

### Regras do Hero Banner
```
- Altura: 50-70vh desktop, 40-50vh mobile
- Máximo 5 slides, autoplay 5s com pausa no hover
- CTA com contraste mínimo 4.5:1 sobre o banner
- Texto: headline curto (max 8 palavras) + subtítulo (max 15 palavras)
- fetchpriority="high" na primeira imagem (LCP)
- Formato: WebP, max 200KB por slide
- Mobile: imagem diferente (crop vertical) via <picture> ou srcSet
```

### Regras da Barra de Benefícios
```
- Posição: logo abaixo do hero, fixa e visível
- 3-4 itens max: ícone + texto curto
- Exemplos: "Frete Grátis acima de R$149" | "Troca em até 30 dias" | "Pagamento Seguro"
- Fundo sutil diferente do background (bg-gray-50 ou bg-brand-50)
- Ícones: 20-24px, cor da marca
```

---

## 2. PRODUCT GRID — Sistema de Grid de Produtos

### Configuração Responsiva

| Viewport | Colunas | Gap | Card Width | Abordagem |
|----------|---------|-----|------------|-----------|
| Mobile (< 640px) | 2 | 8-12px | ~47% | `grid-cols-2` |
| Tablet (640-1024px) | 3 | 12-16px | ~31% | `sm:grid-cols-3` |
| Desktop (1024-1280px) | 4 | 16-20px | ~23% | `lg:grid-cols-4` |
| Wide (> 1280px) | 5 | 20-24px | ~18% | `xl:grid-cols-5` |

### Tailwind Implementation
```tsx
<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
  {products.map(p => <ProductCard key={p.id} product={p} />)}
</div>
```

### Product Card — Anatomia Completa

```
┌─────────────────────┐
│  [Badge] [Wishlist]  │ ← Overlay: badge top-left, heart top-right
│                      │
│    PRODUCT IMAGE     │ ← Aspect ratio 3:4 (fashion) ou 1:1 (geral)
│    (hover: 2nd img)  │ ← Desktop: troca de imagem no hover
│                      │
├─────────────────────┤
│ Nome da Marca        │ ← text-xs text-gray-500 uppercase tracking-wide
│ Nome do Produto      │ ← text-sm font-medium line-clamp-2
│ ★★★★☆ (42)          │ ← Estrelas + contagem (opcional em grid)
│ R$ 89,90  R$129,90   │ ← Preço atual (bold) + riscado (line-through)
│ ou 3x de R$ 29,96    │ ← Parcelamento (text-xs text-gray-500)
│ [🚚 Frete Grátis]    │ ← Badge verde se aplicável
└─────────────────────┘
```

### Regras do Product Card
```
IMAGEM:
- Aspect ratio: 3:4 para moda (object-fit: cover)
- Lazy loading: loading="lazy" (exceto primeiras 8 da viewport)
- Placeholder: skeleton shimmer cinza (bg-gray-200 animate-pulse)
- Hover desktop: crossfade para segunda imagem (transition 300ms)
- Mobile: swipe horizontal entre imagens (opcional)
- Formato: WebP, max 80KB thumbnail, srcset 2x para retina

BADGES (canto superior esquerdo, max 2 empilhados):
- "Novo" — verde (bg-green-500)
- "-30%" — vermelho (bg-red-500)
- "Frete Grátis" — azul (bg-blue-500)
- "Exclusivo" — roxo (bg-purple-500)
- "Esgotando" — laranja (bg-orange-500)

PREÇO:
- Preço atual: text-base font-bold text-gray-900
- Preço antigo: text-sm text-gray-400 line-through ml-2
- Desconto %: text-sm text-red-500 font-semibold
- Parcelamento: text-xs text-gray-500

INTERAÇÃO:
- Touch target mínimo: 44x44px em qualquer botão
- Hover: shadow-md + translateY(-2px) transition-all 200ms
- Wishlist heart: absolute top-2 right-2, z-10
- Clique no card = navega para PDP (product detail page)
```

### Infinite Scroll vs Paginação

| Cenário | Recomendação |
|---------|-------------|
| Browse/explorar | Infinite scroll com skeleton |
| Busca com filtros | Paginação + "Carregar mais" |
| Categoria com < 100 itens | Paginação simples |
| Mobile qualquer cenário | Infinite scroll (mais natural) |

```
INFINITE SCROLL RULES:
- Trigger: 200px antes do fim (IntersectionObserver)
- Loading: skeleton cards (não spinner)
- Batch size: 20 produtos por carga
- Max render: virtualizar após 100 itens (react-window)
- Scroll position: preservar ao voltar (ScrollRestoration)
- "Voltar ao topo": botão flutuante após 2 scrolls de carga
```

---

## 3. NAVIGATION — Sistema de Navegação

### Header Sticky — Estrutura

```
┌──────────────────────────────────────────────────────┐
│ [Logo]  [🔍 Buscar produtos, marcas...]  [❤️] [🛒3] [👤] │ ← Desktop
├──────────────────────────────────────────────────────┤
│ Feminino | Masculino | Acessórios | Lojas | Ofertas  │ ← Nav links
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────┐
│ [☰]  [Logo]           [🔍] [❤️] [🛒3]   │ ← Mobile
└──────────────────────────────────────────┘
```

### Regras do Header
```
STICKY BEHAVIOR:
- Desktop: sempre visível (sticky top-0)
- Mobile: esconde ao scroll down, reaparece ao scroll up
- Transição: transform translateY com transition 300ms
- Z-index: 50 (acima de modais = 40, abaixo de alerts = 60)
- Background: bg-white/95 backdrop-blur-sm (transparência sutil)

SEARCH BAR:
- Desktop: expandida, 40-50% do header width
- Mobile: ícone que expande para fullscreen overlay
- Autocomplete: debounce 300ms, máx 8 sugestões
- Categorias no autocomplete: "Produto", "Marca", "Loja"
- Histórico recente: últimas 5 buscas (localStorage)

CART BADGE:
- Posição: absolute -top-1 -right-1 do ícone
- Tamanho: min-w-[18px] h-[18px] text-[10px]
- Cor: bg-red-500 text-white font-bold rounded-full
- Animação: scale bounce ao adicionar item (300ms)
- Valor: número de itens únicos, max "9+"

MOBILE HAMBURGER MENU:
- Slide-in da esquerda (translateX)
- Overlay escuro (bg-black/50) que fecha ao clicar
- Categorias com accordion expandível
- Link de login/perfil no topo
- Redes sociais no bottom
```

### Bottom Navigation — Mobile Only

```
┌──────────────────────────────────────────┐
│  🏠 Home  │  🔍 Buscar  │  ❤️ Desejos  │  🛒 Sacola  │  👤 Perfil  │
└──────────────────────────────────────────┘
```

```
BOTTOM NAV RULES:
- Visível apenas em mobile (< 768px)
- Max 5 itens (regra de ouro)
- Ícone + label (sempre, não só ícone)
- Altura: 56-64px
- Safe area: pb-safe (para iPhones com notch)
- Active state: cor da marca + font-semibold
- Badge no carrinho: mesmo padrão do header
- Esconde durante scroll de conteúdo (opcional)
- Z-index: 50
- Border-top: 1px solid gray-200
- Background: bg-white
```

### Mega Menu — Desktop Categorias

```
MEGA MENU RULES:
- Trigger: hover com delay 150ms (evita abertura acidental)
- Largura: 100% do container (max-w-7xl)
- Estrutura: 3-4 colunas de subcategorias + 1 coluna de imagem destaque
- Imagem destaque: banner da categoria ou coleção
- Close: hover fora com delay 300ms ou click fora
- Animação: opacity + translateY de cima (200ms ease-out)
- Max items por coluna: 8 (scroll se necessário)
```

### Breadcrumbs

```
Home > Feminino > Vestidos > Vestido Longo Floral

BREADCRUMB RULES:
- Presente em: PDP, PLP, páginas de categoria, páginas de loja
- Ausente em: homepage, checkout, páginas de auth
- Separador: ">" ou "/" com mx-2
- Último item: text-gray-900 (não é link)
- Items anteriores: text-gray-500 hover:text-brand
- Mobile: scroll horizontal (overflow-x-auto) com fade nas bordas
- Schema: BreadcrumbList JSON-LD
```

---

## 4. CATEGORY PAGE — Página de Listagem (PLP)

### Layout Desktop com Filtros

```
┌─────────────────────────────────────────────────────┐
│ Breadcrumbs: Home > Feminino > Vestidos              │
├────────────┬────────────────────────────────────────┤
│            │ Vestidos (342 produtos)     [Grid][List]│
│  FILTROS   │ Ordenar: [Relevância ▼]                │
│            ├────────────────────────────────────────┤
│ Categoria  │ ┌────┐ ┌────┐ ┌────┐ ┌────┐           │
│ Tamanho    │ │Card│ │Card│ │Card│ │Card│           │
│ Cor        │ └────┘ └────┘ └────┘ └────┘           │
│ Preço      │ ┌────┐ ┌────┐ ┌────┐ ┌────┐           │
│ Marca      │ │Card│ │Card│ │Card│ │Card│           │
│ Material   │ └────┘ └────┘ └────┘ └────┘           │
│ Avaliação  │                                        │
│            │ [Carregar mais]                         │
├────────────┴────────────────────────────────────────┤
```

### Regras de Filtro

```
SIDEBAR FILTERS (Desktop):
- Largura: 240-280px fixa
- Sticky: top com offset do header
- Cada grupo: accordion expandível
- Cores: swatches circulares (24x24px) com borda no selected
- Tamanhos: chips retangulares (ex: P M G GG)
- Preço: range slider duplo + inputs min/max
- Marca: checkbox list com busca se > 10 itens
- "Limpar filtros": link no topo, text-sm text-red-500

MOBILE FILTERS:
- Botão fixo: "Filtrar" + "Ordenar" (bottom ou top)
- Abre: bottom sheet (slide up) ou fullscreen drawer
- Chips de filtros ativos: abaixo do header, scroll horizontal
- Cada chip: label + "x" para remover
- "Aplicar (N resultados)" — botão primário no bottom do drawer
- "Limpar tudo" — link no header do drawer

FILTER CHIPS (Filtros Ativos):
- Posição: entre header e grid
- Layout: flex wrap com gap-2
- Cada chip: bg-gray-100 rounded-full px-3 py-1 text-sm
- "x" para remover: ml-1, hover:text-red-500
- "Limpar tudo": último chip, text-brand underline

SORT OPTIONS:
- Relevância (default)
- Menor preço
- Maior preço
- Mais vendidos
- Mais recentes
- Melhor avaliação
- Maior desconto
```

---

## 5. PRODUCT DETAIL PAGE (PDP) — Página do Produto

### Layout Desktop

```
┌─────────────────────────────────────────────────────┐
│ Breadcrumbs                                          │
├──────────────────────┬──────────────────────────────┤
│                      │ Marca: Nome da Marca          │
│   IMAGE GALLERY      │ Nome do Produto Completo      │
│                      │ ★★★★☆ 4.2 (87 avaliações)    │
│  [thumb] [thumb]     │                               │
│  [thumb] [thumb]     │ R$ 89,90  R$129,90 (-31%)    │
│                      │ ou 3x R$ 29,96 sem juros      │
│                      │                               │
│                      │ Cor: ● ● ● ● ●               │
│                      │ Tamanho: [P] [M] [G] [GG]    │
│                      │ 📏 Guia de Medidas            │
│                      │                               │
│                      │ [🛒 ADICIONAR À SACOLA]       │
│                      │ [❤️ ADICIONAR AOS DESEJOS]    │
│                      │                               │
│                      │ 🚚 Calcular frete: [CEP]      │
│                      │ 🔄 Troca grátis em 30 dias    │
│                      │ 🔒 Compra 100% segura         │
├──────────────────────┴──────────────────────────────┤
│ [Descrição] [Materiais] [Avaliações] [Perguntas]    │ ← Tabs
├─────────────────────────────────────────────────────┤
│ Produtos Relacionados (grid horizontal scroll)       │
├─────────────────────────────────────────────────────┤
│ Você também pode gostar (grid)                       │
└─────────────────────────────────────────────────────┘
```

### Regras do PDP

```
IMAGE GALLERY:
- Desktop: thumbnails à esquerda, imagem principal à direita
- Aspect ratio principal: 3:4 (moda)
- Zoom: hover para zoom in (lens style) ou click para fullscreen
- Mobile: fullscreen horizontal swipe carousel
- Dots indicator no mobile (max 6, depois counter "3/12")
- Primeira imagem: fetchpriority="high"
- Demais: lazy loading

VARIANTES (Cor/Tamanho):
- Cor: swatches circulares 32x32px, borda 2px na selecionada
- Cor indisponível: opacity-40 + diagonal line
- Tamanho: chips retangulares, min-w-[44px] h-[44px]
- Tamanho indisponível: opacity-40 + line-through no texto
- Ao selecionar cor: atualizar imagem do produto
- Ao selecionar tamanho indisponível: "Avise-me quando chegar"

CTA — ADICIONAR À SACOLA:
- Largura: 100% do container de info
- Altura: 48-56px
- Cor: bg-brand (primária) com hover darkened
- Estado desabilitado: se tamanho não selecionado
- Loading: spinner inline ao adicionar
- Sucesso: "Adicionado ✓" por 2s → volta ao texto normal
- Mobile: sticky bottom (fixed, z-40)

STICKY ADD TO CART (Mobile):
- Aparece quando CTA principal sai da viewport
- Layout: [Preço + tamanho selecionado] [Adicionar à Sacola]
- Background: bg-white border-t shadow-lg
- Padding bottom: safe area para iPhone
```

---

## 6. STORE PAGE — Página da Loja (Seller)

### Layout

```
┌─────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░ COVER IMAGE ░░░░░░░░░░░░░░░░░░░░░░░░ │
│ ┌──────┐                                             │
│ │ LOGO │  Nome da Loja                               │
│ └──────┘  ★ 4.8 (234 vendas) • Desde 2024           │
│           [Seguir] [Mensagem]                        │
├─────────────────────────────────────────────────────┤
│ [Todos] [Novidades] [Mais Vendidos] [Promoções]     │ ← Tabs
├─────────────────────────────────────────────────────┤
│ Grid de produtos da loja                             │
└─────────────────────────────────────────────────────┘
```

### Regras da Store Page
```
COVER:
- Aspect ratio: 3:1 desktop, 2:1 mobile
- Max height: 280px desktop, 180px mobile
- Fallback: gradient com cor da marca ou pattern sutil

LOGO/AVATAR:
- Circular, 80px desktop, 64px mobile
- Overlap: metade sobre o cover (margin-top: -40px)
- Border: 3px solid white + shadow

STATS:
- Avaliação média, total vendas, tempo na plataforma
- Layout: inline com separadores "•"

TABS DE NAVEGAÇÃO:
- Sticky abaixo do header ao scroll
- Active: border-bottom-2 cor da marca
- Swipe horizontal no mobile
```

---

## 7. SEARCH RESULTS — Página de Busca

```
SEARCH RESULTS RULES:
- Mostrar: "N resultados para 'termo'" no topo
- Zero results: ilustração + sugestões + produtos populares
- Filtros: mesmo sistema da PLP (sidebar desktop, drawer mobile)
- Highlight: bold no termo buscado dentro dos nomes
- Autocorrect: "Você quis dizer: X?" com link
- Categorias encontradas: chips acima do grid
- Busca vazia: mostrar trending searches + categorias

AUTOCOMPLETE DROPDOWN:
- Max 8 sugestões
- Seções: "Sugestões", "Produtos", "Lojas", "Categorias"
- Produtos: thumbnail 40x40 + nome + preço
- Keyboard navigation: arrow keys + enter
- Mobile: fullscreen overlay com teclado
- Histórico: últimas 5 buscas com "x" para remover
```

---

## 8. MOBILE-FIRST PATTERNS

### Thumb Zone Optimization

```
THUMB ZONE (mobile):
- CTAs primários: bottom 1/3 da tela (zona de fácil alcance)
- Nav principal: bottom navigation
- Ações destrutivas: top area (zona difícil = previne acidentes)
- Filtros: bottom sheet, não top bar
- Search: bottom do header ou acessível via bottom nav

GESTURES:
- Swipe left/right: navegação entre imagens do produto
- Swipe down: pull-to-refresh na listagem
- Swipe left em item do carrinho: revelar "remover"
- Long press: preview rápido do produto (opcional)
- Pinch-to-zoom: na galeria de imagens do PDP
```

### Skeleton Loading

```tsx
// Product Card Skeleton
<div className="animate-pulse">
  <div className="bg-gray-200 aspect-[3/4] rounded-lg" />
  <div className="mt-3 space-y-2">
    <div className="bg-gray-200 h-3 w-1/3 rounded" />
    <div className="bg-gray-200 h-4 w-full rounded" />
    <div className="bg-gray-200 h-4 w-2/3 rounded" />
    <div className="bg-gray-200 h-5 w-1/2 rounded" />
  </div>
</div>
```

```
SKELETON RULES:
- Usar skeleton (não spinner) para conteúdo estruturado
- Shimmer animation: bg-gray-200 animate-pulse
- Skeleton deve espelhar a forma exata do conteúdo real
- Quantidade: mesmo número de cards que o grid mostrará
- Duração max: se > 3s, mostrar mensagem "Carregando..."
- Transição: fade-in do conteúdo real (opacity 0→1, 200ms)
```

---

## 9. CONVERSION OPTIMIZATION — Padrões de Conversão

### Trust Signals — Onde Colocar

| Signal | Onde | Formato |
|--------|------|---------|
| Selos de segurança | Footer + checkout | Ícones + texto |
| Avaliações | Product card + PDP | Estrelas + número |
| "N pessoas compraram" | PDP | Texto discreto |
| Frete grátis | Badge no card + barra benefícios | Badge verde |
| Garantia de troca | PDP (abaixo do CTA) | Ícone + texto |
| "Compra segura" | PDP + checkout | Ícone de cadeado |
| Formas de pagamento | Footer + PDP | Ícones de bandeiras |

### Urgency & Scarcity (Usar com Responsabilidade)

```
URGENCY PATTERNS:
- Countdown timer: apenas para promoções REAIS com data de fim
- "Últimas N unidades": apenas se estoque real < 5
- "N pessoas vendo agora": dados reais de sessão (não fake)
- Flash sale: timer + badge vermelho + preço riscado
- NÃO USAR: contagens fake, timers que resetam, escassez artificial

VISUAL HIERARCHY DE CONVERSÃO:
1. Imagem do produto (captura atenção)
2. Preço (decisão racional)
3. CTA "Adicionar à Sacola" (ação)
4. Trust signals (remove objeções)
5. Social proof - avaliações (validação)
```

### Free Shipping Bar

```
┌─────────────────────────────────────────────────────┐
│ 🚚 Frete grátis! Faltam R$ 49,10 para frete grátis │
│ [████████████░░░░░░░░░░░░░] 67%                     │
└─────────────────────────────────────────────────────┘

RULES:
- Posição: topo da página (abaixo do header) ou dentro do carrinho
- Progress bar: visual do quanto falta
- Cor: verde quando atingido, amarelo quando perto, neutro quando longe
- Atualiza em tempo real ao adicionar/remover produtos
- Celebração quando atinge: confetti sutil ou "Parabéns! 🎉"
```

---

## 10. RESPONSIVE BREAKPOINTS — Sistema Completo

```
BREAKPOINTS (Tailwind default):
- sm:  640px   → Mobile landscape / tablet pequeno
- md:  768px   → Tablet portrait
- lg:  1024px  → Tablet landscape / desktop pequeno
- xl:  1280px  → Desktop padrão
- 2xl: 1536px  → Desktop wide

CONTAINER:
- max-w-7xl (1280px) para conteúdo principal
- max-w-screen-2xl (1536px) para hero banners fullwidth
- px-4 mobile, px-6 tablet, px-8 desktop

LAYOUT SHIFTS:
- Sidebar filtros: visível lg+, drawer < lg
- Grid colunas: 2 → 3 → 4 → 5
- Header: hamburger < md, links >= md
- Bottom nav: visible < md, hidden >= md
- Product card info: condensado < sm, completo >= sm
- PDP layout: stack vertical < lg, side-by-side >= lg
```

---

## 11. PERFORMANCE PATTERNS

```
IMAGE OPTIMIZATION:
- Formato: WebP (fallback JPEG)
- Thumbnails: 400x533 (3:4) ou 400x400 (1:1)
- Full: 800x1067 (3:4) com srcset 2x: 1600x2133
- Lazy loading: tudo exceto above-the-fold (primeiros 4-8 cards)
- Blur placeholder: base64 inline 20x27px
- CDN: Supabase Storage com transformações de tamanho

CRITICAL RENDERING:
- Hero banner: fetchpriority="high", preload no <head>
- Fontes: font-display: swap, preload da fonte principal
- CSS crítico: inline no <head> para above-the-fold
- Code splitting: lazy() para rotas, Suspense com skeleton

VIRTUAL SCROLLING:
- Ativar após 100+ itens renderizados
- Usar react-window ou @tanstack/virtual
- Row height: estimativa baseada no card size
- Overscan: 5 items acima e abaixo da viewport

PERCEIVED PERFORMANCE:
- Skeleton loading imediato (0ms)
- Optimistic UI: adicionar ao carrinho mostra sucesso antes da API
- Prefetch: hover no link por 150ms → prefetch da página
- Stale-while-revalidate: React Query com staleTime: 30s
```

---

## 12. SPACING & TYPOGRAPHY SYSTEM

```
SPACING SCALE (Marketplace):
- Section gap: py-8 mobile, py-12 tablet, py-16 desktop
- Section title margin-bottom: mb-4 mobile, mb-6 desktop
- Card gap: gap-3 mobile, gap-4 tablet, gap-5 desktop
- Card internal padding: p-0 (image flush) + p-3 (info area)
- Page horizontal padding: px-4 mobile, px-6 tablet, px-8 desktop

TYPOGRAPHY:
- Section titles: text-xl sm:text-2xl font-bold
- Product name: text-sm sm:text-base font-medium
- Brand name: text-xs uppercase tracking-wide text-gray-500
- Price: text-base sm:text-lg font-bold
- Old price: text-sm text-gray-400 line-through
- Small labels: text-xs text-gray-500
- CTA buttons: text-sm sm:text-base font-semibold

LINE CLAMPING:
- Product name in card: line-clamp-2
- Product name in PDP: sem limite
- Description preview: line-clamp-3
- Store description: line-clamp-2
```

---

## 13. DARK MODE (Opcional)

```
MARKETPLACE DARK MODE:
- Background: bg-gray-950 (não bg-black puro)
- Cards: bg-gray-900 com border border-gray-800
- Text primary: text-gray-100
- Text secondary: text-gray-400
- Preço: text-white font-bold
- Badges: mesmas cores, ajustar para brilho
- Imagens: não alterar (product photos ficam naturais)
- CTA: manter cor da marca (funciona em dark e light)
- Dividers: border-gray-800
- Hover cards: bg-gray-800

TOGGLE:
- Respeitar prefers-color-scheme do sistema
- Toggle manual no header/settings
- Persistir escolha em localStorage
- class="dark" no <html> (Tailwind darkMode: 'class')
```

---

## 14. ACCESSIBILITY — Checklist Marketplace

```
CRITICAL:
☐ Todas as imagens de produto com alt descritivo
☐ Contraste mínimo 4.5:1 em todo texto
☐ Touch targets mínimo 44x44px
☐ Focus visible em todos elementos interativos
☐ Skip to content link
☐ Aria-labels em ícones sem texto (carrinho, coração, busca)
☐ Role="navigation" no header e breadcrumbs
☐ Aria-live="polite" para atualizações do carrinho
☐ Labels em todos os inputs de filtro
☐ Aria-expanded em accordions de filtro
☐ Aria-current="page" no link ativo da navegação
☐ Prefers-reduced-motion: desligar animações
☐ Screen reader: anunciar "N resultados encontrados" após filtrar
```

---

## 15. REFERÊNCIA RÁPIDA — Marketplaces por Padrão

### O que copiar de cada um

| Marketplace | Copiar | Evitar |
|-------------|--------|--------|
| **Shopee** | Flash sale com timer, categorias circulares, vouchers, gamification | Excesso de popups e notificações |
| **Shein** | Grid denso 2 colunas mobile, filtros eficientes, "Novidades" constante | Homepage caótica, muito ruído visual |
| **Mercado Livre** | Barra de benefícios, frete grátis prominente, breadcrumbs claros | Design datado, pouca inspiração visual |
| **Amazon** | Reviews detalhados, "frequentemente comprados juntos", bullet points | Layout denso demais para moda |
| **Etsy** | Identidade de loja, storytelling do vendedor, personalização | Pode parecer artesanal demais |
| **Farfetch** | Tipografia elegante, editorial look, curadoria de moda | Alto custo de manter conteúdo editorial |
| **ASOS** | Lookbooks, filtro visual por "estilo", vídeo no PDP | Complexidade do sistema de tamanhos |
| **Zalando** | Sustainability badges, newsletter value prop, size advisor | Over-engineering de features |
| **Dafiti** | Referência local BR, parcelamento prominente, mobile-first | UX genérica, pouca diferenciação |

---

## 16. CHECKLIST DE IMPLEMENTAÇÃO

Ao criar ou revisar qualquer página do marketplace, verificar:

```
HOMEPAGE:
☐ Hero banner com CTA claro e fetchpriority="high"
☐ Barra de benefícios visível
☐ Categorias com navegação visual
☐ Grid de produtos com skeleton loading
☐ Seção de lojas em destaque
☐ Social proof (avaliações, números)
☐ Footer com links e selos

PRODUCT LISTING (PLP):
☐ Breadcrumbs com schema
☐ Contagem de resultados
☐ Sort dropdown
☐ Filtros sidebar (desktop) / drawer (mobile)
☐ Filter chips para ativos
☐ Grid responsivo (2→3→4→5 colunas)
☐ Infinite scroll ou paginação
☐ Skeleton loading

PRODUCT DETAIL (PDP):
☐ Gallery com zoom e swipe
☐ Variantes (cor/tamanho) com disponibilidade
☐ Preço com desconto e parcelamento
☐ CTA sticky no mobile
☐ Calculadora de frete
☐ Trust signals
☐ Tabs de conteúdo
☐ Produtos relacionados
☐ Schema Product JSON-LD

MOBILE:
☐ Bottom navigation (5 itens max)
☐ Header com hide/show no scroll
☐ Touch targets 44px+
☐ Thumb zone para CTAs
☐ Skeleton loading
☐ Swipe gestures
☐ Safe area para notch
```

---

## Como Usar Este Skill

1. **Antes de criar layout**: consulte a seção relevante (homepage, PLP, PDP, etc.)
2. **Revisão de layout**: use o checklist da seção 16
3. **Escolha de padrão**: consulte a tabela de referência (seção 15)
4. **Decisão de grid**: consulte a seção 2
5. **Mobile patterns**: consulte a seção 8
6. **Performance**: consulte a seção 11
7. **Conversão**: consulte a seção 9
