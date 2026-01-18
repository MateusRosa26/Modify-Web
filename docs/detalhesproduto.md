# Alterações da Branch `descricaoproduto2` - Documentação Técnica Completa

## 📋 Resumo Geral

Esta branch contém melhorias significativas na página de detalhes do produto (`ProductDetailsPage`), incluindo novos componentes, refatorações de interface e melhorias de UX.

### Estatísticas
- **Total de commits:** 20
- **Arquivos modificados:** 36
- **Linhas adicionadas:** 3.312
- **Linhas removidas:** 282
- **Arquivos novos:** 27
- **Período:** 16-17 de Janeiro de 2026
- **Autor:** Medawar

---

## 🎯 Visão Geral das Alterações

### Principais Componentes Criados
1. **ImageGallery** - Galeria de imagens com thumbnail e visualização fullscreen
2. **ProductReviews** - Sistema de avaliações de produtos
3. **StickyCTABar** - Barra fixa de CTA para mobile
4. **MaterialBadge** - Badge de material do produto
5. **StockIndicator** - Indicador de estoque
6. **DescriptionHighlights** - Destaques da descrição

### Principais Hooks Criados
1. **use-product-reviews.ts** - Hook para gerenciar reviews
2. **use-product-stock.ts** - Hook para gerenciar estoque
3. **use-sticky-cta.ts** - Hook para gerenciar CTA fixa

### Principais Refatorações
1. Substituição de ícones SVG por `react-icons`
2. Implementação de accordion para organização de informações
3. Badges dinâmicos de qualidade baseados em dados
4. Layout responsivo com Flexbox e media queries
5. Melhorias no tratamento de erros

---

## 📝 Detalhamento Técnico por Commit

### Commit 1: **856bbef** - 2026-01-17
**Atualização da seção de cuidados no ProductDetailsPage**

#### Arquivo Alterado: `src/pages/product/ProductDetailsPage.tsx`

**Alteração Específica:**
No accordion de cuidados, a mensagem quando `cuidados_conservacao` não está disponível foi alterada:

**ANTES:**
```tsx
{product.cuidados_conservacao || 'Nenhuma informação de cuidados disponível.'}
```

**DEPOIS:**
```tsx
{product.cuidados_conservacao || 'Confira a etiqueta do produto para instruções específicas de cuidados. Para dicas adicionais, visite o nosso guia do usuário.'}
```

**Localização exata no arquivo:** Linha ~431, dentro do accordion-section com key 'cuidados'

---

### Commit 2: **c044be5** - 2026-01-17
**Atualização do label de cor no ProductDetailsPage**

#### Arquivo Alterado: `src/pages/product/ProductDetailsPage.tsx`

**Alteração Específica:**
No label de seleção de cores, foi removido o texto "Cor:" deixando apenas a cor selecionada:

**ANTES:**
```tsx
<label>Cor: <strong>{selectedColor}</strong></label>
```

**DEPOIS:**
```tsx
<label><strong>{selectedColor}</strong></label>
```

**Localização exata no arquivo:** Linha ~293, dentro do selection-group para cores

---

### Commit 3: **309a97d** - 2026-01-17
**Substituição do ícone SVG de coração por componente FiHeart do react-icons**

#### Arquivos Alterados:
1. `src/components/marketplace/Cards/ProductCard.tsx`
2. `src/components/marketplace/Cards/StoreCard.tsx`
3. `src/pages/product/ProductDetailsPage.tsx`

**Alteração em ProductCard.tsx:**
**ANTES:** (presumivelmente um SVG inline ou componente)

**DEPOIS:**
```tsx
import { FiHeart } from 'react-icons/fi';

// No JSX do botão de favoritos:
<FiHeart size={20} fill={favorited ? "currentColor" : "none"} />
```

**Alteração em StoreCard.tsx:**
Similar ao ProductCard, substituir ícone SVG por:
```tsx
import { FiHeart } from 'react-icons/fi';
<FiHeart size={20} fill={favorited ? "currentColor" : "none"} />
```

**Alteração em ProductDetailsPage.tsx:**
**ANTES:** (SVG inline)

**DEPOIS:**
```tsx
import { FiHeart } from 'react-icons/fi';

// No botão de wishlist (linha ~349):
<FiHeart size={24} fill={favorited ? "currentColor" : "none"} />
```

**Dependência necessária:** `react-icons` deve estar instalado (`npm install react-icons`)

---

### Commit 4: **9c00467** - 2026-01-17
**Refatoração de estilos e layout de botões no ProductDetailsPage**

#### Arquivos Alterados:
1. `src/pages/product/ProductDetailsPage.css`
2. `src/pages/product/ProductDetailsPage.tsx`

**Alteração no CSS (`ProductDetailsPage.css`):**

Adicionar estilos para o botão de guia de tamanhos:

```css
.btn-link.btn-size-guide-link {
  margin-left: auto;
  align-self: flex-end;
  background: none;
  background-color: transparent;
  border: none;
  color: #171717;
}

.btn-link.btn-size-guide-link:hover {
  background: none;
  background-color: transparent;
  color: #000;
}
```

**Alteração no TSX (`ProductDetailsPage.tsx`):**

No JSX da seção de tamanhos (linha ~330), alterar de:
```tsx
<button className="btn-size-guide" onClick={() => setIsSizeModalOpen(true)}>
  Tabela de tamanhos
</button>
```

Para:
```tsx
<button className="btn-link btn-size-guide-link" onClick={() => setIsSizeModalOpen(true)}>
  Guia de tamanhos
</button>
```

---

### Commit 5: **d233492** - 2026-01-16
**Melhorias no layout do header da marca e lógica de badge de qualidade**

#### Arquivos Alterados:
1. `src/pages/product/ProductDetailsPage.css`
2. `src/pages/product/ProductDetailsPage.tsx`

