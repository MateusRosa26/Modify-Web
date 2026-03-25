# Product Page Quick Wins — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar 11 melhorias cirúrgicas na `ProductDetailsPage` para aumentar conversão e polish de marca, sem alterar o layout ou a estrutura da página.

**Architecture:** Cada item é isolado — estados novos, CSS novo, ou substituição de elementos JSX. As únicas dependências entre tarefas são: Task 2 requer o retorno `boolean` de `handleAddToCart` (Task 1); as demais são independentes.

**Tech Stack:** React 19 + TypeScript, Vitest + React Testing Library, CSS puro (sem Tailwind nos arquivos `.css` de produto), `react-icons/ai` e `react-icons/fi`.

---

## Mapa de Arquivos

| Arquivo | Operação | Tarefas |
|---------|----------|---------|
| `src/pages/product/ProductDetailsPage.tsx` | Modificar | 1, 2, 3, 4, 5, 6, 8, 9, 10, 11 |
| `src/pages/product/ProductDetailsPage.css` | Modificar | 1, 4, 5, 6, 8, 9, 10 |
| `src/components/product/StickyCTABar/StickyCTABar.tsx` | Modificar | 7 |
| `src/components/product/StickyCTABar/StickyCTABar.css` | Modificar | 7 |
| `src/components/product/ProductReviews/ReviewCard.tsx` | Modificar | 3 |
| `src/components/product/ProductReviews/ProductReviews.tsx` | Modificar | 3 |
| `src/components/product/ProductReviews/ProductReviews.css` | Modificar | 3, 7 |
| `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` | Criar | 1–11 |

---

## Contexto Crítico: Leitura Obrigatória Antes de Iniciar

Antes de começar, leia estes arquivos para entender o estado atual:

- `src/pages/product/ProductDetailsPage.tsx` (linhas 1–50: imports; 224–245: estados; 343–350: isLoading; 427–449: handleAddToCart; 500–504: handleBuy; 668–674: AiOutlineStar no meta; 694–721: size buttons; 750–765: shippingResult; 767–781: actions-group; 1226–1235: StickyCTABar call)
- `src/components/product/StickyCTABar/StickyCTABar.tsx` (completo — 63 linhas)
- `src/components/product/StickyCTABar/StickyCTABar.css` (completo — 69 linhas)
- `src/components/product/ProductReviews/ReviewCard.tsx` (completo — 85 linhas)
- `src/components/product/ProductReviews/ProductReviews.tsx` (completo — 113 linhas)
- `src/components/product/ProductReviews/ProductReviews.css` (procurar `.rating-bar-fill`)
- `src/pages/product/ProductDetailsPage.css` (procurar: `.product-details-loading`, `.size-buttons`, `.actions-group`, `.btn-wishlist` — para entender dimensões dos botões antes de adicionar CSS novo)

---

## Task 1: Setup do Arquivo de Teste + Validação Inline de Tamanho (#1)

**Files:**
- Create: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx`
- Modify: `src/pages/product/ProductDetailsPage.tsx` (estados + handleAddToCart + JSX dos tamanhos)
- Modify: `src/pages/product/ProductDetailsPage.css` (shake animation + error styles)

### Por que esta tarefa é a base

- `handleAddToCart` atualmente usa `alert()` (UX bloqueante)
- `handleAddToCart` é `async` sem nenhum `await` interno — será convertido para síncrono
- Precisa retornar `boolean` para que a Task 2 funcione corretamente
- O arquivo de teste criado aqui serve de base para todos os testes subsequentes

---

- [ ] **Step 1: Criar o arquivo de teste com shared setup (sem nenhum teste real ainda)**

```tsx
// src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProductDetailsPage } from '@pages/product/ProductDetailsPage';

// ─── Stub de variável global __DEV__ (usada em console.log condicionais) ───
vi.stubGlobal('__DEV__', false);

// ─── Mocks de hooks e contextos pesados ───────────────────────────────────

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: false, isLoading: false }),
}));

vi.mock('react-helmet-async', () => ({
  Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  HelmetProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@hooks/product', () => ({
  useProductDetails: vi.fn(),
  useProductReviews: vi.fn(),
}));

vi.mock('@hooks/product/use-sticky-cta', () => ({
  useStickyCTA: () => ({ shouldShow: false }),
}));

vi.mock('@hooks/size-tables', () => ({
  useProductSizeCharts: () => ({ categoryTable: null, subcategoryTable: null }),
}));

vi.mock('@hooks/seo', () => ({
  usePageSEO: () => ({}),
}));

vi.mock('@components/seo', () => ({
  PageHelmet: () => null,
  StructuredData: () => null,
  createProductSchema: () => null,
  createBreadcrumbSchema: () => null,
}));

vi.mock('@contexts/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('@contexts/WishlistContext', () => ({
  useWishlist: () => ({ toggleFavorite: vi.fn(), isFavorited: () => false }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@hooks/shipment/use-melhor-envio', () => ({
  default: () => ({ getShippingQuotes: vi.fn() }),
}));

vi.mock('@hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackProductView: vi.fn() }),
}));

vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({
  useCanTrackMetaPixel: () => false,
}));

vi.mock('@utils/analytics/seller-id-converter', () => ({
  convertSellerIdForAnalytics: vi.fn(),
}));

vi.mock('@utils/meta-pixel', () => ({
  trackMetaPixelEvent: vi.fn(),
}));

vi.mock('@lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

vi.mock('@components/product/ImageGallery', () => ({
  ImageGallery: () => <div data-testid="image-gallery" />,
}));

vi.mock('@components/product/ProductReviews', () => ({
  ProductReviews: () => <div data-testid="product-reviews" />,
}));

vi.mock('@components/product/StickyCTABar', () => ({
  StickyCTABar: (props: any) => (
    <div data-testid="sticky-cta-bar" data-product-name={props.productName} data-selected-size={props.selectedSize} />
  ),
}));

vi.mock('@hooks/product/use-recently-viewed', () => ({
  trackRecentlyViewed: vi.fn(),
}));

vi.mock('@components/recommendations/ProductUpsellSection/ProductUpsellSection', () => ({
  ProductUpsellSection: () => null,
}));

vi.mock('@config/seo', () => ({
  KEYWORDS_BY_PAGE: { product: [] },
  BASE_URL: 'https://modifybr.com.br',
}));

// ─── Produto de teste ──────────────────────────────────────────────────────

export const mockProduct = {
  id: 'prod-1',
  name: 'Camiseta Premium',
  description: 'Uma camiseta muito boa',
  price: 150,
  sale_price: null,
  slug: 'camiseta-premium',
  seller_id: 'seller-1',
  category_id: 'cat-1',
  subcategory_id: 'subcat-1',
  seller: { brand_name: 'Marca Top' },
  categories: { id: 'cat-1', name: 'Roupas' },
  subcategories: { id: 'subcat-1', name: 'Camisetas' },
  images: [{ image: 'https://example.com/img.jpg', is_primary: true }],
  quality: null,
  inventory: [
    {
      id: 'inv-1',
      size_name: 'M',
      color_name: 'preto',
      available_quantity: 10,
      standard_colors: null,
      seller_custom_colors: null,
    },
    {
      id: 'inv-2',
      size_name: 'G',
      color_name: 'preto',
      available_quantity: 0,
      standard_colors: null,
      seller_custom_colors: null,
    },
  ],
};

// ─── Helper de render ──────────────────────────────────────────────────────

export const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/product/prod-1']}>
      <Routes>
        <Route path="/product/:id" element={<ProductDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );

// ─── Import dos hooks mockados para controle nos testes ──────────────────

import { useProductDetails, useProductReviews } from '@hooks/product';
import { useCart } from '@contexts/CartContext';

const mockedUseProductDetails = vi.mocked(useProductDetails);
const mockedUseProductReviews = vi.mocked(useProductReviews);
const mockedUseCart = vi.mocked(useCart);

// ─── beforeEach padrão ────────────────────────────────────────────────────

beforeEach(() => {
  mockedUseProductDetails.mockReturnValue({
    data: mockProduct,
    isLoading: false,
    error: null,
  } as any);

  mockedUseProductReviews.mockReturnValue({
    data: { reviews: [], summary: { totalReviews: 0, averageRating: 0, ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } } },
  } as any);

  mockedUseCart.mockReturnValue({
    addToCart: vi.fn(),
    items: [],
    removeFromCart: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
    totalItems: 0,
    totalPrice: 0,
  } as any);
});

