# ProductCard CSS Co-localization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extrair todos os estilos de componente do `ProductCard` de `Products.css` (carregado apenas pelo `MarketplacePage`) para um `ProductCard.css` co-localizado com o componente, garantindo que os estilos estejam disponíveis em toda página que usa o card — independente de navegação prévia.

**Architecture:** O `ProductCard.tsx` importará seu próprio `ProductCard.css`. O Vite incluirá esses estilos em cada chunk de página que usa o componente (StorePage, WishlistPage, ExploreProductsPage, etc.). `Products.css` fica apenas com estilos de layout de grade, carrossel e skeletons. Overrides página-específicos (`StorePage.css`) permanecem onde estão, mas só tocam em propriedades que diferem do padrão do componente.

**Tech Stack:** CSS puro, Vite (code-split por chunk), React 19

---

## Mapeamento de Arquivos

| Arquivo | Ação | Responsabilidade após refatoração |
|---|---|---|
| `src/components/marketplace/Cards/ProductCard.css` | **CRIAR** | Todos os estilos do card: imagem, info, preços, cores, favorite button, responsive |
| `src/components/marketplace/Cards/ProductCard.tsx` | **MODIFICAR** | Adicionar `import './ProductCard.css'` |
| `src/pages/home/marketplace/Products.css` | **MODIFICAR** | Apenas: grid/grade, carrossel, setas, skeletons, hover do seller-link scoped em `.marketplace-page` |
| `src/pages/store/StorePage.css` | **VERIFICAR** | Apenas overrides página: sem hover transform, cor do seller-link no hover |

---

## Task 1: Criar `ProductCard.css`

**Files:**
- Create: `src/components/marketplace/Cards/ProductCard.css`

- [ ] **Step 1: Criar o arquivo com todos os estilos do componente**

Conteúdo completo de `ProductCard.css`:

```css
/* ==========================================
   PRODUCT CARD — estilos do componente
   Importado diretamente por ProductCard.tsx
   para garantir disponibilidade em qualquer
   página que use o card.
   ========================================== */

/* Card container */
.product-card-marketplace {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  background: transparent;
  border-radius: 0;
  overflow: visible;
  cursor: pointer;
  transition: transform 0.2s ease;
  scroll-snap-align: start;
  box-shadow: none;
  display: flex;
  flex-direction: column;
  height: 100%;
  text-decoration: none;
  color: inherit;
}

.product-card-marketplace:hover {
  transform: translateY(-2px);
  text-decoration: none;
}

/* Image wrapper */
.product-card-marketplace .product-image-wrapper {
  position: relative;
  width: 100%;
  padding-top: 130%;
  background: #f5f5f5;
  overflow: hidden;
  border-radius: 0;
  margin-bottom: 0.75rem;
}

/* Favorite button */
.favorite-button {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
  transition: all 0.2s ease;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.favorite-button:hover {
  transform: scale(1.1);
  background: #fff;
}

.favorite-button.active {
  color: #e31b23;
}

.favorite-button svg {
  transition: transform 0.2s ease;
}

.favorite-button:active svg {
  transform: scale(0.8);
}

/* Product image */
.product-card-marketplace .product-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100% !important;
  height: 100% !important;
  object-fit: cover;
  object-position: center;
  transition: transform 0.3s ease;
  background-color: #f5f5f5;
  border-radius: 0;
  display: block;
  min-width: 100%;
  min-height: 100%;
}

.product-card-marketplace:hover .product-image {
  transform: scale(1.05);
}

.product-card-marketplace .product-image-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 3rem;
  background: #f5f5f5;
  color: #9ca3af;
  border-radius: 0;
}

/* Discount badge */
.discount-badge {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  background-color: #fefefe;
  color: #e31b23;
  border: none;
  padding: 0.375rem 0.625rem;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  z-index: 1;
}

/* Info section */
.product-card-marketplace .product-info {
  padding: 0.25rem 0.5rem 0 6px;
  display: flex;
  flex-direction: column;
  gap: 0;
  text-align: left;
}

.product-card-marketplace .product-info .product-seller,
.product-card-marketplace .product-info .product-name,
.product-card-marketplace .product-info .product-price {
  text-align: left;
}

/* Product name */
.product-name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1a1a1a;
  margin: 0 0 0.15rem;
  padding: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.2;
  min-height: 1.2em;
  max-height: 2.4em;
  text-align: left;
}

/* Seller name */
.product-seller {
  font-size: 0.85rem;
  color: #6b7280;
  margin: 0 0 0.4rem;
  padding: 0;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-align: left;
  line-height: 1;
}

/* Seller link — base: aparência de texto puro */
.product-seller-link {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.15s ease, text-decoration 0.15s ease;
}

/* Price */
.product-card-marketplace .product-info .product-price {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: -0.1rem;
}

.price-current {
  font-size: 1.1rem;
  font-weight: 700;
  color: #1a1a1a;
}

.price-current.price-discounted {
  color: #15803d;
}

.price-original {
  font-size: 1.1rem;
  color: #9ca3af;
  text-decoration: line-through;
  margin-left: 0.5rem;
}

/* Color swatches */
.product-card-marketplace .product-info .product-color-options {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 0.15rem;
  flex-wrap: wrap;
}

.product-color-swatch {
  position: relative;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex-shrink: 0;
  border: none;
  padding: 0;
  margin: 0;
  cursor: pointer;
  display: block;
  appearance: none;
  -webkit-appearance: none;
  transition: opacity 0.15s ease, outline-color 0.15s ease;
  outline: 1.5px solid transparent;
  outline-offset: 0;
}

/* Expande área de toque para ~26px sem afetar o visual */
.product-color-swatch::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
}

.product-color-swatch:hover {
  opacity: 0.72;
}

.product-color-swatch.selected {
  opacity: 1;
  outline-color: #1a1a1a;
}

/* ==========================================
   RESPONSIVE
   ========================================== */

@media (max-width: 768px) {
  .product-name {
    font-size: 0.75rem;
    margin-bottom: 0.15rem;
  }

  .product-seller {
    font-size: 0.75rem;
    margin-bottom: 0.4rem;
  }

  .price-current {
    font-size: 1rem;
  }
}

@media (max-width: 480px) {
  .product-card-marketplace .product-info {
    padding: 0.25rem 0.75rem 0 0.75rem;
  }

  .product-name {
    font-size: 0.7rem;
    margin-bottom: 0.15rem;
  }

  .product-seller {
    margin-bottom: 0.4rem;
  }

  .price-current {
    font-size: 0.95rem;
  }
}

@media (max-width: 320px) {
  .product-name {
    font-size: 0.6875rem;
    max-height: 2.2em;
  }

  .product-seller {
    font-size: 0.6875rem;
  }

  .price-current {
    font-size: 0.9rem;
  }
}
```