**Alteração no CSS (`ProductDetailsPage.css`):**

Ajustar o `.brand-header` para melhor alinhamento:

```css
.brand-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
```

**Alteração no TSX (`ProductDetailsPage.tsx`):**

Adicionar lógica dinâmica para badges de qualidade (linhas ~236-259):

```tsx
{/* Quality Badge */}
{product.quality?.quality_levels && (() => {
  const levelName = product.quality.quality_levels.name?.toLowerCase();
  let badgeClass = 'badge quality-badge';
  
  // Mapear o nome do nível para a classe CSS correspondente
  if (levelName === 'basico') {
    badgeClass += ' quality-badge-basico';
  } else if (levelName === 'qualidade') {
    badgeClass += ' quality-badge-qualidade';
  } else if (levelName === 'premium') {
    badgeClass += ' quality-badge-premium';
  } else if (levelName === 'alta_qualidade' || levelName === 'alta qualidade') {
    badgeClass += ' quality-badge-alta-qualidade';
  } else if (levelName === 'luxo') {
    badgeClass += ' quality-badge-luxo';
  }
  
  return (
    <span className={badgeClass} title={product.quality.quality_levels.description || undefined}>
      {product.quality.quality_levels.display_name}
    </span>
  );
})()}
```

---

### Commit 6: **6866424** - 2026-01-16
**Refatoração da implementação de badge de qualidade**

Esta alteração refina a lógica já adicionada no commit anterior. A implementação final está no commit 5.

---

### Commit 7: **08aba3a** - 2026-01-16
**Refatoração de cores e estilos de badge de qualidade**

#### Arquivos Alterados:
1. `tailwind.config.js`
2. `src/pages/product/ProductDetailsPage.css`

**Alteração em `tailwind.config.js`:**

Adicionar cores para badges de qualidade no objeto `theme.extend.colors`:

```javascript
// Sistema de badges de qualidade - Tags de qualidade dos produtos
qualityBadge: {
  basico: "#9E9E9E",        // Básico - Cinza claro
  qualidade: "#A3B18A",     // Qualidade - Verde oliva
  premium: "#C58F5C",       // Premium - Marrom claro
  altaQualidade: "#112300", // Alta Qualidade - Verde muito escuro
  luxo: "#0B1F3A",          // Luxo - Azul muito escuro
  luxoBorder: "#E5E4E2",    // Borda do Luxo - Cinza muito claro
},

// Cores de texto para badges de qualidade
qualityBadgeText: {
  light: "#FFFFFF",         // Texto claro para Alta Qualidade e Luxo
},
```

**Alteração em `ProductDetailsPage.css`:**

Adicionar estilos para cada variação de badge:

```css
/* Quality Badge - Hierarquia visual: menor que Material Badge */
.quality-badge {
  font-size: 0.8125rem;
}

/* Quality Badge Variations */
.quality-badge-basico {
  background-color: #9E9E9E;
  border-color: #9E9E9E;
  color: #171717; /* neutral-900 */
  font-weight: 800; /* font-extrabold */
}

.quality-badge-qualidade {
  background-color: #A3B18A;
  border-color: #A3B18A;
  color: #171717; /* neutral-900 */
  font-weight: 800; /* font-extrabold */
}

.quality-badge-premium {
  background-color: #C58F5C;
  border-color: #C58F5C;
  color: #171717; /* neutral-900 */
  font-weight: 800; /* font-extrabold */
}

.quality-badge-alta-qualidade {
  background-color: #112300;
  border-color: #112300;
  color: #FFFFFF;
  font-weight: 700;
}

.quality-badge-luxo {
  background-color: #0B1F3A;
  border-color: #E5E4E2;
  color: #FFFFFF;
  font-weight: 700;
}
```

---

### Commit 8-9: **d4b9bf6**, **4ed9187** - 2026-01-16
Esses commits foram refinamentos da implementação do badge de qualidade, consolidadas nos commits 5 e 7.

---

### Commit 10: **063e5d1** - 2026-01-16
**Remoção de seções detalhadas do ProductDetailsPage**

#### Arquivo Alterado: `src/pages/product/ProductDetailsPage.tsx`

**Seções removidas:**
- Destaques de descrição (`DescriptionHighlights`)
- Especificações de qualidade detalhadas fora do accordion
- Detalhes de exclusividade

**Mantido:**
- Reviews (`ProductReviews`)
- Galeria de imagens (`ImageGallery`)
- Accordion com todas as informações organizadas

---

### Commits 11-13: **3cf32aa**, **1bddbfa**, **4d9daf9** - 2026-01-16
**Implementação do Accordion de Detalhes do Produto**

#### Arquivos Alterados:
1. `src/pages/product/ProductDetailsPage.css`
2. `src/pages/product/ProductDetailsPage.tsx`

**CSS Completo para Accordion (`ProductDetailsPage.css`):**

```css
/* Product Details Accordion */
.product-details-accordion {
  margin-top: 2rem;
  border-top: 1px solid #000;
}

.accordion-section {
  border-bottom: 1px solid #000;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.accordion-section:hover {
  background-color: #fafafa;
}

.accordion-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 0;
}

.accordion-header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: #000;
}

.accordion-icon {
  font-size: 1.5rem;
  font-weight: 400;
  color: #000;
  line-height: 1;
  user-select: none;
}

.accordion-content {
  padding-bottom: 1.5rem;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.accordion-content .description {
  font-size: 0.875rem;
  line-height: 1.6;
  color: #333;
}

.accordion-content .quality-explanatory-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-top: 1rem;
}

.accordion-content .quality-card {
  background: #fff;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 1rem;
}

.accordion-content .quality-card-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.accordion-content .quality-card-header .icon {
  font-size: 1.25rem;
}

.accordion-content .quality-card-header h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: #000;
}

.accordion-content .quality-card-content {
  font-size: 0.875rem;
  line-height: 1.5;
  color: #666;
  margin: 0;
}
```