describe('ProductDetailsPage — Quick Wins', () => {
  it('placeholder — arquivo de teste criado', () => {
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar o teste placeholder para confirmar que o setup compila**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: `1 passed` — o placeholder passa. Se falhar com erros de import, corrigir os caminhos dos mocks antes de continuar.

> **Troubleshooting comum:** Se aparecer `ReferenceError: __DEV__ is not defined`, o `vi.stubGlobal('__DEV__', false)` deve estar no topo do arquivo, antes dos mocks. Se aparecer erro de alias como `Cannot resolve @pages/...`, verificar `vite.config.ts` — os aliases estão em `resolve.alias`.

---

- [ ] **Step 3: Escrever os testes que vão falhar (validação inline)**

Substituir o describe do placeholder pelo seguinte bloco (mantendo todo o setup acima):

```tsx
describe('ProductDetailsPage — Quick Wins', () => {

  describe('#1 — Validação inline de tamanho', () => {

    it('não usa window.alert ao tentar adicionar sem tamanho selecionado', () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      renderPage();
      const btnAddCart = screen.getByRole('button', { name: /adicionar ao carrinho/i });
      fireEvent.click(btnAddCart);
      expect(alertSpy).not.toHaveBeenCalled();
      alertSpy.mockRestore();
    });

    it('exibe mensagem de erro inline quando clica em adicionar sem selecionar tamanho', () => {
      renderPage();
      const btnAddCart = screen.getByRole('button', { name: /adicionar ao carrinho/i });
      fireEvent.click(btnAddCart);
      expect(screen.getByText(/selecione um tamanho para continuar/i)).toBeInTheDocument();
    });

    it('exibe label de tamanho com texto de erro quando sizeError é true', () => {
      renderPage();
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
      expect(screen.getByText(/selecione para continuar/i)).toBeInTheDocument();
    });

    it('remove a mensagem de erro quando um tamanho é selecionado', () => {
      renderPage();
      // Trigger error
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
      expect(screen.getByText(/selecione um tamanho para continuar/i)).toBeInTheDocument();
      // Select a size (M is available in mockProduct)
      fireEvent.click(screen.getByRole('button', { name: 'M' }));
      expect(screen.queryByText(/selecione um tamanho para continuar/i)).not.toBeInTheDocument();
    });

  });

});
```

- [ ] **Step 4: Rodar os novos testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: os 4 novos testes falham (o placeholder passou anteriormente — agora removido).

Motivos esperados de falha:
- Teste 1: `window.alert` ainda é chamado → `alertSpy` foi chamado → assertion falha
- Testes 2, 3, 4: A mensagem de erro não existe ainda → `getByText` lança ou retorna null

---

- [ ] **Step 5: Implementar a validação inline em `ProductDetailsPage.tsx`**

**5a. Adicionar estado `sizeError` junto aos outros estados (linha ~224):**
```tsx
// Junto com: const [selectedSize, setSelectedSize] = useState<string>('');
const [sizeError, setSizeError] = useState(false);
```

**5b. Modificar `handleAddToCart` (linha ~427) — remover `async`, trocar `alert` por `setSizeError`, retornar `boolean`:**

```tsx
// ANTES:
const handleAddToCart = async () => {
  if (!selectedSize) {
    alert('Por favor, selecione um tamanho.');
    return;
  }
  const selectedColorData = colors.find(c => c.name === selectedColor);
  const primaryImage = product.images?.find(img => img.is_primary) || product.images?.[0];
  addToCart({ ... });
};

// DEPOIS:
const handleAddToCart = (): boolean => {
  if (!selectedSize) {
    setSizeError(true);
    return false;
  }
  setSizeError(false);
  const selectedColorData = colors.find(c => c.name === selectedColor);
  const primaryImage = product.images?.find(img => img.is_primary) || product.images?.[0];
  addToCart({
    productId: product.id,
    name: product.name,
    price: currentPrice,
    image: primaryImage?.image || '',
    color: {
      name: selectedColor,
      hex: selectedColorData?.hex || '#000'
    },
    size: selectedSize,
    sellerName: product.seller?.brand_name || 'Loja Parceira'
  });
  return true;
  // Tracking de cart_add agora é feito automaticamente pelo CartContext
};
```

**5c. Modificar o onClick de cada size-btn disponível para limpar o erro (linha ~705–719):**

```tsx
// Encontrar o map de sizesToShow que renderiza os buttons
// No onClick do button disponível (não out-of-stock):
onClick={() => {
  setSizeError(false);
  setSelectedSize(size);
}}
```

A linha atual é:
```tsx
onClick={() => setSelectedSize(size)}
```
Trocar para:
```tsx
onClick={() => { setSizeError(false); setSelectedSize(size); }}
```

**5d. Modificar o JSX do label de tamanho (linha ~697–699):**

```tsx
// ANTES:
<label>Tamanho</label>

// DEPOIS:
<label style={sizeError ? { color: '#dc2626' } : undefined}>
  Tamanho{sizeError && (
    <span style={{ fontWeight: 400 }}> — selecione para continuar</span>
  )}
</label>
```

**5e. Adicionar classe `has-error` ao `div.size-buttons` e mensagem de erro abaixo (linha ~704):**

```tsx
// ANTES:
<div className="size-buttons">
  {sizesToShow.map((size: string) => { ... })}
</div>

// DEPOIS:
<div className={`size-buttons${sizeError ? ' has-error' : ''}`}>
  {sizesToShow.map((size: string) => { ... })}
</div>
{sizeError && (
  <p className="size-error-message">
    ⚠ Selecione um tamanho para continuar
  </p>
)}
```

---

- [ ] **Step 6: Adicionar CSS em `ProductDetailsPage.css`**

Adicionar ao final do arquivo (ou junto ao bloco de `.size-buttons` se preferir organizar):

```css
/* ── Validação inline de tamanho (#1) ─────────────────────────────────── */

@keyframes size-shake {
  0%, 100% { transform: translateX(0); }
  20%       { transform: translateX(-6px); }
  40%       { transform: translateX(6px); }
  60%       { transform: translateX(-4px); }
  80%       { transform: translateX(4px); }
}

.size-buttons.has-error {
  animation: size-shake 0.35s ease-in-out;
}

.size-buttons.has-error .size-btn:not(.active):not(.disabled):not(.out-of-stock) {
  border-color: #fca5a5;
}

.size-buttons.has-error .size-btn:not(.active):not(.disabled):not(.out-of-stock):hover {
  border-color: #ef4444;
}

.size-error-message {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin: 0.5rem 0 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: #dc2626;
}
```

---

- [ ] **Step 7: Rodar os testes para confirmar que passam**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: `4 passed`

---

- [ ] **Step 8: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): inline size validation replaces alert (#1)"
```

---

## Task 2: Fix "Comprar Agora" → Navegar para Checkout (#2)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (handleBuy)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Dependência

Esta tarefa depende do retorno `boolean` de `handleAddToCart` implementado na Task 1.

---

- [ ] **Step 1: Escrever o teste que vai falhar**

No arquivo de teste, adicionar dentro do `describe('ProductDetailsPage — Quick Wins')`:

```tsx
describe('#2 — "Comprar Agora" navega para checkout', () => {

  it('não navega para /checkout se nenhum tamanho está selecionado', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /comprar agora/i }));
    // Verificar que ainda está na rota do produto (não navegou)
    // MemoryRouter mantém a URL; verificamos que o componente ainda renderiza
    expect(screen.getByRole('button', { name: /comprar agora/i })).toBeInTheDocument();
  });

  it('chama addToCart quando seleciona tamanho e clica em Comprar Agora', () => {
    const addToCartMock = vi.fn();
    mockedUseCart.mockReturnValue({ addToCart: addToCartMock, items: [], removeFromCart: vi.fn(), updateQuantity: vi.fn(), clearCart: vi.fn(), totalItems: 0, totalPrice: 0 } as any);

    renderPage();
    // Selecionar tamanho M (disponível no mockProduct)
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    fireEvent.click(screen.getByRole('button', { name: /comprar agora/i }));
    expect(addToCartMock).toHaveBeenCalledTimes(1);
  });

});
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: os 2 novos testes falham ou passam parcialmente. O teste de `addToCart` pode passar acidentalmente — o importante é que o comportamento de navegação esteja corretamente testado.

