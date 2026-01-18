# 📋 Componentes da Página de Descrição do Produto

## 🏗️ Estrutura Geral

A página segue uma hierarquia organizada em seções principais:

```
ProductDetailsPage
├── Header (Componente global)
├── Container
│   ├── Breadcrumbs
│   ├── Product Main (Grid 2 colunas)
│   │   ├── Coluna Esquerda: ImageGallery
│   │   └── Coluna Direita: Product Info Section
│   └── Product Details Accordion
├── Modal (Tabela de Medidas)
└── StickyCTABar (Mobile)
```

---

## 🧩 Componentes Detalhados

### 1. **Header** (Componente Global)
- **Localização**: `@components/layout/Header/Header`
- **Função**: Navegação principal do site
- **Visibilidade**: Sempre visível no topo

---

### 2. **Container Principal**
- **Classe CSS**: `.product-details-page .container`
- **Responsividade**:
  - Padrão (< 1280px): `max-width: 1200px`, `padding: 0 1rem`
  - Desktop (≥ 1280px): `max-width: 1400px`, `padding: 0 1.5rem`
  - Telas grandes (≥ 1920px): `max-width: 1600px`, `padding: 0 1.75rem`

---

### 3. **Breadcrumbs** (Navegação)
- **Classe CSS**: `.breadcrumbs`
- **Componentes**:
  - Link "Início" → `/`
  - Separador `›`
  - Link "Marketplace" → `/marketplace`
  - Separador `›`
  - Link da Categoria (se disponível) → `/category/{slug}`
  - Separador `›`
  - Nome do Produto (atual, não clicável)

---

### 4. **Product Main** (Grid Principal - 2 Colunas)
- **Classe CSS**: `.product-main`
- **Layout**: CSS Grid responsivo
  - Padrão (< 1280px): `1fr : 1fr` (50% : 50%)
  - Desktop (1280-1919px): `1.05fr : 0.95fr` (52% : 48%)
  - Telas grandes (≥ 1920px): `1.1fr : 0.9fr` (55% : 45%)
  - Mobile (< 992px): `1fr` (1 coluna)
- **Gap**: `3rem` (desktop), `2rem` (mobile)

#### 4.1. **Coluna Esquerda: ImageGallery**
- **Componente**: `ImageGallery` (importado de `@components/product/ImageGallery`)
- **Props**:
  - `images`: Array de imagens do produto
  - `productName`: Nome do produto (alt text)
  - `discountPercentage`: Percentual de desconto (opcional)
  - `initialImageIndex`: Índice da imagem primária
- **Estrutura Interna**:
  - **Thumbnails** (`.thumbnails`):
    - Coluna vertical de miniaturas (80px × 106px cada)
    - Classe `.active` na miniatura selecionada
  - **Imagem Principal** (`.main-image`):
    - `max-width: 600px` (padrão)
    - `max-width: 650px` (≥ 1280px)
    - `max-width: 700px` (≥ 1920px)
    - `height: auto` (mantém proporção)
  - **Badge de Desconto** (`.discount-tag`):
    - Exibido se houver `discountPercentage`
    - Posição: `top: 1rem`, `right: 1rem`
- **Fallback**: `.no-image-placeholder` se não houver imagens

#### 4.2. **Coluna Direita: Product Info Section**
- **Classe CSS**: `.product-info-section`

##### 4.2.1. **Brand Header**
- **Classe CSS**: `.brand-header`
- **Componentes**:
  - **Brand Name** (`.brand-name`, `.brand-name-link`):
    - Nome da loja/vendedor
    - Link clicável para `/store/{seller_id}` se disponível
    - Texto em maiúsculas, `font-weight: 600`

##### 4.2.2. **Product Title Row**
- **Classe CSS**: `.product-title-row`
- **Layout**: Flexbox (`justify-content: space-between`)
- **Componentes**:
  - **Título** (`.product-title`):
    - `font-size: 1.75rem`, `font-weight: 700`
  - **Pricing Block** (`.pricing-block`):
    - Alinhamento à direita (desktop), esquerda (mobile)
    - **Preço Original** (`.original-price`):
      - `text-decoration: line-through`
      - Sempre visível
    - **Preço Atual** (`.current-price`):
      - `font-size: 1.5rem`, `font-weight: 600`
      - Valor com desconto (se houver) ou preço normal

##### 4.2.3. **Product Meta** (Avaliação)
- **Classe CSS**: `.product-meta`
- **Componentes**:
  - **Rating** (`.rating`):
    - Estrela ⭐ + `average_rating` formatado
    - Contador de avaliações (`.reviews`)

