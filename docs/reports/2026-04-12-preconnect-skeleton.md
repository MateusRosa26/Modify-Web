# Report: Preconnect Supabase + Skeleton Composited Animations

**Branch:** `perf/preconnect-skeleton`
**Data:** 2026-04-12
**Complexidade:** low

## O que foi feito
- Adicionado preconnect para Supabase Storage origin (est. 300ms LCP savings)
- Corrigido skeleton shimmer animation para usar propriedades GPU-composited (transform ao invés de background-position-x)

## Arquivos alterados
- `index.html` — preconnect para `ubbihsxoyvkprmtaqile.supabase.co`
- `src/pages/home/marketplace/Products.css` — `.skeleton-shimmer` principal refatorado
- `src/pages/product/ProductDetailsPage.css` — `.skeleton-box` refatorado
- `src/pages/home/marketplace/SearchResults.css` — `.search-skeleton-card` refatorado
- `src/components/recommendations/ProductRecommendationStrip/ProductRecommendationStrip.module.css` — skeleton do strip refatorado

## Como testar no site
1. Abrir DevTools > Network > verificar que preconnect para ubbihsxoyvkprmtaqile.supabase.co aparece
2. Abrir DevTools > Performance > verificar que skeleton animations não aparecem como "non-composited"
3. Visualmente: shimmer deve parecer igual ao anterior

## Notas
- A técnica usada substitui `background-position` animado por um pseudo-elemento `::after` com `transform: translateX()`, que é GPU-composited
- Todas as 4 instâncias de skeleton-shimmer no codebase foram corrigidas (Products.css, ProductDetailsPage.css, SearchResults.css, ProductRecommendationStrip.module.css)
- Build de produção compilou sem erros