**TSX do Accordion (`ProductDetailsPage.tsx`):**

```tsx
// Estado no componente (linha ~21):
const [expandedSection, setExpandedSection] = useState<string | null>(null);

// JSX do Accordion (linhas ~353-448):
<div className="product-details-accordion">
  {/* Descrição */}
  <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'descricao' ? null : 'descricao')}>
    <div className="accordion-header">
      <h3>Descrição</h3>
      <span className="accordion-icon">{expandedSection === 'descricao' ? '−' : '+'}</span>
    </div>
    {expandedSection === 'descricao' && (
      <div className="accordion-content">
        <div className="description">
          {product.description || 'Nenhuma descrição disponível.'}
        </div>
      </div>
    )}
  </div>

  {/* Especificações */}
  <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'especificacoes' ? null : 'especificacoes')}>
    <div className="accordion-header">
      <h3>Especificações</h3>
      <span className="accordion-icon">{expandedSection === 'especificacoes' ? '−' : '+'}</span>
    </div>
    {expandedSection === 'especificacoes' && (
      <div className="accordion-content">
        {product.quality && (
          <div className="quality-explanatory-grid">
            <div className="quality-card">
              <div className="quality-card-header">
                <span className="icon">✨</span>
                <h4>Acabamento</h4>
              </div>
              <p className="quality-card-content">
                {product.quality.finishing?.map(f => f.params.display_name).join(', ') || 'Processo de acabamento padrão de alta qualidade.'}
              </p>
            </div>

            <div className="quality-card">
              <div className="quality-card-header">
                <span className="icon">🚀</span>
                <h4>Desempenho</h4>
              </div>
              <p className="quality-card-content">
                {product.quality.performance?.map(p => p.params.display_name).join(', ') || 'Desenvolvido para durabilidade e conforto no uso diário.'}
              </p>
            </div>

            <div className="quality-card">
              <div className="quality-card-header">
                <span className="icon">🛠️</span>
                <h4>Construção</h4>
              </div>
              <p className="quality-card-content">
                {product.quality.construction?.map(c => c.params.display_name).join(', ') || 'Técnicas de costura e montagem avançadas.'}
              </p>
            </div>

            <div className="quality-card">
              <div className="quality-card-header">
                <span className="icon">🧶</span>
                <h4>Tecido e Matéria-prima</h4>
              </div>
              <p className="quality-card-content">
                {product.quality.fabric_matrix?.display_name || 'Material selecionado'} com gramatura de nível {product.quality.grammage_points || 0}/10.
              </p>
            </div>
          </div>
        )}
      </div>
    )}
  </div>

  {/* Cuidados */}
  <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'cuidados' ? null : 'cuidados')}>
    <div className="accordion-header">
      <h3>Cuidados</h3>
      <span className="accordion-icon">{expandedSection === 'cuidados' ? '−' : '+'}</span>
    </div>
    {expandedSection === 'cuidados' && (
      <div className="accordion-content">
        <div className="description">
          {product.cuidados_conservacao || 'Confira a etiqueta do produto para instruções específicas de cuidados. Para dicas adicionais, visite o nosso guia do usuário.'}
        </div>
      </div>
    )}
  </div>

  {/* Avaliações */}
  <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'avaliacoes' ? null : 'avaliacoes')}>
    <div className="accordion-header">
      <h3>Avaliações</h3>
      <span className="accordion-icon">{expandedSection === 'avaliacoes' ? '−' : '+'}</span>
    </div>
    {expandedSection === 'avaliacoes' && (
      <div className="accordion-content">
        {id && <ProductReviews productId={id} initialDisplayCount={10} />}
      </div>
    )}
  </div>
</div>
```

---

### Commit 14: **2692aab** - 2026-01-16
**Atualização de estilização do preço atual**

#### Arquivo Alterado: `src/pages/product/ProductDetailsPage.css`

**Alteração no CSS:**

```css
.current-price {
  font-size: 1.5rem;
  font-weight: 600;
  color: #000;
}
```

---

### Commit 15: **5312f7c** - 2026-01-16
**Adição de Google Fonts e refatoração de layout de preços**

#### Arquivos Alterados:
1. `index.html`
2. `src/pages/product/ProductDetailsPage.css`
3. `src/pages/product/ProductDetailsPage.tsx`

**Alteração em `index.html`:**

Adicionar dentro do `<head>` (antes do fechamento `</head>`):

```html
<!-- Google Fonts - Inter -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
```

**Alteração em `ProductDetailsPage.css`:**

Atualizar a fonte padrão:

```css
.product-details-page {
  padding-top: 2rem;
  padding-bottom: 4rem;
  background-color: #fff;
  color: #1a1a1a;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
```

**Alteração em `ProductDetailsPage.tsx`:**

A estrutura do layout de preços foi organizada em um flexbox (já implementado no código final).

---

### Commit 16: **ccf3d99** - 2026-01-16
**Refatoração de layout do ProductDetailsPage**

#### Arquivos Alterados:
1. `src/pages/product/ProductDetailsPage.css`
2. `src/pages/product/ProductDetailsPage.tsx`

**CSS para layout flexbox:**

```css
.product-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 0.5rem;
}

.pricing-block {
  flex-shrink: 0;
  text-align: right;
}

@media (max-width: 768px) {
  .product-title-row {
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
  }

  .pricing-block {
    text-align: left;
    align-items: flex-start;
  }
}
```

---

### Commit 17: **cf2dc5f** - 2026-01-16
**Adição de documentação detalhada e atualizações CSS**

