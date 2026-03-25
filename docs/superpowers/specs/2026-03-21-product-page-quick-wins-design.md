# Product Page Quick Wins — Design Doc

**Data:** 2026-03-21
**Escopo:** Melhorias cirúrgicas na `ProductDetailsPage` sem alterar estrutura ou layout
**Objetivo:** Elevar conversão e percepção de qualidade com quick wins de baixo risco

---

## Contexto

A página de produto (`src/pages/product/ProductDetailsPage.tsx`) tem uma fundação sólida — layout em grid, galeria, seleção de cor/tamanho, calculadora de frete, acordeão de detalhes, sticky CTA e upsell. Contém bugs reais que prejudicam conversão e carece de sinais de urgência, feedback visual e polish de marca premium.

**Paleta de cores do projeto (referência):**
- Brand peach: `#e6a57e`
- Preto: `#000` / `#111` / `#1a1a1a`
- Verde sucesso: `#15803d` (green-700 — já usado em `.price-discounted`)
- Âmbar urgência: `#b45309` (texto) / `#fffbeb` (fundo) / `#fde68a` (borda)
- Vermelho erro: `#dc2626` (red-600) / `#fca5a5` (red-300 — borda suave)
- Verde feedback: `#4ade80` (ícone de check em contexto escuro)
- Estrela: `#f59e0b` (amber-400) — padrão de mercado, diferente do `#fbbf24` atual do `.star.filled`

---

## Itens de Melhoria

---

### #1 — Validação Inline de Tamanho (substitui `alert`)

**Problema:** `handleAddToCart` usa `alert('Por favor, selecione um tamanho.')` (linha 429), bloqueando a UI com janela nativa do SO.

