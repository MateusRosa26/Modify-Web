# Análise Completa: Página da Loja do Vendedor (StorePage)

## 📋 Visão Geral

**Arquivo Principal:** `src/pages/store/StorePage.tsx`  
**Arquivo de Estilos:** `src/pages/store/StorePage.css`  
**Rota:** `/store/:id`

---

## 🏗️ Estrutura da Página (Topo → Base)

### 1. **Header do Site** (`<Header />`)
- Componente global do site
- Navegação principal
- Localização: Topo da página

---

### 2. **Hero Banner** (Condicional)

**Quando aparece:** Apenas se `store.cover_image` existir

**Elementos:**
- `<section className="store-hero-banner">`
  - Imagem de capa da loja (`store.cover_image`)
  - Altura: 400px (desktop), 320px (tablet), 240px (mobile), 200px (mobile pequeno)
  - Full-width (100%)
  - `object-fit: cover`
  - Gradiente overlay no bottom (40% altura) para legibilidade

**CSS:**
- `.store-hero-banner` - Container principal
- `.store-hero-banner img` - Imagem
- `.store-hero-banner::after` - Gradiente overlay

**Responsividade:**
- Desktop (≥1280px): 400px
- Desktop Large (≥1920px): 450px
- Tablet (≤1024px): 320px
- Mobile (≤768px): 240px
- Mobile Pequeno (≤480px): 200px

---

### 3. **Seção de Informações da Loja**

**Classes CSS:** `.store-info-section` + `.with-banner` ou `.no-banner`

#### 3.1. **Container Principal**
- Background: Branco
- Padding: 2rem 0 1.5rem (desktop), 1.5rem 0 1rem (mobile)
- Com banner: `margin-top: -60px` (sobreposição), `border-radius: 24px 24px 0 0`, sombra superior
- Sem banner: `margin-top: 0`, sem border-radius, `border-bottom: 1px solid #e5e7eb`

#### 3.2. **Conteúdo Interno** (`.store-info-content`)
- Layout: Flexbox horizontal (desktop), vertical (mobile <480px)
- Gap: 1.5rem (desktop), 1rem (mobile)

#### 3.3. **Logo da Loja** (`.store-logo-wrapper`)
- **Com imagem:**
  - `<img>` com `store.profile_image`
  - Tamanho: 100px × 100px (desktop), 90px (tablet), 80px (mobile), 72px (mobile pequeno)
  - `border-radius: 16px`
  - Borda branca: 4px (desktop), 3px (mobile)
  - `box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12)`
  - `object-fit: cover`

- **Sem imagem (Placeholder):**
  - `<div className="store-logo store-logo-placeholder">`
  - Background: Gradiente `#E6A57E` → `#D4946B`
  - Texto: Primeira letra do nome da loja (uppercase)
  - Font-size: 2.5rem (desktop), 2rem (mobile), 1.75rem (mobile pequeno)
  - Cor: Branco

#### 3.4. **Detalhes da Loja** (`.store-details`)

**3.4.1. Nome da Loja** (`.store-name`)
- Fonte: `store.brand_name || 'Loja'`
- Tamanho: 1.75rem (desktop), 1.5rem (tablet), 1.25rem (mobile), 1.125rem (mobile pequeno)
- Weight: 700
- Cor: `#1a1a1a`
- Margin-bottom: 0.5rem

**3.4.2. Estatísticas** (`.store-stats`)
- Layout: Flexbox horizontal, wrap
- Gap: 1rem (desktop), 0.75rem (mobile)
- Margin-bottom: 0.75rem

**a) Rating/Avaliações** (`.store-rating`)
- Tipo: Botão clicável
- Conteúdo:
  - Ícone: `<FiStar />` (cor: `#fbbf24`, 18px)
  - Valor: `rating.toFixed(1)` (ex: "4.8")
  - Contagem: `(${reviews})` (ex: "(128)")
- Ação: Abre modal de avaliações (`setIsReviewsModalOpen(true)`)
- Hover: Background `#f3f4f6`
- Font-size: 1rem (desktop), 0.9375rem (mobile)
- Acessibilidade: `aria-label`, `title`

**b) Pedidos Concluídos** (`.store-orders`)
- Aparece apenas se `store.completed_orders > 0`
- Ícone: `<FiShoppingBag />` (16px)
- Texto: `{store.completed_orders} pedidos`
- Cor: `#6b7280`
- Font-size: 0.875rem

**3.4.3. Badges de Estilo** (`.store-style-badges`)
- Aparece apenas se `store.style_tags` existir e tiver itens
- Layout: Flexbox, wrap
- Gap: 0.5rem
- Margin-bottom: 0.75rem

**Badge Individual** (`.store-style-badge`)
- Texto: Cada tag de `store.style_tags`
- Estilo:
  - Padding: 0.25rem 0.75rem
  - Font-size: 0.75rem
  - Font-weight: 500
  - Cor: `#E6A57E`
  - Background: `rgba(230, 165, 126, 0.1)`
  - Border: `1px solid rgba(230, 165, 126, 0.3)`
  - Border-radius: 16px
  - `white-space: nowrap`

**3.4.4. Bio da Loja** (`.store-bio`)
- Aparece apenas se `store.bio` existir
- Texto: `store.bio`
- Font-size: 0.9375rem (desktop), 0.875rem (mobile)
- Cor: `#6b7280`
- Max-width: 600px
- Truncamento: Máximo 2 linhas (`-webkit-line-clamp: 2`)
- Line-height: 1.5

---

### 4. **Barra de Filtros e Busca** (Sticky)

**Classe:** `.store-search-section`

**Características:**
- Position: `sticky`, `top: 0`
- Z-index: 10
- Background: Branco
- Border-bottom: `1px solid #e5e7eb`
- Padding: 1rem 0 (desktop), 0.875rem 0 (mobile)

#### 4.1. **Container de Filtros** (`.store-filters-row`)
- Layout: Flexbox horizontal (desktop), vertical (mobile)
- Gap: 1.5rem (desktop), 1rem (mobile)
- Align-items: center

#### 4.2. **Campo de Busca** (`.store-search-wrapper`)
- Flex: 1 (cresce)
- Min-width: 200px
- Max-width: 500px (desktop), 100% (mobile)

**Input de Busca** (`.store-search-input`)
- Placeholder: "Buscar produtos na loja..."
- Valor: `searchQuery` (estado)
- Ícone: `<FiSearch />` (18px, posição absoluta à esquerda)
- Botão limpar: Aparece apenas se `searchQuery` tiver valor
  - Símbolo: "×"
  - Posição: Absoluta à direita
  - Ação: `setSearchQuery('')`
- Estilo:
  - Padding: 0.75rem 2.5rem 0.75rem 2.75rem
  - Border: `1px solid #e5e7eb`
  - Border-radius: 8px
  - Background: `#f9fafb`
  - Focus: Border `#E6A57E`, background branco, box-shadow