Este commit adicionou documentação em `docs/ESTRUTURA_COMPLETA_PAGINA_PRODUTO.md` (arquivo novo).

As atualizações CSS já estão documentadas nos commits anteriores.

---

### Commit 18: **ef35415** - 2026-01-16
**Refatoração de CSS e lógica de conversão de seller ID**

#### Arquivos Alterados:
1. `src/components/product/ImageGallery/ImageGallery.css`
2. `src/pages/product/ProductDetailsPage.css`
3. `src/pages/product/ProductDetailsPage.tsx`
4. `src/utils/analytics/seller-id-converter.ts`

**Alteração em `seller-id-converter.ts`:**

A lógica foi refatorada para usar cache e melhor tratamento de erros:

```typescript
import { supabase } from '../../lib/supabase';

// Cache simples para evitar queries repetidas
const conversionCache = new Map<string, string | null>();
const failedConversions = new Set<string>();

/**
 * Converte seller_profiles.id para users.id para uso em analytics
 */
export async function convertSellerIdForAnalytics(sellerProfileId: string): Promise<string | null> {
  // Se já tentamos e falhou, não tentar novamente na mesma sessão
  if (failedConversions.has(sellerProfileId)) {
    return null;
  }

  // Se já temos no cache, retornar
  if (conversionCache.has(sellerProfileId)) {
    return conversionCache.get(sellerProfileId) || null;
  }

  try {
    // Buscar o user_id correspondente ao seller_profiles.id
    // Usa .maybeSingle() para não lançar erro quando não encontra (RLS ou não existe)
    const { data: sellerProfile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('user_id')
      .eq('id', sellerProfileId)
      .maybeSingle();
      
    if (profileError) {
      // Não logar erros comuns de RLS/permissão para evitar spam no console
      if (profileError.code !== 'PGRST116' && profileError.code !== '406') {
        console.warn(`⚠️ Erro ao buscar seller_profile para seller_id ${sellerProfileId}:`, profileError.message);
      }
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }
    
    if (!sellerProfile || !sellerProfile.user_id) {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    // Verificar se o user_id existe na tabela users e é um vendedor
    const { data: sellerUser, error: userError } = await supabase
      .from('users')
      .select('id, user_type')
      .eq('id', sellerProfile.user_id)
      .maybeSingle();
      
    if (userError) {
      if (userError.code !== 'PGRST116' && userError.code !== '406') {
        console.warn(`⚠️ Erro ao buscar user para user_id ${sellerProfile.user_id}:`, userError.message);
      }
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }
    
    if (!sellerUser || sellerUser.user_type !== 'SELLER') {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    // ✅ Retornar o user_id correto para analytics e cachear
    conversionCache.set(sellerProfileId, sellerProfile.user_id);
    return sellerProfile.user_id;
    
  } catch (error) {
    failedConversions.add(sellerProfileId);
    conversionCache.set(sellerProfileId, null);
    if (error instanceof Error && !error.message.includes('PGRST116') && !error.message.includes('406')) {
      console.warn(`⚠️ Erro inesperado ao converter seller ID ${sellerProfileId}:`, error);
    }
    return null;
  }
}
```

**Uso no ProductDetailsPage.tsx:**

```tsx
useEffect(() => {
  if (product && product.seller_id && !hasTrackedView.current) {
    const trackView = async () => {
      try {
        const userId = await convertSellerIdForAnalytics(product.seller_id);

        if (!userId) {
          return;
        }

        await trackProductView(product.id, userId, {
          product_name: product.name,
          product_price: product.sale_price || product.price,
          category_id: product.category_id,
          subcategory_id: product.subcategory_id
        });

        hasTrackedView.current = true;
        console.log('✅ [ProductDetailsPage] product_view trackeado');
      } catch (error) {
        console.error('❌ Erro ao trackear product_view:', error);
      }
    };

    trackView();
  }
}, [product, trackProductView]);
```

---

### Commit 19: **7e371fc** - 2026-01-16
**Adição de componentes de review e galeria de imagens**

Este é o commit mais extenso, criando vários componentes novos. Vou detalhar cada um:

---

#### **Componente 1: ImageGallery**

**Arquivos criados:**
- `src/components/product/ImageGallery/ImageGallery.tsx`
- `src/components/product/ImageGallery/ImageGallery.css`
- `src/components/product/ImageGallery/index.ts`

**Estrutura do `ImageGallery.tsx`:**