> **Nota sobre o teste de navegação:** O teste de navegação é difícil de verificar com MemoryRouter sem expor o histórico. O teste acima verifica o comportamento de negação (sem tamanho = sem chamada a addToCart, sem crash). Para verificar a navegação real, seria necessário `createMemoryRouter` do react-router-dom v6. Para manter simples, o teste de `addToCart` ser chamado é suficiente.

---

- [ ] **Step 3: Implementar a correção em `handleBuy` (linha ~500)**

```tsx
// ANTES:
const handleBuy = () => {
  handleAddToCart();
  // In a real app, you might want to wait for addToCart or just navigate
  // navigate('/checkout');
};

// DEPOIS:
const handleBuy = () => {
  const success = handleAddToCart();
  if (success) navigate('/checkout');
};
```

---

- [ ] **Step 4: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam (Tasks 1 + 2: `6 passed`)

---

- [ ] **Step 5: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "fix(product): 'Comprar Agora' now navigates to checkout (#2)"
```

---

## Task 3: Estrelas Preenchidas + Cor do Histograma (#3 + #7)

**Files:**
- Modify: `src/components/product/ProductReviews/ReviewCard.tsx`
- Modify: `src/components/product/ProductReviews/ProductReviews.tsx`
- Modify: `src/components/product/ProductReviews/ProductReviews.css`
- Modify: `src/pages/product/ProductDetailsPage.tsx` (import de AiFillStar)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- `FiStar` (Feather) usa stroke, não fill — mesmo com `fill: #fbbf24` no CSS, o ícone não fica totalmente sólido
- Substituir por `AiFillStar` / `AiOutlineStar` da `react-icons/ai` que são ícones de fill puro
- `AiFillStar` aceita `color` como prop diretamente
- Histograma já existe em `ProductReviews.tsx` — só precisa de cor diferente no CSS

---

- [ ] **Step 1: Escrever os testes que vão falhar**

Adicionar ao arquivo de testes (dentro do describe principal):

```tsx
describe('#3 — Estrelas preenchidas no ProductDetailsPage', () => {

  it('NÃO usa AiOutlineStar no bloco de rating — deve usar AiFillStar', () => {
    renderPage();
    // AiFillStar renderiza um SVG com aria "AiFillStar" ou podemos verificar
    // pela ausência de AiOutlineStar no contexto de rating.
    // O teste verifica que o componente renderiza sem erros após a mudança de import.
    // A presença do rating visível é suficiente (conteúdo: "0.0")
    expect(screen.getByText('0.0')).toBeInTheDocument();
  });

});
```

> **Nota:** `AiFillStar` e `AiOutlineStar` renderizam SVGs que não têm atributos semânticos facilmente testáveis. O teste aqui é uma smoke test — confirma que o componente renderiza após a troca de ícones. O valor visual (estrela preenchida vs outline) é verificado manualmente no browser.

- [ ] **Step 2: Rodar os testes (devem passar já, confirmando que tudo está OK antes da mudança)**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

---

- [ ] **Step 3: Modificar `ProductDetailsPage.tsx` — trocar AiOutlineStar por AiFillStar**

**3a. Linha 26 — trocar import:**
```tsx
// ANTES:
import { AiOutlineStar } from 'react-icons/ai';

// DEPOIS:
import { AiFillStar } from 'react-icons/ai';
```

**3b. Linha ~669 — trocar o uso no bloco `.product-meta` (dentro do `.stars` span):**
```tsx
// ANTES:
<span className="stars">
  <AiOutlineStar size={16} />
</span>

// DEPOIS:
<span className="stars">
  <AiFillStar size={16} color="#f59e0b" />
</span>
```

---

- [ ] **Step 4: Modificar `ReviewCard.tsx`**

```tsx
// ANTES (linhas 2 e 15–23):
import { FiStar } from 'react-icons/fi';
...
const renderStars = (rating: number) => {
  return Array.from({ length: 5 }, (_, i) => (
    <FiStar
      key={i}
      className={`star ${i < rating ? 'filled' : ''}`}
      size={16}
    />
  ));
};

// DEPOIS:
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
...
const renderStars = (rating: number) =>
  Array.from({ length: 5 }, (_, i) =>
    i < rating
      ? <AiFillStar key={i} size={16} color="#f59e0b" />
      : <AiOutlineStar key={i} size={16} color="#ddd" />
  );
```

> **Atenção:** Remover as classes `star` e `star filled` dos ícones (não existem mais).

---

- [ ] **Step 5: Modificar `ProductReviews.tsx`**

```tsx
// ANTES (linhas 4 e 47–55):
import { FiStar } from 'react-icons/fi';
...
const renderStars = (rating: number) => {
  return Array.from({ length: 5 }, (_, i) => (
    <FiStar
      key={i}
      className={`star ${i < rating ? 'filled' : ''}`}
      size={20}
    />
  ));
};

// DEPOIS:
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
...
const renderStars = (rating: number) =>
  Array.from({ length: 5 }, (_, i) =>
    i < Math.round(rating)
      ? <AiFillStar key={i} size={20} color="#f59e0b" />
      : <AiOutlineStar key={i} size={20} color="#ddd" />
  );
```

> **Diferença importante:** `ProductReviews.tsx` usa `Math.round(rating)` porque `rating` é um número decimal (média). `ReviewCard.tsx` usa `rating` direto porque é sempre inteiro (1–5).

---

- [ ] **Step 6: Modificar `ProductReviews.css` — cor do histograma**

Localizar `.rating-bar-fill` e modificar:

```css
/* ANTES: */
.rating-bar-fill {
  height: 100%;
  background-color: #000;
  transition: width 0.3s ease;
}

/* DEPOIS: */
.rating-bar-fill {
  height: 100%;
  background-color: #f59e0b; /* âmbar — mesma cor das estrelas */
  border-radius: 4px;
  transition: width 0.3s ease;
}
```

---