#### 4.3. **Ordenação** (`.store-sort-wrapper`)
- Componente: `<ProductSort />`
- Props: `sortOrder`, `onSortChange={setSortOrder}`
- Estado: `sortOrder` (padrão: `'trending'`)
- Opções disponíveis:
  1. **Recomendados** (`trending`) - Padrão, mantém ordem do vendedor
  2. **Novidades** (`newest`) - Por `created_at` desc
  3. **Maiores descontos** (`discount_desc`) - Por `discount_value` desc
  4. **Preço: Menor para o maior** (`price_asc`) - Por `sale_price || price` asc
  5. **Preço: Maior para o menor** (`price_desc`) - Por `sale_price || price` desc
  6. **Mais bem avaliados** (`rating_desc`) - Por `rating` desc
  7. **Mais vendidos** (`sales_desc`) - Por `sales_count` desc

**Estilos Customizados:**
- Label oculta (`.product-sort-label { display: none }`)
- Select compacto (max-width: 220px desktop, 100% mobile)
- Estilo alinhado com tema da loja

---

### 5. **Conteúdo Principal** (`.store-main`)

**Container:** `.container`
- Padding: 0 0.5rem (desktop), 0 1.5rem (tablet), 0 1rem (mobile), 0 0.75rem (mobile pequeno)
- Margens laterais: 4-6.5rem (desktop), 0 (tablet/mobile)

#### 5.1. **Estados de Loading**

**Carregando Seções** (`.sections-loading`)
- Spinner: 48px
- Texto: "Carregando seções..."
- Centralizado

**Seções Vazias** (`.store-empty`)
- Texto: "Nenhuma seção disponível no momento."
- Padding: 4rem 1rem
- Cor: `#6b7280`
- Centralizado

#### 5.2. **Lista de Seções** (`.store-sections`)
- Layout: Flexbox vertical
- Gap: 3rem (desktop), 2.5rem (mobile)

---

### 6. **Componente StoreSection** (Por Seção)

#### 6.1. **Props Recebidas**
```typescript
{
  section: { id, name, display_limit },
  sellerId: string,
  searchQuery: string,
  sortOrder: SortOrder,
  isExpanded: boolean,
  onToggleExpand: () => void,
  onProductClick: (product) => void,
  initialLimit: 8
}
```

#### 6.2. **Hook Utilizado**
- `usePublicSectionProducts(section.id, sellerId)`
- Retorna: `{ products, isLoading, error, refetch }`

#### 6.3. **Dados dos Produtos** (`PublicSectionProduct`)
```typescript
{
  id: string,
  name: string,
  price: number,
  sale_price: number | null,
  slug: string | null,
  discount_type: string | null,
  discount_value: number | null,
  images: Array<{
    id: string,
    image: string,
    alt_text: string | null,
    is_primary: boolean,
    order: number
  }>
}
```

#### 6.4. **Lógica de Filtragem e Ordenação**

**Filtro por Busca:**
- Filtra produtos onde `product.name.toLowerCase().includes(searchQuery.toLowerCase())`
- Aplicado antes da ordenação

**Ordenação:**
- Função `sortProducts(products, sortOrder)`
- Aplicada após filtro de busca
- Mantém ordem original se `sortOrder === 'trending'`

#### 6.5. **Estrutura Visual da Seção**

**Header da Seção** (`.section-header`)
- Border-bottom: `1px solid #e5e7eb`
- Padding-bottom: 0.75rem
- Margin-bottom: 1.25rem

**Título da Seção** (`.section-title`)
- Texto: `section.name`
- Font-size: 1.125rem (desktop), 1rem (mobile)
- Font-weight: 600
- Text-transform: uppercase
- Letter-spacing: 0.02em
- Cor: `#1a1a1a`

**Grid de Produtos** (`.section-products`)
- Layout: CSS Grid
- Colunas:
  - ≥1920px: 5 colunas, gap 1.5rem
  - ≥1280px: 4 colunas, gap 1.25rem
  - ≥1024px: 4 colunas, gap 1rem
  - ≥768px: 3 colunas, gap 0.875rem
  - <768px: 2 colunas, gap 0.75rem
  - <480px: 2 colunas, gap 0.5rem

**Produtos Exibidos:**
- Limite inicial: 8 produtos (`INITIAL_PRODUCT_LIMIT`)
- Se expandido: Todos os produtos filtrados
- Componente: `<ProductCard />`

**Botão "Ver Mais/Menos"** (`.section-expand-btn`)
- Aparece apenas se `hasMore === true` (mais de 8 produtos)
- Texto dinâmico:
  - Não expandido: "Ver mais ({hiddenCount})"
  - Expandido: "Ver menos"
- Ícones:
  - Não expandido: `<FiChevronDown />`
  - Expandido: `<FiChevronUp />`
- Estilo:
  - Max-width: 200px (desktop), 180px (mobile), 160px (mobile pequeno)
  - Centralizado
  - Border: `1px solid #e5e7eb`
  - Hover: Cor `#E6A57E`, border accent, background sutil
- Ação: `onToggleExpand()` (toggle no Set de seções expandidas)

#### 6.6. **Estados da Seção**

**Loading:**
- Spinner pequeno (32px)
- Mantém título da seção visível

**Sem Produtos:**
- Seção não renderizada (`return null`)
- Acontece quando:
  - Não há produtos na seção
  - Nenhum produto corresponde à busca

---

### 7. **Footer** (`<Footer />`)
- Componente global do site
- Localização: Base da página

---

### 8. **Modal de Avaliações** (`<StoreReviewsModal />`)

**Props:**
- `isOpen`: `isReviewsModalOpen` (estado)
- `onClose`: `() => setIsReviewsModalOpen(false)`
- `sellerId`: `store?.id || null`

**Abertura:**
- Clique no botão de rating (`.store-rating`)
- Exibe todas as avaliações da loja

---

## 🔄 Estados e Hooks

### Estados Locais

1. **`searchQuery`** (string)
   - Valor do campo de busca
   - Inicial: `''`
   - Atualização: `onChange` do input

2. **`sortOrder`** (SortOrder)
   - Ordenação selecionada
   - Inicial: `'trending'`
   - Atualização: `onSortChange` do `ProductSort`

3. **`isReviewsModalOpen`** (boolean)
   - Controla visibilidade do modal de avaliações
   - Inicial: `false`
   - Atualização: Clique no rating

4. **`expandedSections`** (Set<string>)
   - IDs das seções expandidas
   - Inicial: `new Set()`
   - Atualização: `toggleSectionExpand(sectionId)`

### Hooks Utilizados

1. **`usePublicStore(id)`**
   - Retorna: `{ store, isLoading, error, refetch }`
   - Dados da loja (ver interface abaixo)

2. **`usePublicStoreSections(store?.id)`**
   - Retorna: `{ sections, isLoading, error, refetch }`
   - Lista de seções da loja