```typescript
import React, { useState, useEffect, useCallback } from 'react';
import './ImageGallery.css';

export interface ProductImage {
  id: string;
  image: string;
  alt_text?: string | null;
  is_primary: boolean;
  order?: number | null;
}

export interface ImageGalleryProps {
  images: ProductImage[];
  productName: string;
  discountPercentage?: number;
  initialImageIndex?: number;
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  productName,
  discountPercentage,
  initialImageIndex = 0
}) => {
  const [selectedIndex, setSelectedIndex] = useState(initialImageIndex);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);

  // Ordenar imagens por order
  const sortedImages = React.useMemo(() => {
    return [...images].sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [images]);

  // Atualizar índice selecionado quando initialImageIndex mudar
  useEffect(() => {
    if (initialImageIndex >= 0 && initialImageIndex < sortedImages.length) {
      setSelectedIndex(initialImageIndex);
    }
  }, [initialImageIndex, sortedImages.length]);

  const selectedImage = sortedImages[selectedIndex] || sortedImages[0];

  // Navegação por setas (fullscreen)
  const handlePrevious = useCallback(() => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : sortedImages.length - 1));
  }, [sortedImages.length]);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) => (prev < sortedImages.length - 1 ? prev + 1 : 0));
  }, [sortedImages.length]);

  // Navegação por teclado (fullscreen)
  useEffect(() => {
    if (!isFullscreenOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        handlePrevious();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'Escape') {
        setIsFullscreenOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenOpen, handlePrevious, handleNext]);

  // Abrir fullscreen ao clicar na imagem principal
  const handleImageClick = () => {
    setIsFullscreenOpen(true);
  };

  // Fechar fullscreen ao clicar no overlay
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      setIsFullscreenOpen(false);
    }
  };

  if (sortedImages.length === 0) {
    return (
      <div className="image-gallery">
        <div className="no-image-placeholder">Sem imagem disponível</div>
      </div>
    );
  }

  return (
    <>
      <div className="image-gallery">
        {/* Thumbnails */}
        <div className="thumbnails">
          {sortedImages.map((img, index) => (
            <button
              key={img.id}
              className={`thumbnail ${selectedIndex === index ? 'active' : ''}`}
              onClick={() => setSelectedIndex(index)}
              aria-label={`Ver imagem ${index + 1} de ${sortedImages.length}`}
              type="button"
            >
              <img src={img.image} alt={img.alt_text || `${productName} - Imagem ${index + 1}`} loading="lazy" />
            </button>
          ))}
        </div>

        {/* Main Image */}
        <div className="main-image-wrapper">
          <div
            className="main-image"
            onClick={handleImageClick}
          >
            {selectedImage && (
              <img
                src={selectedImage.image}
                alt={selectedImage.alt_text || productName}
                loading="eager"
              />
            )}
          </div>
          
          {discountPercentage && discountPercentage > 0 && (
            <div className="discount-tag">-{discountPercentage}%</div>
          )}
        </div>
      </div>

      {/* Fullscreen Modal */}
      {isFullscreenOpen && (
        <div className="fullscreen-modal" onClick={handleOverlayClick}>
          <button
            className="fullscreen-close"
            onClick={() => setIsFullscreenOpen(false)}
            aria-label="Fechar visualização em tela cheia"
            type="button"
          >
            ✕
          </button>
          
          <button
            className="fullscreen-nav fullscreen-prev"
            onClick={handlePrevious}
            aria-label="Imagem anterior"
            type="button"
          >
            ‹
          </button>
          
          <button
            className="fullscreen-nav fullscreen-next"
            onClick={handleNext}
            aria-label="Próxima imagem"
            type="button"
          >
            ›
          </button>

          <div className="fullscreen-image-wrapper">
            <img
              src={selectedImage.image}
              alt={selectedImage.alt_text || productName}
              className="fullscreen-image"
            />
          </div>

          <div className="fullscreen-indicator">
            {selectedIndex + 1} / {sortedImages.length}
          </div>
        </div>
      )}
    </>
  );
};
```

**CSS do ImageGallery (`ImageGallery.css`):**

```css
.image-gallery {
  display: flex;
  gap: 1.5rem;
  align-items: flex-start;
}

.thumbnails {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 80px;
  flex-shrink: 0;
}

.thumbnail {
  width: 80px;
  height: 106px;
  border: 1px solid #e5e5e5;
  cursor: pointer;
  overflow: hidden;
  transition: all 0.2s;
  border-radius: 4px;
  background: none;
  border: 1px solid #e5e5e5;
  padding: 0;
}

.thumbnail.active {
  border-color: #000;
  border-width: 2px;
}

.thumbnail img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.main-image-wrapper {
  flex: 1;
  position: relative;
  max-width: 100%;
}

.main-image {
  position: relative;
  cursor: pointer;
}

.main-image img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 8px;
}

.discount-tag {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background-color: #e31b23;
  color: #fff;
  padding: 0.25rem 0.5rem;
  font-weight: 700;
  font-size: 0.875rem;
  border-radius: 2px;
}

/* Fullscreen Modal */
.fullscreen-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.95);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.fullscreen-image-wrapper {
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fullscreen-image {
  max-width: 100%;
  max-height: 90vh;
  object-fit: contain;
}

.fullscreen-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 1.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  z-index: 10000;
}

.fullscreen-close:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.5);
}

.fullscreen-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  z-index: 10000;
}

.fullscreen-prev {
  left: 1rem;
}

.fullscreen-next {
  right: 1rem;
}

.fullscreen-nav:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.5);
}

.fullscreen-indicator {
  position: absolute;
  bottom: 2rem;
  left: 50%;
  transform: translateX(-50%);
  color: white;
  background: rgba(0, 0, 0, 0.5);
  padding: 0.5rem 1rem;
  border-radius: 20px;
  font-size: 0.875rem;
}

@media (max-width: 768px) {
  .image-gallery {
    flex-direction: column;
  }

  .thumbnails {
    flex-direction: row;
    width: 100%;
    overflow-x: auto;
  }

  .thumbnail {
    flex-shrink: 0;
  }
}
```

**Index do ImageGallery (`index.ts`):**

```typescript
export { ImageGallery } from './ImageGallery';
export type { ImageGalleryProps, ProductImage } from './ImageGallery';
```

**Uso no ProductDetailsPage.tsx:**

```tsx
import { ImageGallery } from '@components/product';

// No JSX (linhas ~200-215):
{product.images && product.images.length > 0 ? (
  <ImageGallery
    images={product.images}
    productName={product.name}
    discountPercentage={hasDiscount ? discountPercentage : undefined}
    initialImageIndex={
      product.images.findIndex(img => img.is_primary) >= 0
        ? product.images.findIndex(img => img.is_primary)
        : 0
    }
  />
) : (
  <div className="product-gallery">
    <div className="no-image-placeholder">Sem imagem disponível</div>
  </div>
)}
```

---

#### **Componente 2: ProductReviews**

**Arquivos criados:**
- `src/components/product/ProductReviews/ProductReviews.tsx`
- `src/components/product/ProductReviews/ProductReviews.css`
- `src/components/product/ProductReviews/ReviewCard.tsx`
- `src/components/product/ProductReviews/index.ts`

