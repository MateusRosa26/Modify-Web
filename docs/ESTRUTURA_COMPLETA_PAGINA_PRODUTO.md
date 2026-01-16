# Estrutura Completa - Página de Detalhes do Produto

**Arquivo**: `src/pages/product/ProductDetailsPage.tsx`  
**CSS**: `src/pages/product/ProductDetailsPage.css`

---

## 📐 Estrutura Hierárquica da Página

```
product-details-page
├── Header (Componente Layout)
└── container
    ├── breadcrumbs (Navegação)
    ├── product-main (Grid 2 colunas)
    │   ├── ImageGallery (Componente)
    │   └── product-info-section
    │       ├── brand-header
    │       ├── product-title (H1)
    │       ├── product-meta
    │       ├── MaterialBadge (Componente)
    │       ├── pricing-block
    │       ├── badges-row
    │       ├── selection-group (Cor)
    │       ├── selection-group (Tamanho)
    │       ├── actions-group
    │       └── shipping-info
    ├── product-details-content (Grid 2 colunas)
    │   ├── DescriptionHighlights (Componente)
    │   ├── details-section (Sobre o produto)
    │   ├── ProductReviews (Componente)
    │   ├── details-section (Especificações de Qualidade)
    │   └── details-section (Exclusividade)
    └── Modal (Tabela de Tamanhos)
```

---

## 🎨 Elementos Visuais Detalhados

### **1. HEADER** (Componente Layout)
- **Tipo**: Componente reutilizável (`@components/layout/Header/Header`)
- **Posição**: Topo da página
- **CSS**: Não está em `ProductDetailsPage.css` (estilo próprio)

---

### **2. CONTAINER PRINCIPAL**
- **Classe**: `.product-details-page .container`
- **Max-width**: 
  - Padrão: `1400px`
  - ≥1600px: `1600px`
- **Padding lateral**:
  - Padrão: `1rem`
  - ≥1200px: `1.25rem`
  - ≥1400px: `1.5rem`
  - ≥1600px: `1.5rem`
  - ≤992px: `1.5rem`
  - ≤768px: `1rem`

---

### **3. BREADCRUMBS (Navegação)**
- **Classe**: `.breadcrumbs`
- **Estrutura**: `nav.breadcrumbs`
- **Elementos**:
  - Links: "Início" → "Marketplace" → "Categoria" → **Produto atual**
  - Separador: `›`
  - Classe atual: `.current` (produto atual em negrito)

---

### **4. GRID PRINCIPAL (product-main)**

#### **4.1. COLUNA ESQUERDA: ImageGallery**
- **Componente**: `ImageGallery` (reutilizável)
- **Localização**: `src/components/product/ImageGallery/`
- **Funcionalidades**:
  - Thumbnails verticais (desktop)
  - Imagem principal clicável
  - Modal fullscreen ao clicar
  - Navegação por setas (← →) e teclado (ESC)
  - Badge de desconto (se houver)
- **Responsivo**: Thumbnails horizontais em mobile

#### **4.2. COLUNA DIREITA: product-info-section**

##### **4.2.1. Brand Header**
- **Classe**: `.brand-header`
- **Elementos**:
  - `brand-name`: Nome da marca/vendedor (`.brand-name`)
  - `btn-visit-store`: Botão "Ver Loja" (`.btn-visit-store`)

##### **4.2.2. Título do Produto**
- **Classe**: `.product-title`
- **Elemento**: `<h1>` com nome do produto

##### **4.2.3. Product Meta**
- **Classe**: `.product-meta`
- **Elementos**:
  - `product-code`: Código SKU ou ID (`.product-code`)
  - `rating`: Avaliação (`.rating`)
    - `stars`: ⭐ + nota média (`.stars`)
    - `reviews-count`: Contador de avaliações (`.reviews-count`)

##### **4.2.4. Material Badge (Premium)**
- **Componente**: `MaterialBadge`
- **Localização**: `src/components/product/MaterialBadge/`
- **Exibição**: Condicional (se `product.quality?.fabric_matrix`)
- **Estilo**: Badge grande e destacado (uppercase)

##### **4.2.5. Pricing Block**
- **Classe**: `.pricing-block`
- **Elementos**:
  - `original-price`: Preço original (riscado, se houver desconto) (`.original-price`)
  - `current-price-row`: Container do preço atual (`.current-price-row`)
    - `current-price`: Preço atual (`.current-price`)
  - `installments`: Texto de parcelamento (`.installments`)
    - Exemplo: "ou 2x de R$ 149,95 sem juros no cartão"