3. **`usePublicSectionProducts(section.id, sellerId)`**
   - Retorna: `{ products, isLoading, error, refetch }`
   - Produtos de uma seção específica

4. **`useAnalyticsUnified()`**
   - Retorna: `{ trackStoreView, ... }`
   - Tracking de visualização da loja

### Refs

1. **`hasTrackedView`** (useRef<boolean>)
   - Previne tracking duplicado
   - Inicial: `false`

---

## 📊 Dados da Loja (Interface `PublicStore`)

```typescript
{
  id: string,
  brand_name: string | null,           // Nome da loja
  bio: string | null,                   // Bio/descrição
  profile_image: string | null,         // Logo da loja
  cover_image: string | null,           // Banner de capa
  average_rating: number,               // Média de avaliações (0-5)
  total_reviews: number,                // Total de avaliações
  is_verified: boolean,                 // Loja verificada
  is_active: boolean,                   // Loja ativa
  is_accepting_orders: boolean,         // Aceitando pedidos
  total_orders: number,                // Total de pedidos
  completed_orders: number,            // Pedidos concluídos
  category_key: string | null,         // Chave da categoria
  category?: {                         // Objeto categoria
    key: string,
    label: string,
    icon: string | null,
    color: string | null
  },
  style_tags?: string[]                // Tags de estilo (não na interface, mas usado)
}
```

---

## 📦 Dados das Seções

```typescript
{
  id: string,
  name: string,                        // Nome da seção (ex: "Novidades")
  display_limit: number | null         // Limite de produtos (se houver)
}
```

---

## 🎨 Estilos e Design

### Cores Principais
- **Accent:** `#E6A57E` (tom terroso/bege)
- **Text Primary:** `#1a1a1a`
- **Text Secondary:** `#6b7280`
- **Background:** `#fafafa`
- **Border:** `#e5e7eb`
- **Star (Rating):** `#fbbf24`

### Tipografia
- **Nome da Loja:** 1.75rem, weight 700
- **Títulos de Seção:** 1.125rem, weight 600, uppercase
- **Bio:** 0.9375rem, weight 400
- **Stats:** 0.875rem-1rem, weight 500-600

### Espaçamentos
- **Gap entre seções:** 3rem (desktop), 2.5rem (mobile)
- **Gap no grid:** 1.25rem (desktop), 0.75rem (mobile)
- **Padding do container:** 0.5rem-1.5rem lateral

---

## ⚡ Funcionalidades

### 1. **Busca de Produtos**
- Filtra produtos por nome em todas as seções
- Case-insensitive
- Tempo real (sem debounce)
- Botão limpar aparece quando há texto

### 2. **Ordenação de Produtos**
- Aplicada dentro de cada seção
- 7 opções de ordenação
- Mantém ordem das seções (definida pelo vendedor)
- Ordena apenas produtos dentro da seção

### 3. **Expansão de Seções**
- Mostra 8 produtos inicialmente
- Botão "Ver mais" aparece se houver mais produtos
- Toggle independente por seção
- Contador mostra quantos produtos estão escondidos

### 4. **Navegação para Produto**
- Clique no `ProductCard` navega para `/product/{slug}` ou `/product/{id}`
- Suporta slug ou ID

### 5. **Modal de Avaliações**
- Abre ao clicar no rating
- Exibe todas as avaliações da loja
- Componente: `StoreReviewsModal`

### 6. **Analytics**
- Track de `store_view` quando loja carrega
- Apenas uma vez por sessão (usando `hasTrackedView` ref)
- Dados enviados:
  - `store_name`
  - `store_id`
  - `is_verified`
  - `total_products`

---

## 🔍 Validações e Estados de Erro

### 1. **Loja Não Encontrada**
- Condição: `!store || !store.is_active || !store.is_accepting_orders`
- Exibe:
  - Título: "Loja não encontrada"
  - Mensagem: "Esta loja não está disponível no momento."
  - Botão: "Voltar ao Marketplace"

### 2. **Loading da Loja**
- Spinner: 48px
- Texto: "Carregando loja..."

### 3. **Loading das Seções**
- Spinner: 48px
- Texto: "Carregando seções..."

### 4. **Seções Vazias**
- Mensagem: "Nenhuma seção disponível no momento."

### 5. **Seção sem Produtos**
- Seção não renderizada (oculta)

---

## 📱 Responsividade Detalhada

### Desktop Large (≥1920px)
- Container: margens 6.5rem
- Banner: 450px
- Grid: 5 colunas, gap 1.5rem
- Logo: 100px

### Desktop (≥1280px)
- Container: margens 5rem
- Banner: 400px
- Grid: 4 colunas, gap 1.25rem
- Logo: 100px

### Tablet (≤1024px)
- Container: padding 1.5rem, margens 0
- Banner: 320px
- Grid: 3 colunas, gap 1rem
- Logo: 90px
- Header com banner: margin-top -50px, border-radius 20px

### Mobile (≤768px)
- Container: padding 1rem
- Banner: 240px
- Grid: 2 colunas, gap 0.75rem
- Logo: 80px
- Header com banner: margin-top -40px, border-radius 16px
- Filtros: Stack vertical
- Busca: 100% largura

### Mobile Pequeno (≤480px)
- Container: padding 0.75rem
- Banner: 200px
- Grid: 2 colunas, gap 0.5rem
- Logo: 72px
- Header com banner: margin-top -30px
- Header: Layout vertical (logo acima do texto)
- Tudo centralizado

---

## 🎯 Otimizações Implementadas

### Performance
1. **`memo()` no StoreSection**
   - Evita re-renders desnecessários
   - Compara props antes de renderizar

2. **`useCallback` em Handlers**
   - `toggleSectionExpand` memoizado
   - `handleProductClick` memoizado

3. **`useMemo` em Cálculos**
   - `filteredAndSortedProducts` memoizado
   - `displayedProducts` memoizado
   - Recalcula apenas quando dependências mudam

### Acessibilidade
- `aria-label` nos botões
- `aria-expanded` no botão de expansão
- `title` nos elementos interativos
- Navegação por teclado (Enter/Space)

---

## 🔗 Dependências e Imports

### Componentes
- `Header` - Layout global
- `Footer` - Layout global
- `ProductCard` - Card de produto
- `StoreReviewsModal` - Modal de avaliações
- `ProductSort` - Dropdown de ordenação

### Hooks
- `usePublicStore` - Dados da loja
- `usePublicStoreSections` - Seções da loja
- `usePublicSectionProducts` - Produtos por seção
- `useAnalyticsUnified` - Analytics

### Utilitários
- `supabase` - Cliente Supabase
- React Router: `useParams`, `useNavigate`

### Ícones (react-icons/fi)
- `FiSearch` - Ícone de busca
- `FiStar` - Ícone de estrela
- `FiShoppingBag` - Ícone de sacola
- `FiChevronDown` - Ícone seta baixo
- `FiChevronUp` - Ícone seta cima