##### 4.2.4. **Quality Badges**
- **Classe CSS**: `.badges-row`
- **Badges Disponíveis** (`.badge .quality-badge`):
  - `quality-badge-basico` - Cinza (#9E9E9E), texto negrito
  - `quality-badge-qualidade` - Verde claro (#A3B18A), texto negrito
  - `quality-badge-premium` - Marrom (#C58F5C), texto negrito
  - `quality-badge-alta-qualidade` - Verde escuro (#112300), texto branco
  - `quality-badge-luxo` - Azul escuro (#0B1F3A), texto branco
- **Exibição**: Apenas a badge correspondente ao nível de qualidade do produto

##### 4.2.5. **Selection Group: Cores**
- **Classe CSS**: `.selection-group`
- **Componentes**:
  - **Label**: Mostra cor selecionada em negrito
  - **Swatches** (`.swatches`):
    - Botões circulares (`.swatch`) de 32px × 32px
    - Cor de fundo baseada no `hex_code` do produto
    - Classe `.active` na cor selecionada
    - Efeito de escala (`scale(1.1)`) quando ativo

##### 4.2.6. **Selection Group: Tamanhos**
- **Classe CSS**: `.selection-group`
- **Componentes**:
  - **Selection Header** (`.selection-header`):
    - Label "Tamanho"
    - Link "Guia de tamanhos" (`.btn-size-guide-link`) - aparece se houver tabela
  - **Size Buttons** (`.size-buttons`):
    - Grid responsivo: `repeat(auto-fill, minmax(45px, 1fr))`
    - Botões (`.size-btn`):
      - Altura: `45px`
      - Estados:
        - `.active`: Fundo preto, texto branco
        - `.disabled`: Texto cinza, riscado
        - `.out-of-stock`: Fundo cinza claro, texto riscado

##### 4.2.7. **Actions Group**
- **Classe CSS**: `.actions-group`
- **Layout**: Flexbox com `gap: 1rem`
- **Botões**:
  - **COMPRAR AGORA** (`.btn-buy`):
    - `flex: 2` (ocupa mais espaço)
    - Fundo preto, texto branco
    - Altura: `56px`
  - **ADICIONAR AO CARRINHO** (`.btn-add-cart`):
    - `flex: 2`
    - Fundo branco, borda preta, texto preto
    - Altura: `56px`
  - **Favoritar** (`.btn-wishlist`):
    - Largura fixa: `56px × 56px`
    - Ícone `FiHeart` (react-icons)
    - Classe `.active` quando favoritado (cor vermelha `#e31b23`)

---

### 5. **Product Details Accordion**
- **Classe CSS**: `.product-details-accordion`
- **Borda Superior**: `1px solid #000`
- **Seções** (`.accordion-section`):
  - Borda inferior: `1px solid #000`
  - Efeito hover: `background-color: #fafafa`

#### 5.1. **Accordion Header**
- **Classe CSS**: `.accordion-header`
- **Componentes**:
  - **Título** (`h3`): `font-size: 1rem`, `font-weight: 700`
  - **Ícone** (`.accordion-icon`):
    - `+` quando fechado
    - `−` quando aberto
    - `font-size: 1.5rem`

#### 5.2. **Accordion Content**
- **Classe CSS**: `.accordion-content`
- **Animação**: `fadeIn` (0.3s ease)
- **Seções Disponíveis**:

##### 5.2.1. **Descrição**
- **Key**: `'descricao'`
- **Conteúdo**: `.description`
  - Texto de `product.description` ou fallback

##### 5.2.2. **Especificações**
- **Key**: `'especificacoes'`
- **Conteúdo**: `.quality-explanatory-grid`
  - Grid: `repeat(auto-fit, minmax(250px, 1fr))`
  - **Quality Cards** (`.quality-card`):
    1. **Acabamento** ✨
       - Dados de `product.quality.finishing`
    2. **Desempenho** 🚀
       - Dados de `product.quality.performance`
    3. **Construção** 🛠️
       - Dados de `product.quality.construction`
    4. **Tecido e Matéria-prima** 🧶
       - `product.quality.fabric_matrix.display_name`
       - `grammage_points` (0-10)

##### 5.2.3. **Cuidados**
- **Key**: `'cuidados'`
- **Conteúdo**: `.description`
  - Texto de `product.cuidados_conservacao` ou fallback

##### 5.2.4. **Avaliações**
- **Key**: `'avaliacoes'`
- **Componente**: `<ProductReviews>`
  - Importado de `@components/product/ProductReviews`
  - Props: `productId`, `initialDisplayCount={10}`

---

### 6. **Modal: Tabela de Medidas**
- **Classe CSS**: `.modal-overlay`
- **Visibilidade**: Controlada por `isSizeModalOpen`
- **Estrutura**:
  - **Modal Content** (`.modal-content`):
    - `max-width: 600px`
    - `max-height: 90vh`
  - **Modal Header** (`.modal-header`):
    - Título "Tabela de Medidas"
    - Nome da tabela (`.table-name`)
    - Botão fechar (`.close-btn`) - `×`
  - **Modal Body** (`.modal-body`):
    - **Table Responsive** (`.table-responsive`):
      - Scroll horizontal se necessário
    - **Size Table** (`.size-table`):
      - Cabeçalhos dinâmicos (só aparecem se houver dados):
        - TÓRAX
        - CINTURA
        - QUADRIL
        - COMPRIMENTO
        - OMBRO/MANGA
      - Linhas: Tamanho + medidas correspondentes
    - **Table Description** (`.table-description`):
      - Texto explicativo da tabela (se disponível)

---

### 7. **Sticky CTA Bar** (Mobile)
- **Componente**: `StickyCTABar` (importado de `@components/product/StickyCTABar`)
- **Visibilidade**: Apenas mobile, quando scroll > 200px (`useStickyCTA`)
- **Props**:
  - `price`: Preço atual
  - `originalPrice`: Preço original (se houver desconto)
  - `onAddToCart`: Função de adicionar ao carrinho
  - `disabled`: `true` se tamanho não selecionado
  - `disabledMessage`: "Selecione um tamanho" (se desabilitado)

---

## 📐 Responsividade por Breakpoint

### Mobile (< 992px)
- Grid principal: 1 coluna
- Breadcrumbs: horizontal, texto pequeno
- ImageGallery: thumbnails horizontais (scroll)
- Product Title Row: coluna (título acima, preço abaixo)
- Accordion: seções empilhadas

### Desktop Padrão (992px - 1279px)
- Grid: `1fr : 1fr` (50% : 50%)
- Imagem: `max-width: 600px`

### Desktop Grande (1280px - 1919px)
- Container: `max-width: 1400px`
- Grid: `1.05fr : 0.95fr` (52% : 48%)
- Imagem: `max-width: 650px`

### Telas Muito Grandes (≥ 1920px)
- Container: `max-width: 1600px`
- Grid: `1.1fr : 0.9fr` (55% : 45%)
- Imagem: `max-width: 700px`

---

## 🎨 Classes CSS Principais

| Componente | Classe CSS | Propósito |
|------------|------------|-----------|
| Container | `.product-details-page .container` | Container principal responsivo |
| Grid Principal | `.product-main` | Grid 2 colunas responsivo |
| Breadcrumbs | `.breadcrumbs` | Navegação hierárquica |
| Galeria | `.product-gallery` | Container da galeria |
| Thumbnails | `.thumbnails` | Miniaturas laterais |
| Imagem Principal | `.main-image` | Imagem destacada |
| Info Section | `.product-info-section` | Coluna de informações |
| Badges | `.badges-row`, `.badge`, `.quality-badge-*` | Badges de qualidade |
| Selections | `.selection-group`, `.swatches`, `.size-buttons` | Seletores de cor/tamanho |
| Ações | `.actions-group`, `.btn-buy`, `.btn-add-cart`, `.btn-wishlist` | Botões de ação |
| Accordion | `.product-details-accordion`, `.accordion-section` | Seções expansíveis |
| Modal | `.modal-overlay`, `.modal-content` | Tabela de medidas |

---

## 🔄 Estados e Interatividade

### Estados dos Botões
- **Tamanhos**: `active`, `disabled`, `out-of-stock`
- **Cores (Swatches)**: `active` (com escala e borda)
- **Favorito**: `active` (cor vermelha, ícone preenchido)

### Estados do Accordion
- **Aberto/Fechado**: Controlado por `expandedSection` state
- Uma seção aberta por vez (comportamento toggle)

### Modal
- **Abrir**: Clique em "Guia de tamanhos"
- **Fechar**: Clique no overlay, botão `×`, ou tecla ESC (implícito)

---

## 📊 Dados e Props Dinâmicas

### Dados do Produto
- `product.name`: Nome do produto
- `product.price`: Preço original
- `product.sale_price`: Preço com desconto (opcional)
- `product.description`: Descrição
- `product.images[]`: Array de imagens
- `product.quality`: Dados de qualidade
- `product.inventory[]`: Estoque (cores/tamanhos)
- `product.seller`: Dados do vendedor
- `product.cuidados_conservacao`: Instruções de cuidados

### Estados Locais
- `selectedSize`: Tamanho selecionado
- `selectedColor`: Cor selecionada
- `isSizeModalOpen`: Estado do modal
- `expandedSection`: Seção do accordion aberta
- `favorited`: Produto favoritado (contexto)