- [ ] **Step 2: Confirmar que o arquivo foi criado com sucesso**

```bash
ls src/components/marketplace/Cards/
```

Esperado: `ProductCard.css  ProductCard.tsx`

---

## Task 2: Importar `ProductCard.css` no componente

**Files:**
- Modify: `src/components/marketplace/Cards/ProductCard.tsx` (linha 1, adicionar import)

- [ ] **Step 1: Adicionar import no topo do arquivo**

Em `ProductCard.tsx`, após os imports existentes (linha ~6), adicionar:

```tsx
import './ProductCard.css';
```

Posição correta — após os imports de biblioteca, antes do código do componente:

```tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '@utils/formatters';
import { useWishlist } from '@contexts/WishlistContext';
import { FiHeart } from 'react-icons/fi';
import { getColorHexByName, getColorDisplayName } from '@lib/colors';
import './ProductCard.css'; // ← adicionar aqui
```

---

## Task 3: Limpar `Products.css`

**Files:**
- Modify: `src/pages/home/marketplace/Products.css`

O arquivo deverá conter APENAS: grid de produtos, carrossel, setas do carrossel, skeleton loaders, e o hover do seller-link scoped ao `.marketplace-page`.

- [ ] **Step 1: Substituir o conteúdo do arquivo**

Manter apenas os blocos abaixo (remover tudo entre `/* Product Card */` e o bloco de skeletons, e remover as regras de card dentro dos @media queries):