##### **4.2.6. Badges Row**
- **Classe**: `.badges-row`
- **Elementos**:
  - `badge quality-badge`: Badge de qualidade (`.badge.quality-badge`)
    - Ícone: ✨
    - Texto: `product.quality.quality_levels.display_name`
  - `badge exclusivity-badge`: Badge de exclusividade (`.badge.exclusivity-badge`)
    - Ícone: 🔥
    - Texto: `product.exclusivity.display_tag`
    - Classe adicional `.highlight` se `is_highlighted`

##### **4.2.7. Selection Group - Cores**
- **Classe**: `.selection-group`
- **Elementos**:
  - `label`: "Cor: **[Cor selecionada]**"
  - `swatches`: Container de swatches (`.swatches`)
    - `swatch`: Botões circulares de cor (`.swatch`)
      - Classe `.active` quando selecionado
      - Background: `color.hex`

##### **4.2.8. Selection Group - Tamanhos**
- **Classe**: `.selection-group`
- **Elementos**:
  - `selection-header`: Container do cabeçalho (`.selection-header`)
    - `label`: "Tamanho"
    - `btn-link`: Botão "📏 Tabela de Medidas" (`.btn-link`)
  - `size-buttons`: Container de botões (`.size-buttons`)
    - `size-btn`: Botões de tamanho (`.size-btn`)
      - Classes: `.active`, `.disabled`, `.out-of-stock`
      - Estados: Disponível / Indisponível / Esgotado

##### **4.2.9. Actions Group**
- **Classe**: `.actions-group`
- **Elementos**:
  - `btn-buy`: Botão "COMPRAR AGORA" (`.btn-buy`)
  - `btn-add-cart`: Botão "ADICIONAR AO CARRINHO" (`.btn-add-cart`)
  - `btn-wishlist`: Botão de favorito (`.btn-wishlist`)
    - Classe `.active` quando favoritado
    - Ícone SVG (coração)

##### **4.2.10. Shipping Info**
- **Classe**: `.shipping-info`
- **Conteúdo**: "Vendido e entregue por **[Nome da Loja]**"

---

### **5. SEÇÕES DETALHADAS (product-details-content)**

#### **5.1. Description Highlights**
- **Componente**: `DescriptionHighlights`
- **Localização**: `src/components/product/DescriptionHighlights/`
- **Funcionalidade**: Bullets com highlights técnicos do produto
- **Dados extraídos**: Material, Acabamento, Desempenho, Construção, Qualidade

#### **5.2. Sobre o Produto**
- **Classe**: `.details-section`
- **Elementos**:
  - `<h2>`: "Sobre o produto"
  - `description`: Descrição completa do produto (`.description`)

#### **5.3. Product Reviews**
- **Componente**: `ProductReviews`
- **Localização**: `src/components/product/ProductReviews/`
- **Funcionalidades**:
  - Resumo de avaliações (rating médio + contador)
  - Lista de 3 reviews iniciais
  - Botão "Ver todas" se houver mais de 3
  - Estados: Loading, Error, Empty

#### **5.4. Especificações de Qualidade**
- **Classe**: `.details-section.quality-details`
- **Elementos**:
  - `<h2>`: "Especificações de Qualidade"
  - `quality-explanatory-grid`: Grid de cards (`.quality-explanatory-grid`)
    - `quality-card`: Cards individuais (`.quality-card`)
      - `quality-card-header`: Cabeçalho do card (`.quality-card-header`)
        - `icon`: Ícone (✨ 🚀 🛠️ 🧶)
        - `<h3>`: Título (Acabamento, Desempenho, Construção, Tecido)
      - `quality-card-content`: Conteúdo do card (`.quality-card-content`)
  - `cuidados-box`: Box de cuidados (`.cuidados-box`) (se `product.cuidados_conservacao`)
    - `cuidados-header`: Cabeçalho (`.cuidados-header`)
      - Ícone: 🧼
      - `<h3>`: "Cuidados e Conservação"
    - `<p>`: Texto de cuidados

#### **5.5. Exclusividade**
- **Classe**: `.details-section.exclusivity-details`
- **Elementos**:
  - `<h2>`: "Exclusividade"
  - `<p>`: Descrição da exclusividade
  - `exclusivity-features`: Lista de features (`.exclusivity-features`)
    - "🚫 Edição limitada - Sem reposição" (se `allow_restock === false`)
    - "📦 Apenas X unidades produzidas" (se `max_quantity`)
    - "🚚 Prazo de entrega especial: X dias" (se `delivery_days`)

---

### **6. MODAL - Tabela de Tamanhos**

#### **6.1. Modal Overlay**
- **Classe**: `.modal-overlay`
- **Funcionalidade**: Overlay escuro para fechar ao clicar