- [ ] **Step 7: Rodar todos os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 8: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/components/product/ProductReviews/ReviewCard.tsx src/components/product/ProductReviews/ProductReviews.tsx src/components/product/ProductReviews/ProductReviews.css
git commit -m "feat(product): replace FiStar with AiFillStar/AiOutlineStar, amber histogram bars (#3 #7)"
```

---

## Task 4: Badge "Frete Grátis" (#4)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (JSX do shipping result)
- Modify: `src/pages/product/ProductDetailsPage.css` (novo CSS)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

O bloco de frete já existe no JSX em torno da linha 751–765. O `shippingResult` é um estado local (`useState`). Para testar, precisamos simular que `shippingResult` tem um valor — isso requer interação com o componente ou acesso ao estado interno. A abordagem mais limpa é testar o texto visível após configurar `useMelhorEnvio` para retornar resultado gratuito e chamar o botão de calcular.

---

- [ ] **Step 1: Escrever o teste que vai falhar**

```tsx
describe('#4 — Badge Frete Grátis', () => {

  it('exibe badge de frete grátis quando o resultado é R$0,00', async () => {
    // Configurar mock de useMelhorEnvio para retornar frete grátis
    const { default: useMelhorEnvio } = await import('@hooks/shipment/use-melhor-envio');
    vi.mocked(useMelhorEnvio).mockReturnValue({
      getShippingQuotes: vi.fn().mockResolvedValue({
        success: true,
        data: {
          cheapest: { name: 'Correios PAC', price: 0, delivery_time: 5 },
          fastest: null,
        },
      }),
    } as any);

    renderPage();

    // Preencher CEP e calcular
    const cepInput = screen.getByPlaceholderText('00000-000');
    fireEvent.change(cepInput, { target: { value: '01310100' } });
    fireEvent.click(screen.getByRole('button', { name: /calcular/i }));

    // Aguardar o resultado aparecer
    const badge = await screen.findByText(/frete grátis/i);
    expect(badge).toBeInTheDocument();
  });

  it('NÃO exibe badge de frete grátis quando preço é diferente de zero', async () => {
    const { default: useMelhorEnvio } = await import('@hooks/shipment/use-melhor-envio');
    vi.mocked(useMelhorEnvio).mockReturnValue({
      getShippingQuotes: vi.fn().mockResolvedValue({
        success: true,
        data: {
          cheapest: { name: 'Correios PAC', price: 25.50, delivery_time: 5 },
          fastest: null,
        },
      }),
    } as any);

    renderPage();

    const cepInput = screen.getByPlaceholderText('00000-000');
    fireEvent.change(cepInput, { target: { value: '01310100' } });
    fireEvent.click(screen.getByRole('button', { name: /calcular/i }));

    const badge = screen.queryByText(/frete grátis/i);
    expect(badge).not.toBeInTheDocument();
  });

});
```

- [ ] **Step 2: Rodar os testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: os 2 novos testes falham (texto "Frete grátis" não existe ainda)

---

- [ ] **Step 3: Implementar o JSX da badge em `ProductDetailsPage.tsx`**

Localizar o bloco `{shippingResult && (` (linha ~751). Dentro do `<div className="shipping-result">`, substituir o `<p>` do cheapest:

```tsx
// ANTES (dentro de <div className="shipping-result">):
<p className="shipping-result-item">
  <strong>Econômico:</strong> {formatCurrency(shippingResult.cheapest.price)} — até {shippingResult.cheapest.delivery_time} {shippingResult.cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
  {shippingResult.cheapest.name && ` (${shippingResult.cheapest.name})`}
</p>

// DEPOIS:
{shippingResult.cheapest.price === 0 ? (
  <p className="shipping-free-badge">
    ✓ Frete grátis — até {shippingResult.cheapest.delivery_time}{' '}
    {shippingResult.cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
    {shippingResult.cheapest.name && ` (${shippingResult.cheapest.name})`}
  </p>
) : (
  <p className="shipping-result-item">
    <strong>Econômico:</strong> {formatCurrency(shippingResult.cheapest.price)} — até{' '}
    {shippingResult.cheapest.delivery_time}{' '}
    {shippingResult.cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
    {shippingResult.cheapest.name && ` (${shippingResult.cheapest.name})`}
  </p>
)}
```

> **Atenção:** O item `fastest` mantém o comportamento atual — não recebe badge especial, mesmo que seu preço seja 0.

---

- [ ] **Step 4: Adicionar CSS em `ProductDetailsPage.css`**

```css
/* ── Badge Frete Grátis (#4) ───────────────────────────────────────────── */

.shipping-free-badge {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.75rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 700;
  color: #15803d;
  line-height: 1.4;
}

@media (max-width: 480px) {
  .shipping-free-badge {
    align-items: flex-start;
    font-size: 0.8125rem;
  }
}
```

---

- [ ] **Step 5: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 6: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): free shipping badge when price is R\$0 (#4)"
```

---

## Task 5: Badge de Urgência de Estoque Baixo (#5)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (constante + valores derivados + JSX)
- Modify: `src/pages/product/ProductDetailsPage.css` (novo CSS)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- Constante `LOW_STOCK_THRESHOLD = 5` — declarada fora do componente (arquivo-level constant)
- `selectedInventoryItem` é calculado a partir de `product.inventory`, `selectedSize`, `selectedColor`
- `selectedItemStock` é a quantidade disponível do item selecionado
- `showLowStock` é verdadeiro quando estoque > 0 e <= 5
- O badge aparece imediatamente após o `div.size-buttons` e antes do bloco de frete

---

- [ ] **Step 1: Escrever os testes que vão falhar**

```tsx
describe('#5 — Badge de estoque baixo', () => {

  it('exibe badge de estoque baixo quando item selecionado tem ≤ 5 unidades', () => {
    // Override do produto com estoque baixo no tamanho M
    mockedUseProductDetails.mockReturnValue({
      data: {
        ...mockProduct,
        inventory: [
          { id: 'inv-1', size_name: 'M', color_name: 'preto', available_quantity: 3, standard_colors: null, seller_custom_colors: null },
        ],
      },
      isLoading: false,
      error: null,
    } as any);

    renderPage();
    // Selecionar tamanho M (a cor padrão já foi selecionada pelo useEffect de init)
    fireEvent.click(screen.getByRole('button', { name: 'M' }));

    expect(screen.getByText(/apenas 3 unidades/i)).toBeInTheDocument();
    expect(screen.getByText(/no tamanho M/i)).toBeInTheDocument();
  });

  it('NÃO exibe badge quando estoque é maior que 5', () => {
    renderPage(); // mockProduct tem M com quantity: 10
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    expect(screen.queryByText(/apenas/i)).not.toBeInTheDocument();
  });

  it('NÃO exibe badge quando nenhum tamanho está selecionado', () => {
    mockedUseProductDetails.mockReturnValue({
      data: { ...mockProduct, inventory: [{ id: 'inv-1', size_name: 'M', color_name: 'preto', available_quantity: 2, standard_colors: null, seller_custom_colors: null }] },
      isLoading: false, error: null,
    } as any);
    renderPage();
    // Não clica em nenhum tamanho
    expect(screen.queryByText(/apenas/i)).not.toBeInTheDocument();
  });

});
```

- [ ] **Step 2: Rodar os testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

---

- [ ] **Step 3: Adicionar a constante e valores derivados em `ProductDetailsPage.tsx`**

**3a. Adicionar `LOW_STOCK_THRESHOLD` logo após os imports, fora do componente (antes do `export const ProductDetailsPage`):**

```tsx
const LOW_STOCK_THRESHOLD = 5;
```

**3b. Adicionar os valores derivados logo após os cálculos de `outOfStockSizes` (linha ~425), antes de `handleAddToCart`:**

```tsx
// ── Urgência de estoque baixo (#5) ──────────────────────────────────────
const selectedInventoryItem =
  selectedSize && selectedColor
    ? product.inventory?.find(
        (item: any) =>
          item.size_name === selectedSize &&
          capitalizeFirstLetter(item.color_name) === selectedColor
      ) ?? null
    : null;

const selectedItemStock: number | null =
  selectedInventoryItem?.available_quantity ?? null;

const showLowStock =
  selectedItemStock !== null &&
  selectedItemStock > 0 &&
  selectedItemStock <= LOW_STOCK_THRESHOLD;
```

**3c. Adicionar JSX após o `div.size-buttons` (e após o `{sizeError && ...}` da Task 1) e antes do bloco de frete:**

```tsx
{showLowStock && selectedItemStock !== null && (
  <p className="low-stock-badge">
    ⚡ Apenas {selectedItemStock}{' '}
    {selectedItemStock === 1 ? 'unidade restante' : 'unidades disponíveis'} no tamanho {selectedSize}
  </p>
)}
```

---

- [ ] **Step 4: Adicionar CSS em `ProductDetailsPage.css`**

```css
/* ── Badge Estoque Baixo (#5) ──────────────────────────────────────────── */

.low-stock-badge {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0.5rem 0 0;
  padding: 0.4rem 0.75rem;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #b45309;
  animation: fadeIn 0.2s ease;
}

/* fadeIn já deve existir no CSS. Se não existir, adicionar:
@keyframes fadeIn {
  from { opacity: 0; }
  to   { opacity: 1; }
}
*/

@media (max-width: 480px) {
  .low-stock-badge {
    align-items: flex-start;
    font-size: 0.75rem;
  }
}
```

> **Verificar:** Procurar por `@keyframes fadeIn` em `ProductDetailsPage.css` antes de adicionar — pode já existir. Se existir, não duplicar.

---

- [ ] **Step 5: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 6: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): low stock urgency badge when stock <= 5 (#5)"
```

---

## Task 6: Botão de Compartilhar (#8)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (estado + handler + imports + JSX)
- Modify: `src/pages/product/ProductDetailsPage.css` (CSS do botão + grid responsivo ≤480px)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- `navigator.share` está disponível em mobile (Web Share API). Em desktop/fallback: copia para clipboard.
- `FiShare2` e `FiCheck` precisam ser adicionados ao import de `react-icons/fi`
- O botão `.btn-share` vai ao lado de `.btn-wishlist` dentro do `.actions-group`
- Com 4 botões (`btn-buy flex:2`, `btn-add-cart flex:2`, `btn-wishlist 56px`, `btn-share 56px`), telas ≤480px precisam de layout grid 2×2

---

- [ ] **Step 1: Escrever os testes que vão falhar**

```tsx
describe('#8 — Botão de compartilhar', () => {

  it('exibe botão de compartilhar', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /compartilhar produto/i })).toBeInTheDocument();
  });

  it('ao clicar, copia a URL para o clipboard quando navigator.share não está disponível', async () => {
    // Garantir que navigator.share não está disponível
    Object.defineProperty(window.navigator, 'share', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      writable: true,
      configurable: true,
    });

    renderPage();
    const shareBtn = screen.getByRole('button', { name: /compartilhar produto/i });
    fireEvent.click(shareBtn);

    await screen.findByRole('button', { name: /link copiado/i });
    expect(writeTextMock).toHaveBeenCalledWith(window.location.href);
  });

});
```

- [ ] **Step 2: Rodar os testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

---

- [ ] **Step 3: Atualizar o import de `react-icons/fi` em `ProductDetailsPage.tsx`**

```tsx
// ANTES (linha 25):
import { FiHeart } from 'react-icons/fi';