---

## 📝 Constantes

- **`INITIAL_PRODUCT_LIMIT`**: `8` (produtos iniciais por seção)

---

## 🎬 Fluxo de Dados

1. **Carregamento Inicial:**
   - Pega `id` da URL (`useParams`)
   - Busca dados da loja (`usePublicStore`)
   - Se loja válida, busca seções (`usePublicStoreSections`)
   - Para cada seção, busca produtos (`usePublicSectionProducts`)

2. **Interação do Usuário:**
   - **Busca:** Filtra produtos em tempo real
   - **Ordenação:** Reordena produtos dentro de cada seção
   - **Expansão:** Mostra/oculta produtos adicionais
   - **Clique em produto:** Navega para página do produto
   - **Clique em rating:** Abre modal de avaliações

3. **Analytics:**
   - Track de `store_view` quando loja carrega
   - Apenas uma vez por sessão

---

## 🐛 Tratamento de Erros

1. **Erro ao buscar loja:**
   - Exibe mensagem "Loja não encontrada"
   - Botão para voltar ao marketplace

2. **Erro ao buscar seções:**
   - Exibe "Nenhuma seção disponível no momento."

3. **Erro ao buscar produtos:**
   - Seção não renderizada (oculta)

4. **Erro no tracking:**
   - Log no console (não quebra a página)

---

## ✅ Checklist de Elementos Visuais

### Elementos Presentes:
- [x] Header do site
- [x] Banner hero (condicional)
- [x] Logo da loja (ou placeholder)
- [x] Nome da loja
- [x] Rating clicável
- [x] Contador de pedidos
- [x] Badges de estilo
- [x] Bio da loja
- [x] Campo de busca
- [x] Dropdown de ordenação
- [x] Títulos de seções
- [x] Grid de produtos
- [x] Botão "Ver mais/menos"
- [x] Footer
- [x] Modal de avaliações

### Elementos NÃO Presentes (por design):
- [ ] Filtro de estilos (apenas badges visuais)
- [ ] Ordenação de seções (mantém ordem do vendedor)
- [ ] Paginação (usa "Ver mais")
- [ ] Breadcrumbs
- [ ] Compartilhar loja
- [ ] Seguir loja

---

## 📈 Métricas e Analytics

**Eventos Trackeados:**
- `store_view` - Quando loja é visualizada
  - Dados: `store_name`, `store_id`, `is_verified`, `total_products`

**Não Trackeados (mas disponíveis):**
- Cliques em produtos (via navegação)
- Interações com filtros
- Expansão de seções

---

## 🏛️ Estrutura de Containers e Cards (Hierarquia Completa)

### Hierarquia HTML/CSS Completa

