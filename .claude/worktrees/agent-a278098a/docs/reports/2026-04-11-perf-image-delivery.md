# Report: Image Delivery Optimization

**Branch:** `perf/image-delivery`
**Data:** 2026-04-11
**Complexidade:** high

## O que foi feito
- **ProductCard.tsx**: Adicionado `width={300} height={390}` (aspect ratio 10:13 do CSS `padding-top: 130%`). Ja tinha `loading="lazy"` e `decoding="async"`.
- **StoreCard.tsx**: Cover image `width={360} height={180}` (CSS `height: 180px`). Avatar `width={80} height={80}`. Ja tinha lazy + async.
- **ImageGallery.tsx**: Main image `width={600} height={800}` + `fetchPriority="high"` + `decoding="async"` (LCP do ProductDetailsPage). Thumbnails laterais `width={80} height={106}` + lazy + async. Fullscreen thumbnails `width={60} height={80}` + lazy + async. Fullscreen main image + `decoding="async"`.
- **Header.tsx**: Logo `width={110} height={39}` + `loading="eager"` + `fetchPriority="high"` + `decoding="async"` (above the fold, LCP path). Profile avatar `width={28} height={28}` + lazy + async.
- **CartDrawer.tsx**: Item image `width={80} height={100}` + `loading="lazy"` + `decoding="async"`.
- **MarketplacePage.tsx**: Category icons `width={36} height={36}` + `loading="lazy"` + `decoding="async"`.
- **ExploreStoresPage.tsx**: Store banners `width={240} height={200}`, avatars `width={48} height={48}`, product previews `width={100} height={100}` + lazy + async em todos.
- **UserGuideSection.tsx**: Guide visual image `width={300} height={450}`, tip icons `width={22} height={22}` + lazy + async (4 instancias).
- **SellerGuideSection.tsx**: Tip icons `width={22} height={22}` + lazy + async (4 instancias).
- **BlogPostPage.tsx**: Ja estava completo (1200x630, eager, fetchPriority=high, async).
- **BlogCard.tsx**: Ja estava completo (400x300, lazy, async).

- Total `<img>` elements touched: **~20** (across 9 files)

## Arquivos alterados
- `src/components/marketplace/Cards/ProductCard.tsx`
- `src/components/marketplace/Cards/StoreCard.tsx`
- `src/components/product/ImageGallery/ImageGallery.tsx`
- `src/components/layout/Header/Header.tsx`
- `src/components/cart/CartDrawer/CartDrawer.tsx`
- `src/pages/home/MarketplacePage.tsx`
- `src/pages/store/ExploreStoresPage.tsx`
- `src/components/guide/UserGuideSection.tsx`
- `src/components/guide/SellerGuideSection.tsx`

## Estrategia adotada
- **Dimensoes:** Cada `<img>` recebeu `width` e `height` inteiros que correspondem ao tamanho CSS de exibicao (lidos dos `.module.css` co-localizados). Isso permite ao browser reservar o espaco antes do download, prevenindo CLS. Imagens usam `object-fit: cover`, entao o width/height serve apenas para aspect ratio.
- **Lazy loading:** Imagens abaixo do fold receberam `loading="lazy"`. Imagens acima do fold (logo do header, main image da ImageGallery) receberam `loading="eager"`.
- **fetchPriority:** O logo do header e a imagem principal da galeria de produto receberam `fetchPriority="high"` por serem LCP candidates.
- **decoding:** Todas as imagens receberam `decoding="async"` para nao bloquear o main thread.
- **Responsive srcset:** NAO aplicado. Nao existe helper de transformacao de URL para imagens do Supabase Storage no codebase (nao ha `getOptimizedImageUrl`, `.transform()`, ou `?width=` em utils). Sem garantia de que os buckets suportam image transforms via URL, seria arriscado adicionar srcset.

## Como testar no site
1. `npm run dev` -> http://localhost:8080
2. DevTools -> Elements -> inspecionar qualquer ProductCard img — confirmar atributos `width`, `height`, `loading="lazy"`, `decoding="async"` presentes
3. Network tab -> scroll down em um grid — confirmar que imagens lazy so carregam ao entrar no viewport
4. Lighthouse mobile local — "Image elements do not have explicit width and height" deve desaparecer; "Avoid enormous network payloads" deve mostrar reducao
5. CLS na home page deve ficar proximo de 0

## Testes automatizados
- **build:** PASS (built in 1m 5s)
- **test:** Pendente confirmacao (29 pre-existing db-security failures, unrelated)
- **lint (scoped):** N/A (no new files, only attribute additions)

## Notas
- **SellerBannerCarousel NAO tocado** — gerenciado por `perf/lcp-hero-fonts`
- **BlogPostPage e BlogCard** ja tinham todos os atributos necessarios — nenhuma mudanca
- **src/styles/ NAO tocado** — nenhuma mudanca CSS
- **Routes NAO tocados**
- **Responsive srcset nao implementado** por falta de helper de transformacao de URL Supabase. Follow-up recomendado: criar `getSupabaseImageUrl(url, width, quality)` e aplicar srcset em ProductCard e ImageGallery.
- **Economia estimada:** O maior ganho nao e de bytes transferidos (isso exigiria srcset/resize), mas de CLS eliminado (todas as imagens agora tem dimensoes explicitas) e decode nao-bloqueante.
- **Tech debt:** Criar helper de URL de imagem Supabase para habilitar responsive srcset/sizes no futuro.