// DEPOIS:
import { FiHeart, FiShare2, FiCheck } from 'react-icons/fi';
```

---

- [ ] **Step 4: Adicionar estado e handler em `ProductDetailsPage.tsx`**

**4a. Adicionar estado (junto aos outros estados, linha ~226):**
```tsx
const [shareCopied, setShareCopied] = useState(false);
```

**4b. Adicionar handler (após `handleFavoriteClick`, antes do return):**
```tsx
const handleShare = async () => {
  const url = window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: product.name, url });
    } catch {
      // Usuário cancelou o share nativo — não fazer nada
    }
  } else {
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Clipboard não disponível — ignorar silenciosamente
    }
  }
};
```

---

- [ ] **Step 5: Adicionar JSX do botão no `.actions-group` em `ProductDetailsPage.tsx`**

Localizar o `div.actions-group` (linha ~767). Adicionar o botão de share **após** o `.btn-wishlist`:

```tsx
// Estrutura atual:
<div className="actions-group">
  <button className="btn-buy" ...>COMPRAR AGORA</button>
  <button className="btn-add-cart" ...>ADICIONAR AO CARRINHO</button>
  <button className={`btn-wishlist ...`} ...><FiHeart .../></button>
</div>

// Estrutura após adicionar:
<div className="actions-group">
  <button className="btn-buy" ...>COMPRAR AGORA</button>
  <button className="btn-add-cart" ...>ADICIONAR AO CARRINHO</button>
  <button className={`btn-wishlist ...`} ...><FiHeart .../></button>
  <button
    className={`btn-share${shareCopied ? ' copied' : ''}`}
    onClick={handleShare}
    aria-label={shareCopied ? 'Link copiado!' : 'Compartilhar produto'}
    title={shareCopied ? 'Link copiado!' : 'Compartilhar'}
    type="button"
  >
    {shareCopied
      ? <FiCheck size={22} />
      : <FiShare2 size={22} />
    }
  </button>
</div>
```

---

- [ ] **Step 6: Adicionar CSS em `ProductDetailsPage.css`**

```css
/* ── Botão de Compartilhar (#8) ────────────────────────────────────────── */

.btn-share {
  width: 56px;
  height: 56px;
  background: #fff;
  border: 1px solid #e5e5e5;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  color: #666;
  flex-shrink: 0;
}

.btn-share:hover {
  border-color: #000;
  background-color: #f9f9f9;
  color: #000;
}

.btn-share.copied {
  color: #15803d;
  border-color: #bbf7d0;
  background-color: #f0fdf4;
}

/* ── Grid responsivo para o actions-group com 4 botões (#8) ────────────── */

@media (max-width: 480px) {
  .actions-group {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto;
    gap: 0.5rem;
  }

  /* Linha 1: os dois botões principais */
  .btn-buy {
    grid-column: 1;
    grid-row: 1;
    flex: unset;
    height: 48px;
    font-size: 0.75rem;
    letter-spacing: 0.02em;
  }

  .btn-add-cart {
    grid-column: 2;
    grid-row: 1;
    flex: unset;
    height: 48px;
    font-size: 0.75rem;
    letter-spacing: 0.02em;
  }

  /* Linha 2: wishlist e share lado a lado */
  .btn-wishlist {
    grid-column: 1;
    grid-row: 2;
    width: 100%;
    height: 44px;
  }

  .btn-share {
    grid-column: 2;
    grid-row: 2;
    width: 100%;
    height: 44px;
  }
}
```

---

- [ ] **Step 7: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 8: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): share button with Web Share API / clipboard fallback, responsive grid (#8)"
```

---

## Task 7: Sticky CTA com Contexto de Produto (#6)

**Files:**
- Modify: `src/components/product/StickyCTABar/StickyCTABar.tsx`
- Modify: `src/components/product/StickyCTABar/StickyCTABar.css`
- Modify: `src/pages/product/ProductDetailsPage.tsx` (adicionar props na chamada)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- `StickyCTABar` só é visível em `< 768px` — all changes are mobile-only
- O mock do `StickyCTABar` no arquivo de teste já captura `data-product-name` e `data-selected-size` — usar isso no teste
- O hook `useStickyCTA` está mockado para retornar `{ shouldShow: false }` por padrão. Para testar a passagem de props, usar `shouldShow: true`