**Hook: `use-product-reviews.ts`**

**Estrutura do hook (`src/hooks/product/use-product-reviews.ts`):**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export interface ProductReview {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  quality_rating?: number | null;
  fit_rating?: number | null;
  satisfaction_rating?: number | null;
  content: string;
  review_image?: string | null;
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at: string;
  order_id: string;
  user?: {
    id: string;
    first_name: string | null;
    last_name: string | null;
  } | null;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  verifiedPurchases: number;
}

export interface ProductReviewsData {
  reviews: ProductReview[];
  summary: ReviewSummary;
}

export function useProductReviews(productIdOrSlug: string) {
  return useQuery<ProductReviewsData>({
    queryKey: ['product-reviews', productIdOrSlug],
    queryFn: async (): Promise<ProductReviewsData> => {
      if (!productIdOrSlug) {
        return {
          reviews: [],
          summary: {
            averageRating: 0,
            totalReviews: 0,
            ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            verifiedPurchases: 0
          }
        };
      }

      // Verificar se é UUID ou slug
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productIdOrSlug);
      let actualProductId = productIdOrSlug;

      // Se não for UUID, buscar produto por slug para obter o ID
      if (!isUuid) {
        const { data: productData, error: productError } = await supabase
          .from('products')
          .select('id')
          .eq('slug', productIdOrSlug)
          .single();

        if (productError || !productData) {
          console.warn('⚠️ Produto não encontrado para slug:', productIdOrSlug);
          return {
            reviews: [],
            summary: {
              averageRating: 0,
              totalReviews: 0,
              ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
              verifiedPurchases: 0
            }
          };
        }

        actualProductId = productData.id;
      }

      // Buscar reviews aprovados do produto
      const { data, error } = await supabase
        .from('product_reviews')
        .select(`
          id,
          product_id,
          user_id,
          rating,
          quality_rating,
          fit_rating,
          satisfaction_rating,
          content,
          review_image,
          is_verified_purchase,
          is_approved,
          created_at,
          order_id,
          users!product_reviews_user_id_fkey(
            id,
            first_name,
            last_name
          )
        `)
        .eq('product_id', actualProductId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Erro ao buscar reviews do produto:', error);
        throw error;
      }

      const reviews: ProductReview[] = (data || []).map((review) => ({
        id: review.id,
        product_id: review.product_id,
        user_id: review.user_id,
        rating: review.rating,
        quality_rating: review.quality_rating ?? null,
        fit_rating: review.fit_rating ?? null,
        satisfaction_rating: review.satisfaction_rating ?? null,
        content: review.content,
        review_image: review.review_image ?? null,
        is_verified_purchase: review.is_verified_purchase,
        is_approved: review.is_approved,
        created_at: review.created_at,
        order_id: review.order_id,
        user: review.users ? {
          id: review.users.id,
          first_name: review.users.first_name,
          last_name: review.users.last_name
        } : null
      }));

      // Calcular summary
      const totalReviews = reviews.length;
      
      const averageRating = totalReviews > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews
        : 0;
      
      const ratingDistribution = {
        5: reviews.filter(r => r.rating === 5).length,
        4: reviews.filter(r => r.rating === 4).length,
        3: reviews.filter(r => r.rating === 3).length,
        2: reviews.filter(r => r.rating === 2).length,
        1: reviews.filter(r => r.rating === 1).length
      };

      const verifiedPurchases = reviews.filter(r => r.is_verified_purchase).length;

      const summary: ReviewSummary = {
        averageRating: Math.round(averageRating * 10) / 10,
        totalReviews,
        ratingDistribution,
        verifiedPurchases
      };

      return {
        reviews,
        summary
      };
    },
    enabled: !!productIdOrSlug,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 2,
    retryDelay: 1000
  });
}
```

**Nota:** Os arquivos `ProductReviews.tsx`, `ReviewCard.tsx` e seus CSS não foram mostrados no código lido, mas são usados no accordion. O componente é importado e usado assim:

```tsx
{id && <ProductReviews productId={id} initialDisplayCount={10} />}
```

---

#### **Componente 3: StickyCTABar**

**Arquivos criados:**
- `src/components/product/StickyCTABar/StickyCTABar.tsx`
- `src/components/product/StickyCTABar/StickyCTABar.css`
- `src/components/product/StickyCTABar/index.ts`

**Hook: `use-sticky-cta.ts`**

**Estrutura do hook (`src/hooks/product/use-sticky-cta.ts`):**

```typescript
import { useState, useEffect, useCallback } from 'react';

export interface UseStickyCTAResult {
  isSticky: boolean;
  shouldShow: boolean;
  isMobile: boolean;
}