**Lógica:**
- Novo estado: `const [sizeError, setSizeError] = useState(false);`
- Em `handleAddToCart`: remover o `alert`; substituir por `setSizeError(true); return false;` quando `!selectedSize`
- Quando `selectedSize` existe: `setSizeError(false)` antes de prosseguir; retornar `true`
- No `onClick` de cada `size-btn` disponível (não `disabled`, não `out-of-stock`): chamar `setSizeError(false)` antes de `setSelectedSize(size)`
- `handleAddToCart` passa a retornar `boolean` (necessário para o item #2)

**Visual — label do grupo de tamanho:**
```tsx
// Estado normal:
<label>Tamanho</label>

// Estado de erro (sizeError === true):
<label style={{ color: '#dc2626' }}>
  Tamanho — <span style={{ fontWeight: 400 }}>selecione para continuar</span>
</label>
```

**Visual — botões de tamanho com erro:**
- Adicionar classe `has-error` ao `div.size-buttons` quando `sizeError === true`
- Botões disponíveis (não `.active`, não `.disabled`, não `.out-of-stock`) recebem `border-color: #fca5a5` via CSS
- Botão com `:hover` no estado de erro: `border-color: #ef4444`

**Visual — mensagem abaixo dos botões:**
```tsx
{sizeError && (
  <p className="size-error-message">
    ⚠ Selecione um tamanho para continuar
  </p>
)}
```

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
/* Shake animation ao tentar comprar sem tamanho */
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

/* Mensagem de erro inline */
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

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #2 — "Comprar Agora" Navega para o Checkout

**Problema:** `handleBuy` (linhas 500–504) chama `handleAddToCart()` mas o `navigate('/checkout')` está comentado.

**Lógica:**
```tsx
const handleBuy = () => {
  const success = handleAddToCart();
  if (success) navigate('/checkout');
};
```

- Depende diretamente do retorno `boolean` de `handleAddToCart` (item #1)
- Nenhuma mudança visual nos botões

**Arquivos afetados:** `ProductDetailsPage.tsx`

---

### #3 — Estrela Preenchida nas Avaliações

**Problema:** Três lugares usam estrelas outline/fraca:
1. `ProductDetailsPage.tsx` usa `AiOutlineStar` no bloco `.product-meta` (nota + count)
2. `ReviewCard.tsx` usa `FiStar` (stroke icon) com CSS `.star.filled { fill: #fbbf24 }` — o Feather star usa stroke, resultando em star com contorno visível mesmo "preenchida"
3. `ProductReviews.tsx` usa `FiStar` da mesma forma no `renderStars` do summary

**Solução — substituição de ícones:**

**`ProductDetailsPage.tsx`:**
- Trocar import: `import { AiOutlineStar } from 'react-icons/ai'` → `import { AiFillStar } from 'react-icons/ai'`
- No JSX do `.product-meta`: `<AiOutlineStar size={16} />` → `<AiFillStar size={16} color="#f59e0b" />`
- O `color="#f59e0b"` é passado como prop diretamente no ícone (não via CSS)

**`ReviewCard.tsx`:**
- Trocar import: `import { FiStar } from 'react-icons/fi'` → `import { AiFillStar, AiOutlineStar } from 'react-icons/ai'`
- Novo `renderStars`:
  ```tsx
  const renderStars = (rating: number) =>
    Array.from({ length: 5 }, (_, i) =>
      i < rating
        ? <AiFillStar key={i} size={16} color="#f59e0b" />
        : <AiOutlineStar key={i} size={16} color="#ddd" />
    );
  ```
- Remover as classes `star` e `star filled` dos ícones (não são mais necessárias)

**`ProductReviews.tsx`:**
- Trocar import: `import { FiStar } from 'react-icons/fi'` → `import { AiFillStar, AiOutlineStar } from 'react-icons/ai'`
- Novo `renderStars` (size 20 neste componente):
  ```tsx
  const renderStars = (rating: number) =>
    Array.from({ length: 5 }, (_, i) =>
      i < Math.round(rating)
        ? <AiFillStar key={i} size={20} color="#f59e0b" />
        : <AiOutlineStar key={i} size={20} color="#ddd" />
    );
  ```

**`ProductReviews.css`:**
- As classes `.star` e `.star.filled` ficam obsoletas mas não precisam ser removidas (não causam dano)

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductReviews/ReviewCard.tsx`, `ProductReviews/ProductReviews.tsx`, `ProductReviews/ProductReviews.css` (limpeza opcional)

---

### #4 — Badge "Frete Grátis"

**Problema:** Quando frete = R$0,00, a UI exibe texto genérico "Econômico: R$ 0,00..." sem nenhum destaque visual.

**Lógica — dentro do bloco `{shippingResult && ...}`:**
```tsx
// Substituir apenas o item "cheapest" quando price === 0:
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
- O item `fastest` mantém o comportamento atual (sem badge especial, mesmo se gratuito)

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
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
```

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #5 — Urgência de Estoque Baixo

**Problema:** Produtos com pouco estoque não comunicam escassez.

**Constante (no topo do componente, fora do JSX, após os hooks):**
```tsx
const LOW_STOCK_THRESHOLD = 5;
```

**Valores derivados (useMemo ou cálculo direto, colocado após a definição dos estados e antes do `return`):**
```tsx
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

**JSX — posicionado imediatamente após o `div.size-buttons`, antes do bloco de frete:**
```tsx
{showLowStock && selectedItemStock !== null && (
  <p className="low-stock-badge">
    ⚡ Apenas {selectedItemStock}{' '}
    {selectedItemStock === 1 ? 'unidade restante' : 'unidades disponíveis'} no tamanho {selectedSize}
  </p>
)}
```

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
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
  animation: fadeIn 0.2s ease; /* keyframe fadeIn já existe no CSS */
}
```

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #6 — Sticky CTA com Contexto de Produto

**Contexto:** A `StickyCTABar` é exibida **apenas em mobile** (`@media (min-width: 768px) { display: none }`). Todas as mudanças desta seção são, portanto, visíveis apenas em telas `< 768px`.

**Novas props em `StickyCTABarProps`:**
```tsx
productName?: string;
selectedSize?: string;
selectedColor?: string;
```

**Novo JSX em `StickyCTABar.tsx` — layout atualizado:**
```tsx
<div className={`sticky-cta-bar ${className}`}>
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

    {/* bloco de preço — sem alteração */}
    <div className="sticky-cta-price">
      {hasDiscount && originalPrice ? (
        <>
          <span className="sticky-cta-original-price">{formatCurrency(originalPrice)}</span>
          <span className="sticky-cta-current-price price-discounted">{formatCurrency(price)}</span>
        </>
      ) : (
        <span className="sticky-cta-current-price">{formatCurrency(price)}</span>
      )}
    </div>

    {/* botão — sem alteração */}
    <button ...>...</button>

  </div>
</div>
```

**CSS a adicionar em `StickyCTABar.css`:**
```css
/* Info block do produto */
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
```

**CSS a alterar em `StickyCTABar.css`:**
```css
/* Preço não deve esticar — ajustar para flex-shrink: 0 */
.sticky-cta-price {
  /* manter estilos existentes; adicionar: */
  flex-shrink: 0;
}

/* Botão não deve esticar — remover flex: 1 */
.sticky-cta-button {
  /* trocar flex: 1 por: */
  flex: 0 0 auto;
  min-width: 120px;
}
```

**Chamada atualizada em `ProductDetailsPage.tsx`:**
```tsx
{shouldShowStickyCTA && (
  <StickyCTABar
    price={currentPrice}
    originalPrice={hasDiscount ? product.price : undefined}
    onAddToCart={handleAddToCart}
    disabled={!selectedSize || isSeller}
    disabledMessage={isSeller ? 'Indisponível para vendedores' : 'Selecione um tamanho'}
    productName={product.name}
    selectedSize={selectedSize || undefined}
    selectedColor={selectedColor || undefined}
  />
)}
```
*(Verificar onde `StickyCTABar` é chamado no TSX atual e adicionar as novas props)*

**Arquivos afetados:** `StickyCTABar.tsx`, `StickyCTABar.css`, `ProductDetailsPage.tsx`

---

### #7 — Barras do Histograma de Avaliações (cor)

**Descoberta importante:** O histograma de avaliações **já existe** em `ProductReviews.tsx` (componente `<ProductReviews />`) com a estrutura `.reviews-summary` + `.rating-distribution`. O hook `useProductReviews` já retorna `summary.ratingDistribution`. Nenhuma lógica nova é necessária.

**O único problema visual:** `.rating-bar-fill` usa `background-color: #000` (preto), que é austero e não comunica positividade.

**CSS a alterar em `ProductReviews.css`:**
```css
/* Antes: */
.rating-bar-fill {
  height: 100%;
  background-color: #000;
  transition: width 0.3s ease;
}

/* Depois: */
.rating-bar-fill {
  height: 100%;
  background-color: #f59e0b; /* âmbar — cor das estrelas */
  border-radius: 4px;        /* adicionar arredondamento nas barras */
  transition: width 0.3s ease;
}
```

**Nenhuma outra mudança é necessária no #7.** As estrelas do summary serão atualizadas pelo item #3.

**Arquivos afetados:** `ProductReviews/ProductReviews.css`

---

### #8 — Botão de Compartilhar (Web Share API)

**Lógica — novo estado e handler:**
```tsx
const [shareCopied, setShareCopied] = useState(false);

const handleShare = async () => {
  const url = window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: product.name, url });
    } catch {
      // Usuário cancelou o share nativo — não fazer nada
    }
  } else {
    // Fallback: copiar URL para clipboard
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

**Novos imports necessários:**
```tsx
import { FiHeart, FiShare2, FiCheck } from 'react-icons/fi';
// FiShare2 e FiCheck adicionados ao import existente de FiHeart
```

**JSX — adicionar após `.btn-wishlist` no `.actions-group`:**
```tsx
<button
  className={`btn-share ${shareCopied ? 'copied' : ''}`}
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
```

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
/* Idêntico ao .btn-wishlist em dimensões e comportamento base */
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

/* Estado "link copiado" — verde por 2 segundos */
.btn-share.copied {
  color: #15803d;
  border-color: #bbf7d0;
  background-color: #f0fdf4;
}
```

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #9 — Skeleton Loading (substitui spinner)

**Problema:** O bloco `if (isLoadingProduct)` retorna um spinner genérico centralizado, que não comunica estrutura da página.

**Solução:** substituir inteiramente por um skeleton que replica o layout real da página.

**JSX — estrutura completa do skeleton (substitui o return do `isLoadingProduct`):**

```tsx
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
              {[1,2,3,4].map(i => (
                <div key={i} className="skeleton-box" style={{ width: 60, height: 60, borderRadius: 4, flexShrink: 0 }} />
              ))}
            </div>
          </div>

          {/* Coluna direita — info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingTop: 28 }}>
            {/* Brand + badge */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="skeleton-box" style={{ height: 14, width: 120 }} />
              <div className="skeleton-box" style={{ height: 24, width: 80, borderRadius: 100 }} />
            </div>
            {/* Título */}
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
              {[1,2,3].map(i => (
                <div key={i} className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
              ))}
            </div>
            {/* Tamanho label + botões */}
            <div className="skeleton-box" style={{ height: 14, width: 70, marginTop: 8 }} />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {[1,2,3,4].map(i => (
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

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
/* Skeleton shimmer */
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

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #10 — Toast de Confirmação ao Adicionar ao Carrinho

**Lógica:**
```tsx
// Novo estado:
const [showCartToast, setShowCartToast] = useState(false);

// useEffect para auto-dismiss:
useEffect(() => {
  if (!showCartToast) return;
  const t = setTimeout(() => setShowCartToast(false), 2500);
  return () => clearTimeout(t);
}, [showCartToast]);

// Em handleAddToCart, após addToCart(...):
setShowCartToast(true);
```

**JSX — renderizado como último filho dentro do `<>` externo, antes do fechamento:**
```tsx
{showCartToast && (
  <div className="cart-toast" role="status" aria-live="polite">
    <span className="cart-toast-icon">✓</span>
    <span>Adicionado ao carrinho!</span>
  </div>
)}
```

**CSS a adicionar em `ProductDetailsPage.css`:**
```css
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

/* Mobile: posicionar acima da StickyCTABar (que tem ~56px + padding) */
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

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #11 — Tooltip Customizado nos Tamanhos Esgotados

**Problema:** Tamanhos esgotados usam `title="Tamanho esgotado"` (atributo nativo), que renderiza tooltip estilo OS sem controle visual.

**Solução:** Usar o componente `<Tooltip>` já existente em `@components/common/Tooltip`.

**Import a adicionar em `ProductDetailsPage.tsx`:**
```tsx
// Já existe: import { Tooltip } from '@components/common/Tooltip';
// (verificar se já está importado; se não, adicionar)
```

**JSX — alterar o mapeamento de `sizesToShow`:**
```tsx
// Antes (tamanho out-of-stock):
<button
  key={size}
  className={`size-btn ... out-of-stock`}
  disabled={!isAvailable}
  title="Tamanho esgotado"
  ...
>
  {size}
</button>

// Depois:
{isOutOfStock ? (
  <Tooltip key={size} content="Esgotado no momento" placement="top">
    <button
      className="size-btn out-of-stock"
      disabled
      onClick={undefined}
    >
      {size}
    </button>
  </Tooltip>
) : (
  <button key={size} className={`size-btn ${selectedSize === size ? 'active' : ''}`} ...>
    {size}
  </button>
)}
```

**Importante:** O `<Tooltip>` envolve o botão em um `<span className="tooltip-trigger">`. O botão preserva seus estilos normalmente pois o span não interfere no layout. Remover o atributo `title` dos botões `out-of-stock`.

**Nenhum CSS novo necessário** — o `Tooltip` usa seus próprios estilos de `Tooltip.css` (portal, `z-index: 10000`).

**Arquivos afetados:** `ProductDetailsPage.tsx`

---

## Arquivos Impactados (resumo)

| Arquivo | Itens |
|---------|-------|
| `src/pages/product/ProductDetailsPage.tsx` | #1, #2, #3, #4, #5, #6, #7, #8, #9, #10, #11 |
| `src/pages/product/ProductDetailsPage.css` | #1, #4, #5, #8, #9, #10 |
| `src/components/product/StickyCTABar/StickyCTABar.tsx` | #6 |
| `src/components/product/StickyCTABar/StickyCTABar.css` | #6 |
| `src/components/product/ProductReviews/ReviewCard.tsx` | #3 |
| `src/components/product/ProductReviews/ProductReviews.tsx` | #3 |
| `src/components/product/ProductReviews/ProductReviews.css` | #3 (limpeza), #7 |

---

## Responsividade

Breakpoints do projeto (referência dos arquivos existentes):

| Nome | Regra CSS | Contexto |
|------|-----------|----------|
| Mobile pequeno | `max-width: 480px` | Telas 320–480px (iPhone SE, Android compacto) |
| Mobile | `max-width: 767px` | Telas até 767px |
| Tablet | `768px–992px` | iPad portrait, tablets Android |
| Desktop | `min-width: 993px` | Laptop, monitor |
| Desktop grande | `min-width: 1280px` | Monitor HD |

O `product-main` já passa para 1 coluna em `≤ 992px` (CSS existente).
A `StickyCTABar` já oculta em `≥ 768px` (CSS existente).

---

### #1 — Validação Inline: sem ajuste necessário
A mensagem de erro (`.size-error-message`) e os botões de tamanho são elementos de largura natural — sem largura fixa — e se adaptam a qualquer viewport sem CSS adicional.

---

### #4 — Badge Frete Grátis: texto longo em mobile

O texto "Frete grátis — até 5 dias úteis (Correios PAC)" pode ser longo em telas estreitas. Adicionar `flex-wrap: wrap` e ajustar `align-items`:

```css
/* Adicionar ao bloco existente de .shipping-free-badge */
@media (max-width: 480px) {
  .shipping-free-badge {
    align-items: flex-start; /* ícone alinha ao topo quando texto quebra linha */
    font-size: 0.8125rem;
  }
}
```

---

### #5 — Urgência de Estoque: texto longo em mobile

Idem ao #4 — o texto "Apenas X unidades disponíveis no tamanho GG" pode ser longo:

```css
@media (max-width: 480px) {
  .low-stock-badge {
    align-items: flex-start;
    font-size: 0.75rem;
  }
}
```

---

### #6 — Sticky CTA: layout em telas muito estreitas

A barra é visível apenas em `< 768px`. Com o novo bloco de info, a linha `[info] [preço] [botão]` precisa caber em 320px.

**Cálculo para 320px:**
- Padding do bar: `1rem` cada lado → área útil = 288px
- Gap entre elementos: `1rem` × 2 = 32px
- Preço: ~70px fixo (`flex-shrink: 0`)
- Botão: `min-width: 120px`
- Info restante: `288 - 32 - 70 - 120 = 66px` → OK com `overflow: hidden` + `text-overflow: ellipsis`

Para garantir no extremo (320px), adicionar ao `StickyCTABar.css`:

```css
/* Telas muito estreitas: reduzir padding e gaps */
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

---

### #8 — Share Button: 4 botões no `.actions-group`

**O problema:** com 4 botões (`btn-buy flex:2`, `btn-add-cart flex:2`, `btn-wishlist 56px`, `btn-share 56px`) em telas < 480px, os botões de ação ficam estreitos demais para o texto uppercase.

**Cálculo para 360px (sem ajuste):**
- Área útil: ~328px, gap `1rem` × 3 = 48px, 2 × 56px = 112px
- Sobra para 2 × flex:2: `328 - 48 - 112 = 168px` → 84px cada
- `"ADICIONAR AO CARRINHO"` a `0.875rem` uppercase ≈ 147px → **não cabe**

**Solução — grid de 2 linhas em mobile ≤ 480px:**

```css
/* Adicionar em ProductDetailsPage.css */
@media (max-width: 480px) {
  .actions-group {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto;
    gap: 0.5rem;
  }

  /* Linha 1: os dois botões principais (1 coluna cada) */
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

  /* Linha 2: wishlist e share lado a lado, largura total da coluna */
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

**Resultado visual em 360px:**
```
┌─────────────────┬──────────────────┐
│  COMPRAR AGORA  │ ADICIONAR AO     │  ← linha 1: cada célula ~164px
│                 │ CARRINHO         │
├─────────────────┼──────────────────┤
│       ♡         │       ⬆          │  ← linha 2: ícones espaçosos
└─────────────────┴──────────────────┘
```

**Entre 481px e 767px (tablet portrait):** layout original em flex funciona bem, sem ajuste necessário. A área útil de ~430–700px distribui 4 botões confortavelmente.

---

### #9 — Skeleton: `paddingTop` condicional por breakpoint

O `paddingTop: 28` da coluna de info serve para alinhar com o topo da galeria de imagens no desktop (onde a galeria tem um offset causado pelos thumbnails laterais). Em mobile (1 coluna), esse padding não faz sentido.

**Substituir** o `style={{ paddingTop: 28 }}` inline por uma classe CSS:

```tsx
// No JSX do skeleton, trocar:
// style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingTop: 28 }}
// por:
className="skeleton-info-col"
// (manter os outros filhos do div normalmente)
```

```css
/* Adicionar em ProductDetailsPage.css */
.skeleton-info-col {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 28px; /* alinha com o topo da galeria no desktop */
}

/* Em mobile (1 coluna), remover padding extra */
@media (max-width: 992px) {
  .skeleton-info-col {
    padding-top: 0;
  }
}
```

---

### #10 — Toast: posicionamento por breakpoint

Já especificado no item #10:
- **Desktop / tablet** (`≥ 768px`): `position: fixed; top: 1.5rem; right: 1.5rem` — canto superior direito
- **Mobile** (`≤ 767px`): `bottom: 5.5rem; left: 1rem; right: 1rem` — acima da `StickyCTABar`, centralizado

---

### #11 — Tooltip em touch (mobile/tablet)

O componente `<Tooltip>` usa `onMouseEnter`/`onMouseLeave` — eventos que **não disparam em dispositivos touch**. Em mobile/tablet, o usuário não verá o tooltip ao tentar tocar em um tamanho esgotado.

**Decisão:** aceitar como está. O visual do tamanho esgotado (`.size-btn.out-of-stock`: cor `#999`, fundo `#f5f5f5`, linha diagonal cruzando) já é um padrão universalmente reconhecido no e-commerce para "indisponível". O tooltip é uma melhoria incremental para desktop.

**Para não deixar o usuário sem feedback em touch:** adicionar um pequeno texto estático abaixo do grupo de tamanhos que aparece **apenas quando há tamanhos esgotados** e o usuário está em mobile. Isso é feito via CSS + elemento sempre presente no DOM (sem lógica JS adicional):

```tsx
{/* JSX: após o div.size-buttons, visível apenas em mobile via CSS */}
{outOfStockSizes.length > 0 && (
  <p className="out-of-stock-hint">
    Tamanhos riscados estão esgotados no momento
  </p>
)}
```

```css
/* Desktop: ocultar (tooltip já cobre isso) */
.out-of-stock-hint {
  display: none;
}

/* Mobile/tablet: exibir hint estático */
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

### Itens sem ajuste de responsividade necessário

| Item | Motivo |
|------|--------|
| #1 Validação inline | Elementos inline/flex naturais, sem largura fixa |
| #2 Comprar Agora | Lógica pura, sem visual |
| #3 Estrelas | Ícones inline, seguem o fluxo natural do texto |
| #7 Barras do histograma | `.rating-distribution` já tem `@media (max-width: 768px)` no CSS existente |
| #8 Share (tablet+desktop) | Com `≥ 481px` a área é suficiente; ajuste só para `≤ 480px` |

---

## Dependências entre itens

| Dependência | Descrição |
|-------------|-----------|
| #2 depende de #1 | `handleBuy` usa o retorno `boolean` de `handleAddToCart`; implementar #1 primeiro |
| #6 depende de nenhum | Independente; pode ser feito em qualquer ordem |
| #3 e #7 coordenados | Ambos tocam `ProductReviews.tsx`/`ProductReviews.css`; fazer no mesmo passo evita conflito |
| Demais | Independentes entre si |

---

## Riscos

| Item | Risco | Mitigação |
|------|-------|-----------|
| #8 Web Share API | Não disponível em desktop antigo e Firefox < 75 | Fallback via `navigator.clipboard.writeText` implementado |
| #10 Toast mobile | Pode sobrepor StickyCTABar em mobile | CSS `@media` posiciona toast acima da bar (bottom: 5.5rem) |
| #2 Checkout | `navigate('/checkout')` requer que o cart tenha items | `handleAddToCart` é chamado antes; itens estarão no CartContext ao navegar |
| #9 Skeleton | `aspect-ratio: 3/4` pode não ser suportado em browsers muito antigos | Projeto já usa React 19 + vite; target moderno, sem preocupação |

---

## Não está no escopo

- Galeria filtrada por cor (imagens não estão vinculadas a variantes de cor no banco)
- Redesenho de layout ou estrutura da página
- Novas integrações de API ou alterações no fluxo de checkout
- Modificação do hook `useProductReviews`