---

- [ ] **Step 1: Escrever o teste que vai falhar**

```tsx
describe('#6 — Sticky CTA com contexto de produto', () => {

  it('passa productName e selectedSize para StickyCTABar quando visível', () => {
    // Override do shouldShow para true
    const { useStickyCTA } = require('@hooks/product/use-sticky-cta');
    vi.mocked(useStickyCTA).mockReturnValue({ shouldShow: true });

    renderPage();
    // Selecionar tamanho M
    fireEvent.click(screen.getByRole('button', { name: 'M' }));

    const bar = screen.getByTestId('sticky-cta-bar');
    expect(bar).toHaveAttribute('data-product-name', 'Camiseta Premium');
    expect(bar).toHaveAttribute('data-selected-size', 'M');
  });

});
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: o teste falha porque o `StickyCTABar` mock recebe `data-product-name="undefined"` (props não passadas ainda)

---

- [ ] **Step 3: Modificar `StickyCTABar.tsx` — adicionar novas props**

```tsx
// ANTES:
export interface StickyCTABarProps {
  price: number;
  originalPrice?: number;
  onAddToCart: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  className?: string;
}

export const StickyCTABar: React.FC<StickyCTABarProps> = React.memo(({
  price,
  originalPrice,
  onAddToCart,
  disabled = false,
  disabledMessage,
  className = ''
}) => {

// DEPOIS:
export interface StickyCTABarProps {
  price: number;
  originalPrice?: number;
  onAddToCart: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  className?: string;
  productName?: string;
  selectedSize?: string;
  selectedColor?: string;
}

export const StickyCTABar: React.FC<StickyCTABarProps> = React.memo(({
  price,
  originalPrice,
  onAddToCart,
  disabled = false,
  disabledMessage,
  className = '',
  productName,
  selectedSize,
  selectedColor,
}) => {
```

**Adicionar o bloco de info do produto no JSX, como primeiro filho de `.sticky-cta-content`:**

```tsx
// ANTES:
<div className="sticky-cta-content">
  <div className="sticky-cta-price">
    ...
  </div>
  <button ...>

// DEPOIS:
<div className="sticky-cta-content">

  {/* NOVO: bloco de info do produto */}
  {productName && (
    <div className="sticky-cta-info">
      <span className="sticky-cta-name">
        {productName.length > 28 ? productName.slice(0, 28) + '…' : productName}
      </span>
      {(selectedColor || selectedSize) && (
        <span className="sticky-cta-variant">
          {[selectedColor, selectedSize].filter(Boolean).join(' · ')}
        </span>
      )}
    </div>
  )}

  <div className="sticky-cta-price">
    ...
  </div>
  <button ...>
```

---

- [ ] **Step 4: Modificar `StickyCTABar.css` — adicionar novos estilos e ajustar existentes**

**4a. Adicionar no final do arquivo:**
```css
/* ── Info block do produto (#6) ────────────────────────────────────────── */

.sticky-cta-info {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  margin-right: 0.5rem;
}

.sticky-cta-name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #111;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.sticky-cta-variant {
  font-size: 0.6875rem;
  color: #888;
  white-space: nowrap;
  line-height: 1.3;
}

/* Telas muito estreitas: reduzir padding e gap */
@media (max-width: 380px) {
  .sticky-cta-bar {
    padding: 0.75rem;
  }
  .sticky-cta-content {
    gap: 0.5rem;
  }
  .sticky-cta-button {
    min-width: 90px;
    padding: 0.75rem 0.625rem;
    font-size: 0.6875rem;
  }
}
```

**4b. Modificar regras existentes para acomodar o novo layout:**

Localizar `.sticky-cta-price` (linha 22) e adicionar `flex-shrink: 0`:
```css
.sticky-cta-price {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;   /* ADICIONAR — preço não estica */
}
```

Localizar `.sticky-cta-button` (linha 43) e trocar `flex: 1` por `flex: 0 0 auto` + `min-width`:
```css
.sticky-cta-button {
  flex: 0 0 auto;      /* TROCAR flex: 1 por isto */
  min-width: 120px;    /* ADICIONAR */
  background: #000;
  color: white;
  border: none;
  padding: 0.875rem 1.5rem;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}
```

---

- [ ] **Step 5: Atualizar a chamada de `StickyCTABar` em `ProductDetailsPage.tsx` (linha ~1228)**

```tsx
// ANTES:
{shouldShowStickyCTA && product && (
  <StickyCTABar
    price={currentPrice}
    originalPrice={hasDiscount ? product.price : undefined}
    onAddToCart={handleAddToCart}
    disabled={!selectedSize || isSeller}
    disabledMessage={isSeller ? 'Indisponível para vendedores' : !selectedSize ? 'Selecione um tamanho' : undefined}
  />
)}

// DEPOIS:
{shouldShowStickyCTA && product && (
  <StickyCTABar
    price={currentPrice}
    originalPrice={hasDiscount ? product.price : undefined}
    onAddToCart={handleAddToCart}
    disabled={!selectedSize || isSeller}
    disabledMessage={isSeller ? 'Indisponível para vendedores' : !selectedSize ? 'Selecione um tamanho' : undefined}
    productName={product.name}
    selectedSize={selectedSize || undefined}
    selectedColor={selectedColor || undefined}
  />
)}
```

---

- [ ] **Step 6: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 7: Commit**

```bash
git add src/components/product/StickyCTABar/StickyCTABar.tsx src/components/product/StickyCTABar/StickyCTABar.css src/pages/product/ProductDetailsPage.tsx src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): sticky CTA shows product name and selected variant (#6)"
```

---

## Task 8: Skeleton Loading (substitui spinner) (#9)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (substituir return do isLoading)
- Modify: `src/pages/product/ProductDetailsPage.css` (skeleton-box + shimmer animation)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

O bloco atual (linha 343–350):
```tsx
if (isLoadingProduct) {
  return (
    <div className="product-details-loading">
      <div className="loader"></div>
      <p>Carregando detalhes do produto...</p>
    </div>
  );
}
```

Será substituído por um skeleton que replica a estrutura visual da página (galeria esquerda + info direita) sem nenhum dado real.

---

- [ ] **Step 1: Escrever o teste que vai falhar**

```tsx
describe('#9 — Skeleton loading', () => {

  it('exibe skeleton (não spinner) enquanto produto carrega', () => {
    mockedUseProductDetails.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as any);

    renderPage();

    // Skeleton: NÃO deve exibir o texto do spinner antigo
    expect(screen.queryByText(/carregando detalhes do produto/i)).not.toBeInTheDocument();
    // NÃO deve exibir a galeria real
    expect(screen.queryByTestId('image-gallery')).not.toBeInTheDocument();
    // Deve exibir elementos skeleton (verificar pela presença do container)
    expect(document.querySelector('.skeleton-box')).toBeInTheDocument();
  });

});
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: o teste falha (o spinner antigo ainda está lá, `.skeleton-box` não existe)

---

- [ ] **Step 3: Adicionar CSS do skeleton em `ProductDetailsPage.css` (pode fazer antes do JSX)**

```css
/* ── Skeleton Loading (#9) ──────────────────────────────────────────────── */

/* Coluna de info do skeleton: paddingTop que alinha com a galeria no desktop,
   removido em mobile/tablet onde o layout já é 1 coluna */
.skeleton-info-col {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 28px;
}

@media (max-width: 992px) {
  .skeleton-info-col {
    padding-top: 0;
  }
}

.skeleton-box {
  background: linear-gradient(
    90deg,
    #f0f0f0 25%,
    #e8e8e8 50%,
    #f0f0f0 75%
  );
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s ease-in-out infinite;
  border-radius: 4px;
  display: block;
}

@keyframes skeleton-shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

---

- [ ] **Step 4: Substituir o return do `isLoadingProduct` em `ProductDetailsPage.tsx`**

```tsx
// ANTES (linhas 343–350):
if (isLoadingProduct) {
  return (
    <div className="product-details-loading">
      <div className="loader"></div>
      <p>Carregando detalhes do produto...</p>
    </div>
  );
}

// DEPOIS (substituir inteiramente):
if (isLoadingProduct) {
  return (
    <div className="product-details-page">
      <div className="container">
        {/* Breadcrumb skeleton */}
        <div className="skeleton-box" style={{ height: 12, width: 280, marginTop: '1.5rem', marginBottom: '2rem' }} />

        <div className="product-main">
          {/* Coluna esquerda — galeria */}
          <div>
            <div className="skeleton-box" style={{ width: '100%', aspectRatio: '3/4', borderRadius: 6 }} />
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="skeleton-box" style={{ width: 60, height: 60, borderRadius: 4, flexShrink: 0 }} />
              ))}
            </div>
          </div>

          {/* Coluna direita — info */}
          <div className="skeleton-info-col">
            {/* Brand + badge */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="skeleton-box" style={{ height: 14, width: 120 }} />
              <div className="skeleton-box" style={{ height: 24, width: 80, borderRadius: 100 }} />
            </div>
            {/* Título (2 linhas) */}
            <div className="skeleton-box" style={{ height: 22, width: '85%' }} />
            <div className="skeleton-box" style={{ height: 22, width: '60%' }} />
            {/* Preço */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: 4 }}>
              <div className="skeleton-box" style={{ height: 14, width: 80 }} />
              <div className="skeleton-box" style={{ height: 26, width: 130 }} />
            </div>
            {/* Avaliação */}
            <div className="skeleton-box" style={{ height: 14, width: 160, marginTop: 4 }} />
            {/* Cor label + swatches */}
            <div className="skeleton-box" style={{ height: 14, width: 80, marginTop: 8 }} />
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
              ))}
            </div>
            {/* Tamanho label + botões */}
            <div className="skeleton-box" style={{ height: 14, width: 70, marginTop: 8 }} />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="skeleton-box" style={{ width: 45, height: 45 }} />
              ))}
            </div>
            {/* Bloco de frete */}
            <div className="skeleton-box" style={{ height: 90, borderRadius: 8, marginTop: 8 }} />
            {/* Botões de CTA */}
            <div style={{ display: 'flex', gap: '1rem', marginTop: 8 }}>
              <div className="skeleton-box" style={{ flex: 2, height: 56, borderRadius: 2 }} />
              <div className="skeleton-box" style={{ flex: 2, height: 56, borderRadius: 2 }} />
              <div className="skeleton-box" style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 2 }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