```
<div className="store-page">                    ← Container raiz
│  Background: #fafafa
│  Min-height: 100vh
│
├── <Header />                                  ← Componente global
│
├── <section className="store-hero-banner">     ← Hero Banner (condicional)
│   │  Width: 100%
│   │  Height: 400px (desktop)
│   │  Position: relative
│   │  Overflow: hidden
│   │
│   ├── <img src={cover_image} />              ← Imagem do banner
│   │     Width: 100%
│   │     Height: 100%
│   │     Object-fit: cover
│   │
│   └── ::after (pseudo-elemento)               ← Gradiente overlay
│        Position: absolute
│        Bottom: 0
│        Height: 40%
│        Background: linear-gradient(to top, rgba(0,0,0,0.3), transparent)
│
├── <section className="store-info-section">    ← Seção de Informações
│   │  Background: white
│   │  Padding: 2rem 0 1.5rem
│   │  Classes condicionais:
│   │    - .with-banner: margin-top -60px, border-radius 24px top, box-shadow
│   │    - .no-banner: margin-top 0, border-bottom
│   │
│   └── <div className="container">             ← Container de conteúdo
│       │  Max-width: 100%
│       │  Margin-left: 4-6.5rem (desktop), 0 (mobile)
│       │  Margin-right: 4-6.5rem (desktop), 0 (mobile)
│       │  Padding: 0 0.5rem (desktop), 0 1.5rem (tablet), 0 1rem (mobile)
│       │
│       └── <div className="store-info-content"> ← Flex container
│           │  Display: flex
│           │  Align-items: flex-start
│           │  Gap: 1.5rem (desktop), 1rem (mobile)
│           │  Flex-direction: column (mobile <480px)
│           │
│           ├── <div className="store-logo-wrapper"> ← Wrapper do logo
│           │     Flex-shrink: 0
│           │
│           │     ├── <img className="store-logo" /> OU
│           │     │     Width: 100px (desktop), 90px (tablet), 80px (mobile), 72px (mobile pequeno)
│           │     │     Height: 100px (desktop), 90px (tablet), 80px (mobile), 72px (mobile pequeno)
│           │     │     Border-radius: 16px
│           │     │     Border: 4px solid white (desktop), 3px (mobile)
│           │     │     Box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12)
│           │     │     Object-fit: cover
│           │     │
│           │     └── <div className="store-logo-placeholder"> ← Placeholder
│           │           Display: flex
│           │           Align-items: center
│           │           Justify-content: center
│           │           Background: linear-gradient(135deg, #E6A57E 0%, #D4946B 100%)
│           │           Color: white
│           │           Font-size: 2.5rem (desktop), 2rem (mobile), 1.75rem (mobile pequeno)
│           │           Font-weight: 700
│           │           Conteúdo: Primeira letra do nome (uppercase)
│           │
│           └── <div className="store-details"> ← Container de detalhes
│                 Flex: 1
│                 Min-width: 0
│                 Display: flex, flex-direction: column (mobile <480px)
│                 Align-items: center (mobile <480px)
│
│                 ├── <h1 className="store-name"> ← Nome da loja
│                 │     Font-size: 1.75rem (desktop), 1.5rem (tablet), 1.25rem (mobile), 1.125rem (mobile pequeno)
│                 │     Font-weight: 700
│                 │     Color: #1a1a1a
│                 │     Margin: 0 0 0.5rem 0
│                 │     Line-height: 1.2
│                 │
│                 ├── <div className="store-stats"> ← Container de estatísticas
│                 │     Display: flex
│                 │     Align-items: center
│                 │     Gap: 1rem (desktop), 0.75rem (mobile)
│                 │     Flex-wrap: wrap
│                 │     Margin-bottom: 0.75rem
│                 │     Justify-content: center (mobile <480px)
│                 │
│                 │     ├── <button className="store-rating"> ← Botão de rating
│                 │     │     Display: flex
│                 │     │     Align-items: center
│                 │     │     Gap: 0.375rem
│                 │     │     Padding: 0.375rem 0.5rem
│                 │     │     Margin: -0.375rem -0.5rem
│                 │     │     Border-radius: 8px
│                 │     │     Background: transparent
│                 │     │     Border: none
│                 │     │     Cursor: pointer
│                 │     │     Hover: background-color #f3f4f6
│                 │     │
│                 │     │     ├── <FiStar className="star-icon" /> ← Ícone estrela
│                 │     │     │     Color: #fbbf24
│                 │     │     │     Width: 18px
│                 │     │     │     Height: 18px
│                 │     │     │
│                 │     │     ├── <span className="rating-value"> ← Valor do rating
│                 │     │     │     Font-size: 1rem (desktop), 0.9375rem (mobile)
│                 │     │     │     Font-weight: 600
│                 │     │     │     Color: #1a1a1a
│                 │     │     │
│                 │     │     └── <span className="rating-count"> ← Contagem
│                 │     │           Font-size: 0.875rem (desktop), 0.8125rem (mobile)
│                 │     │           Color: #6b7280
│                 │     │           Font-weight: 400
│                 │     │
│                 │     └── <span className="store-orders"> ← Pedidos (condicional)
│                 │           Display: flex
│                 │           Align-items: center
│                 │           Gap: 0.375rem
│                 │           Color: #6b7280
│                 │           Font-size: 0.875rem
│                 │
│                 │           ├── <FiShoppingBag /> ← Ícone sacola
│                 │           │     Width: 16px
│                 │           │     Height: 16px
│                 │           │
│                 │           └── <span>{completed_orders} pedidos</span>
│                 │
│                 ├── <div className="store-style-badges"> ← Container de badges (condicional)
│                 │     Display: flex
│                 │     Flex-wrap: wrap
│                 │     Gap: 0.5rem
│                 │     Margin-bottom: 0.75rem
│                 │     Justify-content: center (mobile <480px)
│                 │
│                 │     └── <span className="store-style-badge"> ← Badge individual
│                 │           Display: inline-flex
│                 │           Align-items: center
│                 │           Padding: 0.25rem 0.75rem
│                 │           Font-size: 0.75rem
│                 │           Font-weight: 500
│                 │           Color: #E6A57E
│                 │           Background: rgba(230, 165, 126, 0.1)
│                 │           Border: 1px solid rgba(230, 165, 126, 0.3)
│                 │           Border-radius: 16px
│                 │           White-space: nowrap
│                 │           Conteúdo: Tag de estilo
│                 │
│                 └── <p className="store-bio"> ← Bio (condicional)
│                       Font-size: 0.9375rem (desktop), 0.875rem (mobile)
│                       Color: #6b7280
│                       Max-width: 600px
│                       Line-height: 1.5
│                       Display: -webkit-box
│                       -webkit-line-clamp: 2
│                       -webkit-box-orient: vertical
│                       Overflow: hidden
│                       Text-align: center (mobile <480px)
│                       Max-width: 100% (mobile <480px)
│
├── <section className="store-search-section">  ← Barra de Filtros (Sticky)
│   │  Background: white
│   │  Border-bottom: 1px solid #e5e7eb
│   │  Padding: 1rem 0 (desktop), 0.875rem 0 (mobile)
│   │  Position: sticky
│   │  Top: 0
│   │  Z-index: 10
│   │
│   └── <div className="container">             ← Container de conteúdo
│       │  (mesmas propriedades do container anterior)
│       │
│       └── <div className="store-filters-row"> ← Container de filtros
│             Display: flex
│             Align-items: center
│             Gap: 1.5rem (desktop), 1rem (mobile)
│             Flex-wrap: wrap
│             Flex-direction: column (mobile ≤768px)
│             Align-items: stretch (mobile ≤768px)
│
│             ├── <div className="store-search-wrapper"> ← Wrapper da busca
│             │     Position: relative
│             │     Flex: 1
│             │     Min-width: 200px
│             │     Max-width: 500px (desktop), 100% (mobile)
│             │
│             │     ├── <FiSearch className="search-icon" /> ← Ícone de busca
│             │     │     Position: absolute
│             │     │     Left: 1rem
│             │     │     Top: 50%
│             │     │     Transform: translateY(-50%)
│             │     │     Width: 18px
│             │     │     Height: 18px
│             │     │     Color: #9ca3af
│             │     │     Pointer-events: none
│             │     │
│             │     ├── <input className="store-search-input" /> ← Input de busca
│             │     │     Width: 100%
│             │     │     Padding: 0.75rem 2.5rem 0.75rem 2.75rem
│             │     │     Border: 1px solid #e5e7eb
│             │     │     Border-radius: 8px
│             │     │     Font-size: 0.9375rem
│             │     │     Background: #f9fafb
│             │     │     Transition: all 0.2s
│             │     │     Focus: border-color #E6A57E, background white, box-shadow
│             │     │
│             │     └── <button className="search-clear"> ← Botão limpar (condicional)
│             │           Position: absolute
│             │           Right: 0.5rem
│             │           Top: 50%
│             │           Transform: translateY(-50%)
│             │           Width: 28px
│             │           Height: 28px
│             │           Background: none
│             │           Border: none
│             │           Font-size: 1.25rem
│             │           Color: #9ca3af
│             │           Cursor: pointer
│             │           Border-radius: 6px
│             │           Hover: background #f3f4f6, color #6b7280
│             │           Conteúdo: "×"
│             │
│             └── <div className="store-sort-wrapper"> ← Wrapper da ordenação
│                   Flex-shrink: 0
│                   Width: 100% (mobile ≤768px)
│
│                   └── <ProductSort /> ← Componente de ordenação
│                         Margin-bottom: 0 (override)
│                         Padding: 0 (override)
│                         Background: transparent (override)
│                         Border: none (override)
│
│                         └── <div className="product-sort-select-wrapper"> ← Wrapper do select
│                               Position: relative
│                               Max-width: 220px (desktop), 100% (mobile)
│
│                               ├── <select className="product-sort-select"> ← Select
│                               │     Width: 100%
│                               │     Padding: 0.625rem 2.25rem 0.625rem 0.75rem
│                               │     Font-size: 0.875rem
│                               │     Border: 1px solid #e5e7eb
│                               │     Border-radius: 6px
│                               │     Background: #f9fafb
│                               │     Hover: border-color #E6A57E, background white
│                               │     Focus: border-color #E6A57E, background white, box-shadow
│                               │
│                               └── <div className="product-sort-icon"> ← Ícone do select
│                                     Position: absolute
│                                     Right: 0.75rem
│                                     Top: 50%
│                                     Transform: translateY(-50%)
│                                     Pointer-events: none
│                                     Color: #666
│
├── <main className="store-main">               ← Conteúdo Principal
│   │  Padding: 2.5rem 0 4rem (desktop), 2rem 0 3rem (mobile)
│   │
│   └── <div className="container">             ← Container de conteúdo
│       │  (mesmas propriedades dos containers anteriores)
│       │
│       ├── <div className="sections-loading"> ← Loading (condicional)
│       │     Display: flex
│       │     Flex-direction: column
│       │     Align-items: center
│       │     Justify-content: center
│       │     Min-height: 60vh
│       │     Padding: 3rem 1rem
│       │     Text-align: center
│       │
│       │     ├── <div className="loading-spinner"> ← Spinner
│       │     │     Width: 48px
│       │     │     Height: 48px
│       │     │     Border: 4px solid #e5e7eb
│       │     │     Border-top-color: #E6A57E
│       │     │     Border-radius: 50%
│       │     │     Animation: spin 0.8s linear infinite
│       │     │
│       │     └── <p>Carregando seções...</p>
│       │
│       ├── <div className="store-empty"> ← Vazio (condicional)
│       │     Text-align: center
│       │     Padding: 4rem 1rem
│       │     Color: #6b7280
│       │     Conteúdo: "Nenhuma seção disponível no momento."
│       │
│       └── <div className="store-sections"> ← Container de seções
│             Display: flex
│             Flex-direction: column
│             Gap: 3rem (desktop), 2.5rem (mobile)
│
│             └── <section className="store-section"> ← Seção individual (StoreSection)
│                   Margin-bottom: 0 (gap do container pai)
│                   Background: transparent (removido)
│                   Border-radius: 0 (removido)
│                   Box-shadow: none (removido)
│                   Padding: 0 (removido)
│
│                   ├── <div className="section-header"> ← Header da seção
│                   │     Display: flex
│                   │     Justify-content: space-between
│                   │     Align-items: center
│                   │     Margin-bottom: 1.25rem
│                   │     Padding-bottom: 0.75rem
│                   │     Border-bottom: 1px solid #e5e7eb
│                   │
│                   │     └── <h2 className="section-title"> ← Título
│                   │           Font-size: 1.125rem (desktop), 1rem (mobile)
│                   │           Font-weight: 600
│                   │           Color: #1a1a1a
│                   │           Text-transform: uppercase
│                   │           Letter-spacing: 0.02em
│                   │           Margin: 0
│                   │           Conteúdo: section.name
│                   │
│                   ├── <div className="section-loading"> ← Loading da seção (condicional)
│                   │     Padding: 2rem
│                   │     Display: flex
│                   │     Justify-content: center
│                   │
│                   │     └── <div className="loading-spinner-small"> ← Spinner pequeno
│                   │           Width: 32px
│                   │           Height: 32px
│                   │           Border: 3px solid #e5e7eb
│                   │           Border-top-color: #E6A57E
│                   │           Border-radius: 50%
│                   │           Animation: spin 0.8s linear infinite
│                   │           Margin: 2rem auto
│                   │
│                   ├── <div className="section-products"> ← Grid de produtos
│                   │     Display: grid
│                   │     Grid-template-columns:
│                   │       - repeat(5, 1fr) - ≥1920px, gap 1.5rem
│                   │       - repeat(4, 1fr) - ≥1280px, gap 1.25rem
│                   │       - repeat(4, 1fr) - ≥1024px, gap 1rem
│                   │       - repeat(3, 1fr) - ≥768px, gap 0.875rem
│                   │       - repeat(2, 1fr) - <768px, gap 0.75rem
│                   │       - repeat(2, 1fr) - <480px, gap 0.5rem
│                   │
│                   │     └── <ProductCard /> ← Card de produto (múltiplos)
│                   │           (estrutura detalhada abaixo)
│                   │
│                   └── <button className="section-expand-btn"> ← Botão expandir (condicional)
│                         Display: flex
│                         Align-items: center
│                         Justify-content: center
│                         Gap: 0.5rem
│                         Width: 100%
│                         Max-width: 200px (desktop), 180px (mobile), 160px (mobile pequeno)
│                         Margin: 1.5rem auto 0
│                         Padding: 0.75rem 1.5rem (desktop), 0.625rem 1.25rem (mobile)
│                         Font-size: 0.875rem (desktop), 0.8125rem (mobile)
│                         Font-weight: 500
│                         Color: #6b7280
│                         Background: transparent
│                         Border: 1px solid #e5e7eb
│                         Border-radius: 8px
│                         Cursor: pointer
│                         Transition: all 0.2s
│                         Hover: color #E6A57E, border-color #E6A57E, background rgba(230, 165, 126, 0.05)
│
│                         ├── <FiChevronDown /> OU <FiChevronUp /> ← Ícone
│                         │     Size: 18px
│                         │     Transition: transform 0.2s
│                         │
│                         └── <span>Ver mais ({hiddenCount})</span> OU "Ver menos"
│
├── <Footer />                                  ← Componente global
│
└── <StoreReviewsModal />                       ← Modal (condicional)
      Props: isOpen, onClose, sellerId
```