export function useStickyCTA(threshold: number = 200): UseStickyCTAResult {
  const [isSticky, setIsSticky] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detectar breakpoint mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Detectar scroll usando requestAnimationFrame para performance
  useEffect(() => {
    let rafId: number | null = null;
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }

      rafId = requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        
        if (Math.abs(currentScrollY - lastScrollY) > 10) {
          setIsSticky(currentScrollY > threshold);
          lastScrollY = currentScrollY;
        }

        rafId = null;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    setIsSticky(window.scrollY > threshold);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [threshold]);

  const shouldShow = isMobile && isSticky;

  return {
    isSticky,
    shouldShow,
    isMobile
  };
}
```

**Estrutura do componente (`StickyCTABar.tsx`):**

```typescript
import React, { useMemo } from 'react';
import { formatCurrency } from '@utils/formatters';
import './StickyCTABar.css';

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
  const hasDiscount = useMemo(
    () => originalPrice && originalPrice > price,
    [originalPrice, price]
  );

  return (
    <div className={`sticky-cta-bar ${className}`}>
      <div className="sticky-cta-content">
        <div className="sticky-cta-price">
          {hasDiscount && originalPrice ? (
            <>
              <span className="sticky-cta-original-price">{formatCurrency(originalPrice)}</span>
              <span className="sticky-cta-current-price">{formatCurrency(price)}</span>
            </>
          ) : (
            <span className="sticky-cta-current-price">{formatCurrency(price)}</span>
          )}
        </div>
        
        <button
          className={`sticky-cta-button ${disabled ? 'disabled' : ''}`}
          onClick={onAddToCart}
          disabled={disabled}
          aria-label={disabled ? disabledMessage || 'Selecione um tamanho' : 'Adicionar ao carrinho'}
          type="button"
        >
          {disabled ? (
            <span className="sticky-cta-button-text">{disabledMessage || 'Selecione um tamanho'}</span>
          ) : (
            <>
              <span className="sticky-cta-button-icon">🛒</span>
              <span className="sticky-cta-button-text">Adicionar ao Carrinho</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});

StickyCTABar.displayName = 'StickyCTABar';
```

**CSS do StickyCTABar (resumo dos estilos principais):**

```css
.sticky-cta-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: white;
  border-top: 1px solid #e5e5e5;
  padding: 1rem;
  z-index: 1000;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.1);
}

.sticky-cta-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  max-width: 1400px;
  margin: 0 auto;
}

.sticky-cta-price {
  display: flex;
  flex-direction: column;
}

.sticky-cta-original-price {
  text-decoration: line-through;
  color: #999;
  font-size: 0.875rem;
}

.sticky-cta-current-price {
  font-size: 1.25rem;
  font-weight: 700;
  color: #000;
}

.sticky-cta-button {
  flex: 1;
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

.sticky-cta-button.disabled {
  background: #ccc;
  cursor: not-allowed;
}

@media (min-width: 768px) {
  .sticky-cta-bar {
    display: none;
  }
}
```

**Uso no ProductDetailsPage.tsx:**

```tsx
import { useStickyCTA } from '@hooks/product';

// No componente (linha ~24):
const { shouldShow: shouldShowStickyCTA } = useStickyCTA(200);

// No JSX (linhas ~575-584):
{shouldShowStickyCTA && product && (
  <StickyCTABar
    price={currentPrice}
    originalPrice={hasDiscount ? product.price : undefined}
    onAddToCart={handleAddToCart}
    disabled={!selectedSize}
    disabledMessage={!selectedSize ? 'Selecione um tamanho' : undefined}
  />
)}
```

---

#### **Componente 4: MaterialBadge**

**Arquivos criados:**
- `src/components/product/MaterialBadge/MaterialBadge.tsx`
- `src/components/product/MaterialBadge/MaterialBadge.css`
- `src/components/product/MaterialBadge/index.ts`

**Estrutura do componente (`MaterialBadge.tsx`):**

```typescript
import React, { useMemo } from 'react';
import './MaterialBadge.css';

export interface FabricMatrix {
  id: string;
  name: string;
  display_name: string;
  description?: string | null;
  fabric_type?: string | null;
}

export interface MaterialBadgeProps {
  fabricMatrix: FabricMatrix;
  className?: string;
}

export const MaterialBadge: React.FC<MaterialBadgeProps> = React.memo(({ 
  fabricMatrix,
  className = ''
}) => {
  const displayText = useMemo(
    () => (fabricMatrix.display_name || fabricMatrix.name || 'Material').toUpperCase(),
    [fabricMatrix.display_name, fabricMatrix.name]
  );

  return (
    <div className={`material-badge-primary ${className}`}>
      <span className="material-icon" aria-hidden="true">🧶</span>
      <span className="material-name">{displayText}</span>
    </div>
  );
});

MaterialBadge.displayName = 'MaterialBadge';
```

**CSS do MaterialBadge (resumo):**

```css
.material-badge-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 0.875rem;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  border: 1px solid #e5e5e5;
  background-color: #fff;
}

.material-icon {
  font-size: 1rem;
}

