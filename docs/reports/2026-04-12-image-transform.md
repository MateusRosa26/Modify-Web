# Report: Supabase Image Transform

**Branch:** `perf/image-transform`
**Data:** 2026-04-12
**Complexidade:** medium

## O que foi feito
- Criada utility `src/utils/image-transform.ts` com `getOptimizedImageUrl()` e presets `IMAGE_SIZES`
- Aplicada transformação em ProductCard, StoreCard, SellerBannerCarousel e ImageGallery
- Aplicada transformação em ExploreStoresPage (renderiza imagens de loja e produtos inline)
- Imagens agora servidas em WebP redimensionadas (~15MB → ~1-2MB estimated)

## Arquivos alterados
- `src/utils/image-transform.ts` (novo)
- `src/components/marketplace/Cards/ProductCard.tsx`
- `src/components/marketplace/Cards/StoreCard.tsx`
- `src/components/marketplace/SellerBannerCarousel.tsx`
- `src/components/product/ImageGallery/ImageGallery.tsx`
- `src/pages/store/ExploreStoresPage.tsx`

## Como testar no site
1. Abrir homepage, inspecionar imagens no DevTools > Network
2. URLs das imagens devem conter `/render/image/` e params `?width=...&format=webp`
3. Tamanho das imagens deve ser drasticamente menor
4. Qualidade visual deve se manter aceitável
5. Na página de produto, zoom fullscreen deve carregar imagem original (alta resolução)

## Notas
- Fullscreen modal usa URL original para permitir zoom de qualidade
- Imagens não-Supabase passam pela função sem modificação