---

## 🎴 Estrutura Detalhada do ProductCard

### Hierarquia do ProductCard

```
<a className="product-card-marketplace">        ← Link/Card principal
│  Width: 100%
│  Min-width: 0
│  Max-width: 100%
│  Background: transparent
│  Border-radius: 0
│  Overflow: visible
│  Cursor: pointer
│  Transition: transform 0.2s ease
│  Box-shadow: none
│  Display: flex
│  Flex-direction: column
│  Height: 100%
│  Text-decoration: none
│  Color: inherit
│  Hover: transform translateY(-2px)
│  (Override na StorePage: hover translateY(-4px), box-shadow)
│
├── <div className="product-image-wrapper">    ← Container da imagem
│   │  Position: relative
│   │  Width: 100%
│   │  Padding-top: 130% (aspect ratio vertical)
│   │  Background: #f5f5f5
│   │  Overflow: hidden
│   │  Border-radius: 0
│   │  Margin-bottom: 0.75rem
│   │
│   ├── <img className="product-image" /> OU  ← Imagem do produto
│   │     Position: absolute
│   │     Top: 0
│   │     Left: 0
│   │     Width: 100% !important
│   │     Height: 100% !important
│   │     Object-fit: cover
│   │     Object-position: center
│   │     Transition: transform 0.3s ease
│   │     Background-color: #f5f5f5
│   │     Border-radius: 0
│   │     Hover (card): transform scale(1.05)
│   │
│   ├── <div className="product-image-placeholder"> ← Placeholder (condicional)
│   │     Position: absolute
│   │     Top: 0
│   │     Left: 0
│   │     Width: 100%
│   │     Height: 100%
│   │     Display: flex
│   │     Align-items: center
│   │     Justify-content: center
│   │     Font-size: 3rem
│   │     Background: #f5f5f5
│   │     Color: #9ca3af
│   │     Conteúdo: "📦"
│   │
│   ├── <button className="favorite-button">   ← Botão favorito
│   │     Position: absolute
│   │     Top: 10px
│   │     Right: 10px
│   │     Width: 36px
│   │     Height: 36px
│   │     Border-radius: 50%
│   │     Background: rgba(255, 255, 255, 0.9)
│   │     Border: none
│   │     Display: flex
│   │     Align-items: center
│   │     Justify-content: center
│   │     Cursor: pointer
│   │     Z-index: 2
│   │     Transition: all 0.2s ease
│   │     Color: #666
│   │     Box-shadow: 0 2px 8px rgba(0,0,0,0.1)
│   │     Hover: transform scale(1.1), background #fff
│   │     Active: svg transform scale(0.8)
│   │     .active: color #e31b23
│   │
│   │     └── <FiHeart />                      ← Ícone coração
│   │           Size: 20px
│   │           Fill: currentColor (se favoritado)
│   │
│   └── <span className="discount-badge">      ← Badge de desconto (condicional)
│         Position: absolute
│         Top: 0.75rem
│         Left: 0.75rem
│         Background-color: #fefefe
│         Color: #e31b23
│         Border: none
│         Padding: 0.375rem 0.625rem
│         Border-radius: 8px
│         Font-size: 0.75rem
│         Font-weight: 700
│         Z-index: 1
│         Conteúdo: "-{discountPercentage}%"
│
└── <div className="product-info">              ← Container de informações
      Padding: 0.25rem 0.5rem 0 0.5rem (desktop), 0.25rem 0.75rem 0 0.75rem (mobile)
      Display: flex
      Flex-direction: column
      Gap: 0

      ├── <p className="product-seller">        ← Nome do vendedor (condicional)
      │     Font-size: 0.8rem (desktop), 0.75rem (mobile)
      │     Color: #6b7280
      │     Margin: 0
      │     Display: -webkit-box
      │     -webkit-line-clamp: 1
      │     -webkit-box-orient: vertical
      │     Overflow: hidden
      │     Line-height: 0.9
      │     Margin-bottom: -0.25rem
      │     Margin-top: -0.125rem
      │     Conteúdo: product.seller.brand_name
      │
      ├── <h3 className="product-name">        ← Nome do produto
      │     Font-size: 0.8125rem (desktop), 0.75rem (mobile), 0.7rem (mobile pequeno)
      │     Font-weight: 600
      │     Color: #1a1a1a
      │     Margin: 0
      │     Padding: 0
      │     Display: -webkit-box
      │     -webkit-line-clamp: 2
      │     -webkit-box-orient: vertical
      │     Overflow: hidden
      │     Line-height: 1.2
      │     Min-height: 1.2em
      │     Max-height: 2.4em
      │     Text-align: left
      │     Margin-top: -0.25rem
      │     Margin-bottom: 0
      │     Conteúdo: product.name
      │
      └── <div className="product-price">      ← Container de preço
            Display: flex
            Align-items: center
            Gap: 0.5rem
            Flex-wrap: wrap
            Margin-top: 0.25rem

            ├── <span className="price-current"> OU ← Preço atual
            │     <span className="price-current price-discounted"> ← Preço com desconto
            │     Font-size: 1.1rem (desktop), 1rem (mobile), 0.95rem (mobile pequeno)
            │     Font-weight: 700
            │     Color: #1a1a1a (normal), #ef4444 (com desconto)
            │     Conteúdo: formatCurrency(sale_price || price)
            │
            └── <span className="price-original"> ← Preço original (condicional)
                  Font-size: 1.1rem
                  Color: #9ca3af
                  Text-decoration: line-through
                  Margin-left: 0.5rem
                  Conteúdo: formatCurrency(price)
```