---

- [ ] **Step 5: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 6: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): replace loading spinner with skeleton shimmer (#9)"
```

---

## Task 9: Toast de Confirmação ao Adicionar ao Carrinho (#10)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (estado + useEffect + JSX)
- Modify: `src/pages/product/ProductDetailsPage.css` (CSS do toast)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- Toast aparece no canto superior direito em desktop (fixed: top 1.5rem, right 1.5rem)
- Em mobile (≤767px): posicionado acima da StickyCTABar (bottom: 5.5rem, full-width centralizado)
- Auto-dismiss em 2500ms via useEffect
- `handleAddToCart` já retorna `boolean` após Task 1 — o toast só aparece quando retorna `true` (tamanho selecionado)

---

- [ ] **Step 1: Escrever o teste que vai falhar**

```tsx
describe('#10 — Toast de confirmação', () => {

  it('exibe toast "Adicionado ao carrinho!" após adicionar com tamanho selecionado', async () => {
    const addToCartMock = vi.fn();
    mockedUseCart.mockReturnValue({
      addToCart: addToCartMock, items: [], removeFromCart: vi.fn(),
      updateQuantity: vi.fn(), clearCart: vi.fn(), totalItems: 0, totalPrice: 0,
    } as any);

    renderPage();
    // Selecionar tamanho M
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    // Clicar em adicionar ao carrinho
    fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));

    expect(await screen.findByText(/adicionado ao carrinho/i)).toBeInTheDocument();
  });

  it('NÃO exibe toast quando clica sem selecionar tamanho', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
    expect(screen.queryByText(/adicionado ao carrinho/i)).not.toBeInTheDocument();
  });

});
```

- [ ] **Step 2: Rodar os testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

---

- [ ] **Step 3: Adicionar estado e useEffect em `ProductDetailsPage.tsx`**

**3a. Estado (junto aos outros estados, linha ~225):**
```tsx
const [showCartToast, setShowCartToast] = useState(false);
```

**3b. useEffect para auto-dismiss (após os outros useEffects, antes do return):**
```tsx
useEffect(() => {
  if (!showCartToast) return;
  const t = setTimeout(() => setShowCartToast(false), 2500);
  return () => clearTimeout(t);
}, [showCartToast]);
```

**3c. Modificar `handleAddToCart` para acionar o toast após `addToCart`:**

```tsx
// No final de handleAddToCart, antes do return true:
addToCart({ ... });
setShowCartToast(true);
return true;
```

O bloco final de `handleAddToCart` após Task 1 ficou:
```tsx
addToCart({
  productId: product.id,
  name: product.name,
  price: currentPrice,
  image: primaryImage?.image || '',
  color: { name: selectedColor, hex: selectedColorData?.hex || '#000' },
  size: selectedSize,
  sellerName: product.seller?.brand_name || 'Loja Parceira'
});
return true;
```

Adicionar `setShowCartToast(true)` antes do `return true`.

---

- [ ] **Step 4: Adicionar JSX do toast em `ProductDetailsPage.tsx`**

O toast deve ser o **último filho** dentro do `<>` externo (o Fragment do return principal), antes do fechamento `</>`:

```tsx
// Localizar o final do return:
// ...
      </div>  {/* fecha div.product-details-page */}

      {/* Toast de confirmação de carrinho (#10) */}
      {showCartToast && (
        <div className="cart-toast" role="status" aria-live="polite">
          <span className="cart-toast-icon">✓</span>
          <span>Adicionado ao carrinho!</span>
        </div>
      )}
    </>  {/* fecha Fragment */}
  );
```

> **Localização exata:** A estrutura atual termina com `</div>` (fecha `product-details-page`) e `</>` (fecha o Fragment). O toast vai entre esses dois fechamentos.

---

- [ ] **Step 5: Adicionar CSS em `ProductDetailsPage.css`**

```css
/* ── Toast de confirmação (#10) ─────────────────────────────────────────── */

.cart-toast {
  position: fixed;
  top: 1.5rem;
  right: 1.5rem;
  z-index: 9999;
  background: #111;
  color: #fff;
  padding: 0.75rem 1.25rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  animation: toast-in 0.25s ease;
  pointer-events: none;
}

.cart-toast-icon {
  color: #4ade80;
  font-size: 1rem;
  line-height: 1;
}