#### **6.2. Modal Content**
- **Classe**: `.modal-content`
- **Elementos**:
  - `modal-header`: Cabeçalho do modal (`.modal-header`)
    - `modal-title-group`: Grupo do título (`.modal-title-group`)
      - `<h2>`: "Tabela de Medidas"
      - `table-name`: Nome da tabela (`.table-name`)
    - `close-btn`: Botão fechar (×) (`.close-btn`)
  - `modal-body`: Corpo do modal (`.modal-body`)
    - `table-responsive`: Container da tabela (`.table-responsive`)
      - `size-table`: Tabela HTML (`.size-table`)
        - `<thead>`: Cabeçalhos (TÓRAX, CINTURA, QUADRIL, etc.)
        - `<tbody>`: Linhas com medidas por tamanho

---

### **7. COMPONENTE STICKY CTA (Mobile)**

#### **7.1. Sticky CTA Bar**
- **Componente**: `StickyCTABar`
- **Localização**: `src/components/product/StickyCTABar/`
- **Funcionalidade**: Barra fixa no rodapé mobile
- **Exibição**: Apenas em mobile (< 768px) após scroll > 200px
- **Elementos**:
  - Preço atual (com desconto se houver)
  - Botão "Adicionar ao Carrinho"
  - Estado desabilitado se tamanho não selecionado

---

### **8. COMPONENTE STOCK INDICATOR**

#### **8.1. Stock Indicator**
- **Componente**: `StockIndicator`
- **Localização**: `src/components/product/StockIndicator/`
- **Funcionalidade**: Badge de status de estoque
- **Estados**:
  - `critical`: "Esgotando! Restam apenas X unidades" (< 5)
  - `low`: "Últimas unidades! Apenas X disponíveis" (5-9)
  - `out_of_stock`: "Produto esgotado" (0)
  - `normal`: Não exibe badge (≥ 10)

---

## 🎯 Classes CSS Principais

### **Container & Layout**
- `.product-details-page`
- `.product-details-page .container`
- `.product-main`
- `.product-info-section`
- `.product-details-content`

### **Typography**
- `.product-title` (H1)
- `.brand-name`
- `.product-code`
- `.rating`, `.stars`, `.reviews-count`

### **Pricing**
- `.pricing-block`
- `.original-price`
- `.current-price-row`
- `.current-price`
- `.installments`

### **Badges**
- `.badges-row`
- `.badge`
- `.quality-badge`
- `.exclusivity-badge`

### **Selections**
- `.selection-group`
- `.selection-header`
- `.swatches`
- `.swatch`
- `.size-buttons`
- `.size-btn`

### **Actions**
- `.actions-group`
- `.btn-buy`
- `.btn-add-cart`
- `.btn-wishlist`
- `.btn-visit-store`
- `.btn-link`

### **Sections**
- `.details-section`
- `.description`
- `.quality-details`
- `.quality-explanatory-grid`
- `.quality-card`
- `.cuidados-box`
- `.exclusivity-details`

### **Modal**
- `.modal-overlay`
- `.modal-content`
- `.modal-header`
- `.modal-body`
- `.size-table`

### **Info**
- `.shipping-info`
- `.breadcrumbs`

---

## 📱 Breakpoints Responsivos

- **Mobile**: ≤ 768px
- **Tablet**: 769px - 991px
- **Desktop**: ≥ 992px
- **Desktop Grande**: ≥ 1200px
- **Desktop Muito Grande**: ≥ 1400px
- **Desktop Ultra**: ≥ 1600px

---

## 🔧 Hooks Utilizados

- `useProductDetails`: Dados do produto
- `useProductReviews`: Reviews do produto
- `useStickyCTA`: Controle de CTA sticky mobile
- `useProductSizeCharts`: Tabela de tamanhos
- `useCart`: Gerenciamento de carrinho
- `useWishlist`: Gerenciamento de favoritos
- `useAnalyticsUnified`: Tracking de analytics

---

## 🎨 Componentes Reutilizáveis

1. **MaterialBadge** - Badge de material principal
2. **ImageGallery** - Galeria com zoom e fullscreen
3. **ProductReviews** - Seção de avaliações
4. **StickyCTABar** - CTA fixo mobile
5. **DescriptionHighlights** - Bullets de highlights
6. **StockIndicator** - Badge de estoque

---

## 📊 Estrutura de Dados (ProductBase)

### **Campos Principais**
- `id`, `name`, `slug`, `sku`
- `price`, `sale_price`
- `description`
- `cuidados_conservacao`
- `seller_id`, `category_id`, `subcategory_id`

### **Relacionamentos**
- `seller`: Informações do vendedor
- `categories`: Categoria do produto
- `images`: Galeria de imagens
- `quality`: Especificações de qualidade
- `exclusivity`: Informações de exclusividade
- `inventory`: Estoque e variações (cor/tamanho)
- `size_table`: Tabela de medidas

---

**Documento criado em**: 2024  
**Status**: ✅ Estrutura completa mapeada