---

## 📐 Especificações de Containers

### Container Principal (`.container`)

**Propriedades Base:**
- `max-width: 100%`
- `padding: 0 0.5rem` (desktop)

**Margens Laterais (Desktop):**
- ≥1920px: `margin-left: 6.5rem`, `margin-right: 6.5rem`
- ≥1280px: `margin-left: 5rem`, `margin-right: 5rem`
- <1280px: `margin-left: 4rem`, `margin-right: 4rem`

**Padding Lateral (Tablet/Mobile):**
- ≤1024px: `padding: 0 1.5rem`, `margin-left: 0`, `margin-right: 0`
- ≤768px: `padding: 0 1rem`
- ≤480px: `padding: 0 0.75rem`

**Uso:**
- Envolve conteúdo de todas as seções principais
- Centraliza conteúdo em desktop
- Full-width em mobile

---

### Container de Informações (`.store-info-content`)

**Propriedades:**
- `display: flex`
- `align-items: flex-start` (desktop), `center` (mobile <480px)
- `gap: 1.5rem` (desktop), `1rem` (mobile)
- `flex-direction: row` (desktop), `column` (mobile <480px)

**Conteúdo:**
- Logo à esquerda (ou acima no mobile)
- Detalhes à direita (ou abaixo no mobile)

---

### Container de Filtros (`.store-filters-row`)

**Propriedades:**
- `display: flex`
- `align-items: center` (desktop), `stretch` (mobile)
- `gap: 1.5rem` (desktop), `1rem` (mobile)
- `flex-wrap: wrap`
- `flex-direction: row` (desktop), `column` (mobile ≤768px)

**Conteúdo:**
- Busca à esquerda (flex: 1)
- Ordenação à direita (flex-shrink: 0)

---

### Container de Seções (`.store-sections`)

**Propriedades:**
- `display: flex`
- `flex-direction: column`
- `gap: 3rem` (desktop), `2.5rem` (mobile)

**Conteúdo:**
- Múltiplas `<section className="store-section">`
- Espaçamento vertical entre seções

---

### Container de Produtos (`.section-products`)

**Propriedades:**
- `display: grid`
- `grid-template-columns`: Responsivo (ver grid acima)
- `gap`: Responsivo (1.5rem → 0.5rem)

**Conteúdo:**
- Múltiplos `<ProductCard />`
- Layout em grid responsivo

---

## 🎴 Especificações do ProductCard

### Card Principal (`.product-card-marketplace`)

**Propriedades Base:**
- `width: 100%`
- `min-width: 0`
- `max-width: 100%`
- `background: transparent`
- `border-radius: 0`
- `display: flex`
- `flex-direction: column`
- `height: 100%`
- `text-decoration: none`
- `cursor: pointer`

**Hover (Geral):**
- `transform: translateY(-2px)`

**Hover (Na StorePage - Override):**
- `transform: translateY(-4px)`
- `box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1)`

---

### Container de Imagem (`.product-image-wrapper`)

**Propriedades:**
- `position: relative`
- `width: 100%`
- `padding-top: 130%` (aspect ratio vertical)
- `background: #f5f5f5`
- `overflow: hidden`
- `border-radius: 0`
- `margin-bottom: 0.75rem`

**Técnica:**
- Usa `padding-top: 130%` para manter aspect ratio
- Imagem posicionada absolutamente dentro

---

### Imagem do Produto (`.product-image`)