```css
/* Marketplace Products */
.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1.75rem;
}

/* Products Carousel Wrapper */
.products-carousel-wrapper {
  position: relative;
  width: 100%;
  margin-top: 0;
  padding: 0;
  border: none;
  border-top: none;
  border-bottom: none;
  overflow: visible;
}

@media (max-width: 768px) {
  .products-carousel-wrapper::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    width: 40px;
    height: calc(100% - 1rem);
    background: linear-gradient(to left, rgba(255, 255, 255, 0.85), transparent);
    pointer-events: none;
    z-index: 1;
  }
}

.products-scroll {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: calc((100% - (0.75rem * 4)) / 5);
  gap: 0.75rem;
  overflow-x: auto;
  padding-bottom: 1rem;
  padding-left: 0;
  padding-right: 0;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
  scrollbar-width: none;
  -ms-overflow-style: none;
  border: none;
  border-top: none;
  border-bottom: none;
  width: 100%;
  grid-template-rows: 1fr;
}

.products-scroll::-webkit-scrollbar {
  display: none;
}

/* Carousel Arrows */
.carousel-arrow {
  position: absolute;
  top: 37.5%;
  transform: translateY(-50%);
  background: #ffffff;
  border: none;
  border-radius: 50%;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.05);
  transition: all 0.2s ease;
  color: #1a1a1a;
}

.carousel-arrow:hover {
  background: #e6a57e;
  color: white;
  box-shadow: 0 4px 16px rgba(230, 165, 126, 0.4);
  transform: translateY(-50%) scale(1.05);
}

.carousel-arrow:active {
  transform: translateY(-50%) scale(0.98);
  box-shadow: 0 2px 8px rgba(230, 165, 126, 0.3);
}

.carousel-arrow-left {
  left: -24px;
}

.carousel-arrow-right {
  right: -24px;
}

.carousel-arrow svg {
  width: 28px;
  height: 28px;
}

/* Seller link hover — específico do marketplace (sublinhado no hover) */
.marketplace-page .product-seller-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* Skeleton Loaders */
@keyframes skeleton-shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.skeleton-shimmer {
  background: linear-gradient(90deg, #f0f0f0 25%, #e4e4e4 50%, #f0f0f0 75%);
  background-size: 400% 100%;
  animation: skeleton-shimmer 1.4s ease infinite;
}

.product-skeleton-card {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  scroll-snap-align: start;
}

.product-skeleton-image-wrapper {
  position: relative;
  width: 100%;
  padding-top: 130%;
  overflow: hidden;
}

.product-skeleton-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 0;
}

.product-skeleton-info {
  padding: 0.5rem 6px 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.skeleton-line {
  height: 11px;
  border-radius: 4px;
}

.skeleton-line-name { width: 85%; }
.skeleton-line-seller { width: 55%; height: 9px; }
.skeleton-line-price { width: 40%; height: 14px; }

/* Responsive */
@media (max-width: 1024px) {
  .products-scroll {
    grid-auto-columns: calc((100% - (0.625rem * 2)) / 3);
    gap: 0.625rem;
  }

  .carousel-arrow-left { left: 0; }
  .carousel-arrow-right { right: 0; }
}

@media (max-width: 768px) {
  .products-scroll {
    grid-auto-columns: calc((100% - (0.5rem * 1)) / 2);
    gap: 0.5rem;
  }

  .products-grid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 1rem;
  }

  .carousel-arrow {
    width: 40px;
    height: 40px;
  }

  .carousel-arrow svg {
    width: 22px;
    height: 22px;
  }

  .carousel-arrow-left { left: 0.5rem; }
  .carousel-arrow-right { right: 0.5rem; }
}

@media (max-width: 480px) {
  .products-scroll {
    grid-auto-columns: calc((100% - (0.375rem * 1)) / 2);
    gap: 0.375rem;
  }

  .products-grid {
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 0.75rem;
  }

  .carousel-arrow {
    width: 36px;
    height: 36px;
  }

  .carousel-arrow svg {
    width: 20px;
    height: 20px;
  }

  .carousel-arrow-left { left: 0.375rem; }
  .carousel-arrow-right { right: 0.375rem; }
}

@media (max-width: 320px) {
  .products-scroll {
    grid-auto-columns: calc((100% - (0.25rem * 1)) / 2);
    gap: 0.25rem;
  }

  .products-grid {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .carousel-arrow {
    width: 32px;
    height: 32px;
  }

  .carousel-arrow svg {
    width: 18px;
    height: 18px;
  }

  .carousel-arrow-left { left: 0.25rem; }
  .carousel-arrow-right { right: 0.25rem; }
}
```

---

## Task 4: Verificar `StorePage.css`

**Files:**
- Verify: `src/pages/store/StorePage.css` (seção PRODUCT CARD OVERRIDES, ~linha 1316)

- [ ] **Step 1: Confirmar que os overrides página-específicos estão corretos**

O bloco deve conter APENAS:

```css
/* ==========================================
   PRODUCT CARD OVERRIDES
   ========================================== */

/* Hover dos cards desativado nas seções da loja */
.store-section .product-card-marketplace:hover {
  transform: none;
  box-shadow: none;
}

/* Link do vendedor: redireciona para a loja */
.store-section .product-seller-link {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.store-section .product-card-marketplace .product-info .product-seller-link:hover {
  text-decoration: none;
  color: #e6a57e;
}
```

Se houver qualquer outro override de swatch, imagem ou tipografia, remover.

---

## Task 5: Build de verificação

- [ ] **Step 1: Rodar o build**

```bash
npm run build
```

Esperado: sem erros de TypeScript ou Vite.

- [ ] **Step 2: Rodar lint**

```bash
npm run lint
```

Esperado: sem erros de lint.

- [ ] **Step 3: Commit**

```bash
git add src/components/marketplace/Cards/ProductCard.css \
        src/components/marketplace/Cards/ProductCard.tsx \
        src/pages/home/marketplace/Products.css \
        src/pages/store/StorePage.css
git commit -m "refactor(product-card): co-localizar estilos do card com o componente

Move todos os estilos visuais do ProductCard de Products.css para
ProductCard.css importado diretamente pelo componente. Garante que
cores, tipografia e swatches sejam consistentes em todas as páginas
(StorePage, WishlistPage, ExploreProductsPage, RecommendationStrip)
independente de qual página foi visitada anteriormente."
```