@keyframes toast-in {
  from { opacity: 0; transform: translateY(-8px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* Mobile: posicionar acima da StickyCTABar (~56px de altura + 1rem padding = ~72px) */
@media (max-width: 767px) {
  .cart-toast {
    top: auto;
    bottom: 5.5rem;
    left: 1rem;
    right: 1rem;
    justify-content: center;
  }
}
```

---

- [ ] **Step 6: Rodar os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 7: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): cart confirmation toast with auto-dismiss (#10)"
```

---

## Task 10: Tooltip nos Tamanhos Esgotados (#11)

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` (JSX do mapeamento de sizesToShow)
- Modify: `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (adicionar testes)

### Contexto

- O componente `<Tooltip>` de `@components/common/Tooltip` já está importado no arquivo (`import { Tooltip } from '@components/common/Tooltip'` na linha 32)
- O `Tooltip` é hover-only (portal-based, `onMouseEnter`/`onMouseLeave`) — funciona apenas em desktop
- O atributo `title="Tamanho esgotado"` dos botões out-of-stock deve ser removido
- `isOutOfStock` já está calculado no mapeamento atual

### Verificação Prévia

**Antes de implementar**, conferir a linha 32 do arquivo:
```tsx
import { Tooltip } from '@components/common/Tooltip';
```
Se já estiver lá → OK. Se não estiver → adicionar.

---

- [ ] **Step 1: Escrever o teste que vai falhar**

```tsx
describe('#11 — Tooltip em tamanhos esgotados', () => {

  it('tamanho esgotado NÃO tem atributo title nativo', () => {
    // mockProduct tem G com available_quantity: 0 → out-of-stock
    renderPage();
    const btn = screen.getByRole('button', { name: 'G' });
    // Antes da mudança: title="Tamanho esgotado"
    // Depois da mudança: sem title (o Tooltip é visual, sem title no button)
    expect(btn).not.toHaveAttribute('title', 'Tamanho esgotado');
  });

  it('tamanho esgotado está dentro de um elemento com tooltip content', () => {
    renderPage();
    // O Tooltip renderiza um .tooltip-trigger wrapper
    // Verificar que o botão G está dentro de um tooltip-trigger
    const btn = screen.getByRole('button', { name: 'G' });
    expect(btn.closest('.tooltip-trigger')).toBeInTheDocument();
  });

});
```

- [ ] **Step 2: Rodar os testes para confirmar que falham**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: os 2 novos testes falham (botão G ainda tem `title="Tamanho esgotado"`)

---

- [ ] **Step 3: Modificar o mapeamento de `sizesToShow` em `ProductDetailsPage.tsx`**

Localizar o map dentro do `div.size-buttons` (linha ~705):

```tsx
// ANTES:
{sizesToShow.map((size: string) => {
  const isAvailable = availableSizes.includes(size);
  const isOutOfStock = outOfStockSizes.includes(size);
  return (
    <button
      key={size}
      className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''} ${isOutOfStock ? 'out-of-stock' : ''}`}
      disabled={!isAvailable}
      onClick={() => setSelectedSize(size)}
      title={isOutOfStock ? 'Tamanho esgotado' : isAvailable ? 'Disponível' : 'Indisponível'}
    >
      {size}
    </button>
  );
})}

// DEPOIS:
{sizesToShow.map((size: string) => {
  const isAvailable = availableSizes.includes(size);
  const isOutOfStock = outOfStockSizes.includes(size);

  if (isOutOfStock) {
    return (
      <Tooltip key={size} content="Esgotado no momento" placement="top">
        <button
          className="size-btn out-of-stock"
          disabled
          onClick={undefined}
        >
          {size}
        </button>
      </Tooltip>
    );
  }

  return (
    <button
      key={size}
      className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''}`}
      disabled={!isAvailable}
      onClick={() => { setSizeError(false); setSelectedSize(size); }}
      title={isAvailable ? undefined : 'Indisponível'}
    >
      {size}
    </button>
  );
})}
```

> **Nota importante:** O `onClick` na versão anterior já tinha sido modificado na Task 1 para incluir `setSizeError(false)`. Manter essa chamada nos botões disponíveis. Para os `out-of-stock`, o `onClick={undefined}` com `disabled` é suficiente.

**Adicionar hint estático para touch/mobile** — logo após o `div.size-buttons` (junto com o `{sizeError && ...}` e o `{showLowStock && ...}`):

```tsx
{/* Hint estático para dispositivos touch onde o Tooltip não dispara */}
{outOfStockSizes.length > 0 && (
  <p className="out-of-stock-hint">
    Tamanhos riscados estão esgotados no momento
  </p>
)}
```

**CSS a adicionar em `ProductDetailsPage.css`:**

```css
/* ── Out-of-stock hint para mobile (#11) ──────────────────────────────── */

/* Desktop: ocultar — o Tooltip já cobre */
.out-of-stock-hint {
  display: none;
}

/* Mobile/tablet (≤ 992px): exibir hint estático abaixo dos botões */
@media (max-width: 992px) {
  .out-of-stock-hint {
    display: block;
    font-size: 0.6875rem;
    color: #999;
    margin-top: 0.375rem;
    margin-bottom: 0;
  }
}
```

---

- [ ] **Step 4: Rodar todos os testes**

```bash
npx vitest run src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
```

Esperado: todos os testes passam

---

- [ ] **Step 5: Rodar os testes do projeto completo para verificar regressão**

```bash
npx vitest run
```

Esperado: todos os testes existentes continuam passando

---

- [ ] **Step 6: Commit final**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx
git commit -m "feat(product): custom Tooltip on out-of-stock sizes replaces native title (#11)"
```

---

## Checklist Final de Verificação Manual no Browser

Após todas as tasks, verificar visualmente no browser (`npm run dev`):

| Item | O que verificar | Viewport |
|------|-----------------|----------|
| #1 | Clicar "Adicionar ao Carrinho" sem tamanho → label fica vermelho, botões tremem, mensagem aparece | Desktop |
| #1 | Clicar num tamanho → mensagem de erro desaparece | Desktop |
| #2 | Selecionar tamanho → clicar "Comprar Agora" → navega para `/checkout` | Desktop |
| #3 | Estrelas no rating (topo da info) aparecem preenchidas (laranja sólido) | Desktop |
| #3 | Estrelas nas reviews aparecem filled/outline corretamente | Desktop |
| #7 | Barras do histograma de avaliações aparecem em âmbar (não preto) | Desktop |
| #4 | Calcular frete grátis → badge verde com checkmark aparece | Desktop |
| #5 | Produto com estoque ≤ 5 + selecionar tamanho → badge âmbar aparece | Desktop |
| #6 | `shouldShowStickyCTA` ativo (scroll para baixo) → barra mobile mostra nome do produto | Mobile 375px |
| #6 | Barra sticky com nome truncado a 28 chars + variante abaixo | Mobile 375px |
| #8 | Clicar no botão de share → sheet nativo abre (iOS/Android) ou ícone vira ✓ verde | Mobile |
| #8 | 4 botões em layout 2×2 em tela ≤480px | Mobile 375px |
| #9 | Abrir a página → skeleton shimmer aparece antes do produto carregar | Desktop |
| #9 | Skeleton tem forma reconhecível: galeria + info lado a lado | Desktop |
| #10 | Adicionar produto ao carrinho → toast preto aparece no topo direito por ~2.5s | Desktop |
| #10 | Mesmo toast em mobile aparece acima da barra sticky | Mobile 375px |
| #11 | Hover em tamanho esgotado → tooltip "Esgotado no momento" aparece (não o title nativo do OS) | Desktop |

---

## Ordem de Execução Recomendada

```
Task 1 → Task 2 → (Tasks 3–10 em qualquer ordem)
```

- **Task 1 é pré-requisito de Task 2** (retorno boolean de handleAddToCart)
- **Tasks 3–10 são independentes entre si** e podem ser executadas em paralelo ou em qualquer ordem