**Propriedades:**
- `position: absolute`
- `top: 0`
- `left: 0`
- `width: 100% !important`
- `height: 100% !important`
- `object-fit: cover`
- `object-position: center`
- `transition: transform 0.3s ease`
- `background-color: #f5f5f5`

**Hover (card):**
- `transform: scale(1.05)` (zoom sutil)

---

### Botão de Favorito (`.favorite-button`)

**Propriedades:**
- `position: absolute`
- `top: 10px`
- `right: 10px`
- `width: 36px`
- `height: 36px`
- `border-radius: 50%`
- `background: rgba(255, 255, 255, 0.9)`
- `z-index: 2`
- `box-shadow: 0 2px 8px rgba(0,0,0,0.1)`

**Estados:**
- Normal: `color: #666`
- Hover: `transform: scale(1.1)`, `background: #fff`
- Active: `color: #e31b23` (favoritado)

---

### Badge de Desconto (`.discount-badge`)

**Propriedades:**
- `position: absolute`
- `top: 0.75rem`
- `left: 0.75rem`
- `background-color: #fefefe`
- `color: #e31b23`
- `padding: 0.375rem 0.625rem`
- `border-radius: 8px`
- `font-size: 0.75rem`
- `font-weight: 700`
- `z-index: 1`

**Conteúdo:**
- `-{discountPercentage}%` (ex: "-25%")

---

### Container de Informações (`.product-info`)

**Propriedades:**
- `padding: 0.25rem 0.5rem 0 0.5rem` (desktop)
- `padding: 0.25rem 0.75rem 0 0.75rem` (mobile pequeno)
- `display: flex`
- `flex-direction: column`
- `gap: 0`

**Conteúdo:**
- Nome do vendedor (opcional)
- Nome do produto
- Preço

---

### Nome do Produto (`.product-name`)

**Propriedades:**
- `font-size: 0.8125rem` (desktop), `0.75rem` (mobile), `0.7rem` (mobile pequeno)
- `font-weight: 600`
- `color: #1a1a1a`
- `display: -webkit-box`
- `-webkit-line-clamp: 2`
- `-webkit-box-orient: vertical`
- `overflow: hidden`
- `line-height: 1.2`
- `min-height: 1.2em`
- `max-height: 2.4em`

**Comportamento:**
- Trunca em 2 linhas
- Mantém altura mínima mesmo com 1 linha

---

### Container de Preço (`.product-price`)

**Propriedades:**
- `display: flex`
- `align-items: center`
- `gap: 0.5rem`
- `flex-wrap: wrap`
- `margin-top: 0.25rem`

**Conteúdo:**
- Preço atual (sempre)
- Preço original (se houver desconto)

---

### Preço Atual (`.price-current`)

**Propriedades:**
- `font-size: 1.1rem` (desktop), `1rem` (mobile), `0.95rem` (mobile pequeno)
- `font-weight: 700`
- `color: #1a1a1a` (normal) ou `#ef4444` (com desconto - `.price-discounted`)

---

### Preço Original (`.price-original`)

**Propriedades:**
- `font-size: 1.1rem`
- `color: #9ca3af`
- `text-decoration: line-through`
- `margin-left: 0.5rem`

**Aparece apenas quando:** `sale_price < price`

---

## 🔲 Containers Removidos (Design Limpo)

### Containers que NÃO existem mais:

1. **`.store-section`** (antes tinha):
   - ❌ `background: white` (removido)
   - ❌ `border-radius: 16px` (removido)
   - ❌ `padding: 2rem` (removido)
   - ❌ `box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05)` (removido)

2. **`.store-header-content`** (substituído por `.store-info-section`):
   - ❌ Border-radius no topo (removido, agora apenas com banner)
   - ❌ Sombra específica (simplificada)

3. **Cards brancos ao redor das seções:**
   - ❌ Não há mais cards brancos
   - ✅ Layout limpo e transparente

---

## 📊 Resumo de Containers por Tipo

### Containers de Layout (Estrutura)
1. `.store-page` - Container raiz
2. `.container` - Container de conteúdo (reutilizado)
3. `.store-info-content` - Flex container horizontal/vertical
4. `.store-filters-row` - Flex container de filtros
5. `.store-sections` - Flex container vertical de seções
6. `.section-products` - Grid container de produtos

### Containers de Conteúdo (Informação)
1. `.store-info-section` - Seção de informações da loja
2. `.store-search-section` - Barra de busca sticky
3. `.store-main` - Conteúdo principal
4. `.store-section` - Seção individual de produtos

### Containers de Elementos (Componentes)
1. `.store-logo-wrapper` - Wrapper do logo
2. `.store-details` - Container de detalhes da loja
3. `.store-stats` - Container de estatísticas
4. `.store-style-badges` - Container de badges
5. `.store-search-wrapper` - Wrapper da busca
6. `.store-sort-wrapper` - Wrapper da ordenação
7. `.section-header` - Header da seção
8. `.product-image-wrapper` - Wrapper da imagem do produto
9. `.product-info` - Container de informações do produto

### Cards/Componentes Visuais
1. `.store-hero-banner` - Banner hero
2. `.store-logo` / `.store-logo-placeholder` - Logo da loja
3. `.product-card-marketplace` - Card de produto
4. `.store-style-badge` - Badge de estilo
5. `.discount-badge` - Badge de desconto
6. `.favorite-button` - Botão de favorito

---

## 🎨 Propriedades CSS Importantes por Container

### Containers com Background
- `.store-page`: `#fafafa`
- `.store-info-section`: `white`
- `.store-search-section`: `white`
- `.store-logo-placeholder`: Gradiente `#E6A57E` → `#D4946B`

### Containers com Position
- `.store-search-section`: `sticky, top: 0, z-index: 10`
- `.store-info-section.with-banner`: `relative, z-index: 1`
- `.product-image-wrapper`: `relative`
- `.favorite-button`: `absolute`
- `.discount-badge`: `absolute`
- `.search-icon`: `absolute`
- `.search-clear`: `absolute`

### Containers com Flexbox
- `.store-info-content`: `flex, align-items: flex-start`
- `.store-filters-row`: `flex, align-items: center`
- `.store-stats`: `flex, align-items: center, flex-wrap: wrap`
- `.store-style-badges`: `flex, flex-wrap: wrap`
- `.store-sections`: `flex, flex-direction: column`
- `.product-card-marketplace`: `flex, flex-direction: column`
- `.product-price`: `flex, align-items: center`

### Containers com Grid
- `.section-products`: `grid, grid-template-columns: repeat(4, 1fr)`

### Containers com Overflow
- `.store-hero-banner`: `overflow: hidden`
- `.product-image-wrapper`: `overflow: hidden`
- `.store-bio`: `overflow: hidden` (texto truncado)
- `.product-name`: `overflow: hidden` (texto truncado)

---

*Documento atualizado em: 24/01/2026*  
*Versão: 2.0 - Análise Completa + Estrutura de Containers*