.material-name {
  text-transform: uppercase;
}
```

---

#### **Componente 5: StockIndicator e DescriptionHighlights**

Esses componentes foram criados mas não estão sendo utilizados no ProductDetailsPage atual. Foram mantidos para uso futuro.

---

#### **Atualização de Exports**

**Arquivo: `src/components/product/index.ts`**

```typescript
export { MaterialBadge } from './MaterialBadge';
export type { MaterialBadgeProps } from './MaterialBadge';
export { ProductReviews } from './ProductReviews';
export type { ProductReviewsProps } from './ProductReviews';
export { ImageGallery } from './ImageGallery';
export type { ImageGalleryProps, ProductImage } from './ImageGallery';
export { StickyCTABar } from './StickyCTABar';
export type { StickyCTABarProps } from './StickyCTABar';
export { DescriptionHighlights } from './DescriptionHighlights';
export type { DescriptionHighlightsProps } from './DescriptionHighlights';
export { StockIndicator } from './StockIndicator';
export type { StockIndicatorProps } from './StockIndicator';
```

**Arquivo: `src/hooks/product/index.ts`**

```typescript
export { useProductReviews } from './use-product-reviews';
export { useProductStock } from './use-product-stock';
export { useStickyCTA } from './use-sticky-cta';
```

---

### Commit 20: **fb38ceb** - 2026-01-16
**Adição do componente MaterialBadge**

Este commit já foi detalhado no commit 19. O MaterialBadge foi integrado no ProductDetailsPage.

---

## 📦 Dependências Necessárias

### NPM Packages
```bash
npm install react-icons
```

**Verificar se já está instalado:**
```bash
npm list react-icons
```

---

## 🔧 Estrutura de Arquivos Final

```
src/
├── components/
│   ├── marketplace/
│   │   └── Cards/
│   │       ├── ProductCard.tsx (modificado)
│   │       └── StoreCard.tsx (modificado)
│   └── product/
│       ├── DescriptionHighlights/ (novo)
│       │   ├── DescriptionHighlights.tsx
│       │   ├── DescriptionHighlights.css
│       │   └── index.ts
│       ├── ImageGallery/ (novo)
│       │   ├── ImageGallery.tsx
│       │   ├── ImageGallery.css
│       │   └── index.ts
│       ├── MaterialBadge/ (novo)
│       │   ├── MaterialBadge.tsx
│       │   ├── MaterialBadge.css
│       │   └── index.ts
│       ├── ProductReviews/ (novo)
│       │   ├── ProductReviews.tsx
│       │   ├── ProductReviews.css
│       │   ├── ReviewCard.tsx
│       │   └── index.ts
│       ├── StickyCTABar/ (novo)
│       │   ├── StickyCTABar.tsx
│       │   ├── StickyCTABar.css
│       │   └── index.ts
│       ├── StockIndicator/ (novo)
│       │   ├── StockIndicator.tsx
│       │   ├── StockIndicator.css
│       │   └── index.ts
│       └── index.ts (modificado)
├── hooks/
│   └── product/
│       ├── index.ts (modificado)
│       ├── use-product-reviews.ts (novo)
│       ├── use-product-stock.ts (novo)
│       └── use-sticky-cta.ts (novo)
├── pages/
│   └── product/
│       ├── ProductDetailsPage.tsx (modificado extensivamente)
│       └── ProductDetailsPage.css (modificado extensivamente)
├── utils/
│   ├── analytics/
│   │   └── seller-id-converter.ts (modificado)
│   └── product-highlights.ts (novo)
├── docs/ (novos)
│   ├── ESTRUTURA_COMPLETA_PAGINA_PRODUTO.md
│   ├── COMPARACAO_IMPLEMENTACAO_REFERENCIAS.md
│   ├── REVISAO_GERAL_IMPLEMENTACAO.md
│   └── Planejamento_melhorias_Pagina_Produto.md
├── index.html (modificado)
└── tailwind.config.js (modificado)
```

---

## ✅ Checklist de Implementação

Para refazer todas as alterações desta branch, siga esta ordem:

### 1. Instalar Dependências
- [ ] `npm install react-icons`

### 2. Criar Novos Componentes
- [ ] ImageGallery (tsx, css, index.ts)
- [ ] ProductReviews (tsx, css, ReviewCard.tsx, index.ts)
- [ ] StickyCTABar (tsx, css, index.ts)
- [ ] MaterialBadge (tsx, css, index.ts)
- [ ] StockIndicator (tsx, css, index.ts)
- [ ] DescriptionHighlights (tsx, css, index.ts)

### 3. Criar Novos Hooks
- [ ] use-product-reviews.ts
- [ ] use-product-stock.ts
- [ ] use-sticky-cta.ts

### 4. Atualizar Exports
- [ ] src/components/product/index.ts
- [ ] src/hooks/product/index.ts

### 5. Modificar Arquivos Existentes
- [ ] ProductDetailsPage.tsx (múltiplas alterações)
- [ ] ProductDetailsPage.css (múltiplas alterações)
- [ ] ProductCard.tsx (ícone)
- [ ] StoreCard.tsx (ícone)
- [ ] seller-id-converter.ts (cache e tratamento de erros)
- [ ] tailwind.config.js (cores de qualityBadge)
- [ ] index.html (Google Fonts)

### 6. Adicionar Google Fonts
- [ ] Adicionar links no index.html

### 7. Verificar Imports
- [ ] Todos os imports de componentes novos
- [ ] Todos os imports de hooks novos
- [ ] Import de FiHeart de react-icons

---

## 🎨 Detalhes de Estilização

### Cores dos Badges de Qualidade
- **Básico:** `#9E9E9E` (cinza)
- **Qualidade:** `#A3B18A` (verde oliva)
- **Premium:** `#C58F5C` (marrom claro)
- **Alta Qualidade:** `#112300` (verde muito escuro)
- **Luxo:** `#0B1F3A` (azul muito escuro)

### Breakpoints Responsivos
- **Mobile:** `< 768px` (StickyCTABar visível)
- **Desktop:** `≥ 768px` (StickyCTABar oculto)

### Fontes
- **Família:** 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
- **Pesos utilizados:** 400, 500, 600, 700, 800

---

## 🔍 Pontos de Atenção

1. **Cache de Seller ID:** O `seller-id-converter.ts` usa cache em memória. Reseta ao recarregar a página.

2. **StickyCTABar:** Só aparece em mobile (`< 768px`) e quando o scroll passa de 200px.

3. **ImageGallery:** Requer `order` nas imagens para ordenação correta. Se não houver, usa a ordem do array.

4. **ProductReviews:** Depende de reviews aprovados (`is_approved = true`) na tabela `product_reviews`.

5. **Quality Badges:** Requer estrutura de dados `product.quality.quality_levels.name` para funcionar corretamente.

---

## 📚 Documentação Adicional

Documentação criada durante esta branch:
- `docs/ESTRUTURA_COMPLETA_PAGINA_PRODUTO.md`
- `docs/COMPARACAO_IMPLEMENTACAO_REFERENCIAS.md`
- `docs/REVISAO_GERAL_IMPLEMENTACAO.md`
- `docs/Planejamento_melhorias_Pagina_Produto.md`

---

**Branch:** `descricaoproduto2`  
**Autor:** Medawar  
**Data de criação:** 16 de Janeiro de 2026  
**Última atualização:** 17 de Janeiro de 2026  
**Total de commits:** 20
