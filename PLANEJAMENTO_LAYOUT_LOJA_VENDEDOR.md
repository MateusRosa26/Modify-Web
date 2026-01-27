# Planejamento: Redesign da Página da Loja do Vendedor (StorePage)

## 📋 Objetivo

Redesenhar a página da loja do vendedor (`/store/:id`) para criar uma experiência **minimalista, responsiva, otimizada e focada nas fotos dos produtos**, seguindo os padrões já estabelecidos no resto do site.

### Metas principais:
- ✅ Destacar o banner da loja como elemento hero
- ✅ Exibir estilos da loja como badges no header
- ✅ Remover containers desnecessários (visual mais limpo)
- ✅ Melhorar a separação entre seções
- ✅ Responsividade completa (mobile-first)
- ✅ Fotos dos produtos como protagonistas
- ✅ Botão "Ver mais" nas seções para expandir produtos

---

## 📌 Definições Aprovadas

| Decisão | Escolha |
|---------|---------|
| Ordenação | Manter ordem do vendedor (seções + produtos) |
| Barra de filtros | Sticky (apenas busca) |
| Banner sem imagem | Área menor/minimalista |
| "Ver todos" nas seções | Expande na mesma página |
| Filtro de estilos | Não - apenas badges decorativas no header |

---

## 🎯 Layout Proposto (Estrutura Final)

```
┌──────────────────────────────────────────────────┐
│                Header do Site                    │
├──────────────────────────────────────────────────┤
│                                                  │
│            ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                │
│         BANNER HERO DA LOJA (400px)              │
│      (full-width, imagem impactante)             │
│            ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                │
│                                                  │
│     ┌─────┐                                      │
│     │LOGO │  Nome da Loja                        │
│     └─────┘  ★ 4.8 (128) • 45 vendas             │
│              [Streetwear] [Minimalista] [Casual] │ ← Badges de estilo
│                                                  │
│     Bio da loja em uma ou duas linhas...         │
│                                                  │
├──────────────────────────────────────────────────┤
│  🔍 Buscar produtos na loja...                   │ ← Sticky
├──────────────────────────────────────────────────┤
│                                                  │
│  NOVIDADES                                       │
│  ──────────────────────────────────              │
│  [Prod1][Prod2][Prod3][Prod4]                    │
│  [Prod5][Prod6][Prod7][Prod8]                    │
│           [ Ver mais produtos ]                  │ ← Expande seção
│                                                  │
│  MAIS VENDIDOS                                   │
│  ──────────────────────────────────              │
│  [Prod1][Prod2][Prod3][Prod4]                    │
│           [ Ver mais produtos ]                  │
│                                                  │
├──────────────────────────────────────────────────┤
│                    Footer                        │
└──────────────────────────────────────────────────┘
```

### Layout SEM Banner (Loja sem imagem de capa):

```
┌──────────────────────────────────────────────────┐
│                Header do Site                    │
├──────────────────────────────────────────────────┤
│                                                  │
│     ┌─────┐                                      │
│     │LOGO │  Nome da Loja                        │
│     └─────┘  ★ 4.8 (128) • 45 vendas             │
│              [Streetwear] [Minimalista]          │
│                                                  │
│     Bio da loja...                               │
│                                                  │
├──────────────────────────────────────────────────┤
│  🔍 Buscar produtos na loja...                   │
├──────────────────────────────────────────────────┤
│  ... seções de produtos ...                      │
└──────────────────────────────────────────────────┘
```

---

## 🛠️ Especificações Técnicas

### 1. Banner Hero da Loja

| Propriedade | Com Banner | Sem Banner |
|-------------|------------|------------|
| Desktop | 400px altura | 0px (sem área) |
| Tablet | 320px altura | 0px |
| Mobile | 240px altura | 0px |

**CSS:**
```css
.store-hero-banner {
  width: 100%;
  height: 400px;
  position: relative;
  overflow: hidden;
}

.store-hero-banner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

/* Gradiente sutil para legibilidade */
.store-hero-banner::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 40%;
  background: linear-gradient(to top, rgba(0,0,0,0.3), transparent);
  pointer-events: none;
}

/* Responsivo */
@media (max-width: 1024px) {
  .store-hero-banner { height: 320px; }
}

@media (max-width: 768px) {
  .store-hero-banner { height: 240px; }
}
```

### 2. Header da Loja (Info + Badges de Estilo)

**Estrutura:**
```
┌─────────────────────────────────────────────────────────┐
│  ┌─────┐                                                │
│  │     │  Nome da Loja                                  │
│  │LOGO │  ★ 4.8 (128 avaliações) • 45 pedidos          │
│  │     │  [Streetwear] [Minimalista] [Casual]          │
│  └─────┘                                                │
│                                                         │
│  Bio da loja em até 2 linhas com truncamento...         │
└─────────────────────────────────────────────────────────┘
```

**Características:**
- Logo: 100px × 100px (desktop), 80px × 80px (tablet), 72px × 72px (mobile)
- Com banner: Logo sobreposto (margin-top negativo de -50px)
- Sem banner: Layout normal, sem sobreposição
- Badges de estilo: Pills com cor accent (#E6A57E), apenas visuais

**CSS dos Badges:**
```css
.store-style-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.store-style-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: #E6A57E;
  background: rgba(230, 165, 126, 0.1);
  border: 1px solid rgba(230, 165, 126, 0.3);
  border-radius: 16px;
}
```

### 3. Barra de Busca (Sticky)

**Apenas busca textual** - sem ordenação ou filtros de estilo.

```
┌──────────────────────────────────────────────────┐
│  🔍 Buscar produtos na loja...                   │
└──────────────────────────────────────────────────┘
```

**CSS:**
```css
.store-search-bar {
  position: sticky;
  top: 0;
  z-index: 10;
  background: white;
  border-bottom: 1px solid #e5e7eb;
  padding: 1rem 0;
}

.store-search-input {
  width: 100%;
  max-width: 500px;
  padding: 0.75rem 1rem 0.75rem 2.75rem;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 0.9375rem;
  background: #f9fafb;
  transition: all 0.2s;
}

.store-search-input:focus {
  outline: none;
  border-color: #E6A57E;
  background: white;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.1);
}
```

### 4. Seções de Produtos (Layout Limpo)

**Remover:** background branco, border-radius, box-shadow, padding excessivo

**CSS:**
```css
.store-section {
  margin-bottom: 3rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #e5e7eb;
}

.section-title {
  font-size: 1.125rem;
  font-weight: 600;
  color: #1a1a1a;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  margin: 0;
}
```

### 5. Grid de Produtos

| Breakpoint | Colunas | Gap |
|------------|---------|-----|
| ≥1920px | 5 | 1.5rem |
| ≥1280px | 4 | 1.25rem |
| ≥1024px | 4 | 1rem |
| ≥768px | 3 | 0.875rem |
| <768px | 2 | 0.75rem |
| <480px | 2 | 0.5rem |

### 6. Botão "Ver Mais" nas Seções

**Comportamento:** 
- Inicialmente mostra até 8 produtos (2 linhas em desktop)
- Clique expande para mostrar todos os produtos da seção
- Botão muda para "Ver menos" quando expandido

**CSS:**
```css
.section-expand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  max-width: 200px;
  margin: 1.5rem auto 0;
  padding: 0.75rem 1.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #6b7280;
  background: transparent;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.section-expand-btn:hover {
  color: #E6A57E;
  border-color: #E6A57E;
  background: rgba(230, 165, 126, 0.05);
}
```

---

## 📱 Responsividade

### Desktop (≥1280px)
- Banner: 400px
- Container: margens laterais 4-6rem
- Grid: 4-5 produtos/linha
- Logo: 100px, sobreposto ao banner

### Tablet (768px - 1279px)
- Banner: 320px
- Container: padding 1.5rem
- Grid: 3-4 produtos/linha
- Logo: 80px

### Mobile (<768px)
- Banner: 240px
- Container: padding 1rem
- Grid: 2 produtos/linha
- Logo: 72px
- Header: Layout vertical (logo acima do texto)
- Busca: 100% largura

### Mobile Pequeno (<480px)
- Banner: 200px
- Container: padding 0.75rem
- Grid: 2 produtos/linha, gap menor
- Logo: 64px

---

## 🔧 Implementação

### Arquivos a Modificar:

#### 1. `src/pages/store/StorePage.tsx`

**Mudanças:**
- [ ] Adicionar estado `expandedSections` para controlar quais seções estão expandidas
- [ ] Simplificar estrutura JSX (remover containers desnecessários)
- [ ] Renderizar badges de estilo da loja no header
- [ ] Implementar lógica de "Ver mais/menos" por seção
- [ ] Ajustar busca para filtrar produtos em todas as seções

**Novo Estado:**
```typescript
// Seções expandidas (por id)
const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

// Limite inicial de produtos por seção
const INITIAL_PRODUCT_LIMIT = 8;

// Toggle expansão
const toggleSectionExpand = (sectionId: string) => {
  setExpandedSections(prev => {
    const next = new Set(prev);
    if (next.has(sectionId)) {
      next.delete(sectionId);
    } else {
      next.add(sectionId);
    }
    return next;
  });
};
```

#### 2. `src/pages/store/StorePage.css`

**Mudanças:**
- [ ] Aumentar altura do banner hero
- [ ] Criar classe para logo sobreposto (com banner) vs normal (sem banner)
- [ ] Adicionar estilos para badges de estilo
- [ ] Remover background/shadow de `.store-section`
- [ ] Adicionar estilos para botão "Ver mais"
- [ ] Simplificar `.section-header`
- [ ] Refinar grid responsivo
- [ ] Ajustar espaçamentos do container

---

## 📋 Estrutura JSX Final

```jsx
<div className="store-page">
  <Header />
  
  {/* Hero Banner - Apenas se tiver imagem */}
  {store.cover_image && (
    <section className="store-hero">
      <div className="store-hero-banner">
        <img src={store.cover_image} alt={displayName} />
      </div>
    </section>
  )}

  {/* Store Info */}
  <section className={`store-info-section ${store.cover_image ? 'with-banner' : 'no-banner'}`}>
    <div className="container">
      <div className="store-info-content">
        {/* Logo */}
        <div className="store-logo-wrapper">
          {store.profile_image ? (
            <img src={store.profile_image} alt={displayName} className="store-logo" />
          ) : (
            <div className="store-logo store-logo-placeholder">
              <span>{displayName.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="store-details">
          <h1 className="store-name">{displayName}</h1>
          
          {/* Stats */}
          <div className="store-stats">
            <button 
              className="store-rating"
              onClick={() => setIsReviewsModalOpen(true)}
            >
              <FiStar className="star-icon" />
              <span>{rating.toFixed(1)}</span>
              <span className="rating-count">({reviews})</span>
            </button>
            {store.completed_orders > 0 && (
              <span className="store-orders">
                <FiShoppingBag />
                {store.completed_orders} pedidos
              </span>
            )}
          </div>

          {/* Style Badges */}
          {store.style_tags?.length > 0 && (
            <div className="store-style-badges">
              {store.style_tags.map((tag, index) => (
                <span key={index} className="store-style-badge">{tag}</span>
              ))}
            </div>
          )}

          {/* Bio */}
          {store.bio && (
            <p className="store-bio">{store.bio}</p>
          )}
        </div>
      </div>
    </div>
  </section>

  {/* Search Bar - Sticky */}
  <section className="store-search-bar">
    <div className="container">
      <div className="store-search-wrapper">
        <FiSearch className="search-icon" />
        <input
          type="text"
          className="store-search-input"
          placeholder="Buscar produtos na loja..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button className="search-clear" onClick={() => setSearchQuery('')}>×</button>
        )}
      </div>
    </div>
  </section>

  {/* Product Sections */}
  <main className="store-main">
    <div className="container">
      {filteredSections.map((section) => (
        <StoreSection
          key={section.id}
          section={section}
          sellerId={store.id}
          isExpanded={expandedSections.has(section.id)}
          onToggleExpand={() => toggleSectionExpand(section.id)}
          onProductClick={handleProductClick}
          initialLimit={INITIAL_PRODUCT_LIMIT}
        />
      ))}
    </div>
  </main>

  <Footer />
</div>
```

### Componente StoreSection Atualizado:

```jsx
const StoreSection = ({ 
  section, 
  sellerId, 
  isExpanded, 
  onToggleExpand, 
  onProductClick,
  initialLimit 
}) => {
  const { products, isLoading } = usePublicSectionProducts(section.id, sellerId);
  
  if (isLoading) return <SectionSkeleton />;
  if (products.length === 0) return null;

  const displayedProducts = isExpanded ? products : products.slice(0, initialLimit);
  const hasMore = products.length > initialLimit;

  return (
    <section className="store-section">
      <div className="section-header">
        <h2 className="section-title">{section.name}</h2>
      </div>
      
      <div className="section-products">
        {displayedProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onClick={() => onProductClick(product)}
          />
        ))}
      </div>

      {hasMore && (
        <button 
          className="section-expand-btn"
          onClick={onToggleExpand}
        >
          {isExpanded ? (
            <>
              <FiChevronUp size={18} />
              Ver menos
            </>
          ) : (
            <>
              <FiChevronDown size={18} />
              Ver mais ({products.length - initialLimit})
            </>
          )}
        </button>
      )}
    </section>
  );
};
```

---

## ✅ Checklist de Implementação

### Fase 1: CSS - Layout Base
- [ ] Redesenhar `.store-hero-banner` (maior, full-width)
- [ ] Criar classes `.with-banner` e `.no-banner` para store-info
- [ ] Estilizar badges de estilo (`.store-style-badge`)
- [ ] Remover background/shadow de `.store-section`
- [ ] Simplificar `.section-header` (apenas linha inferior)
- [ ] Estilizar `.section-expand-btn`
- [ ] Refinar media queries de responsividade

### Fase 2: TSX - Estrutura
- [ ] Reestruturar `StorePage.tsx`
- [ ] Adicionar estado `expandedSections`
- [ ] Renderizar badges de estilo condicionalmente
- [ ] Atualizar `StoreSection` com lógica de expansão
- [ ] Ajustar busca para filtrar em seções

### Fase 3: Responsividade
- [ ] Testar desktop (1920px, 1440px, 1280px)
- [ ] Testar tablet (1024px, 768px)
- [ ] Testar mobile (480px, 375px)
- [ ] Ajustar layout do header sem banner
- [ ] Verificar comportamento sticky da busca

### Fase 4: Polimento
- [ ] Animações de expansão suaves
- [ ] Transições nos botões
- [ ] Verificar acessibilidade
- [ ] Testar com dados reais
- [ ] Performance (lazy loading nas imagens)

---

## 🎨 Cores e Estilos (Referência)

| Elemento | Valor |
|----------|-------|
| Accent | `#E6A57E` |
| Text Primary | `#1a1a1a` |
| Text Secondary | `#6b7280` |
| Background | `#fafafa` |
| Border | `#e5e7eb` |
| Border (accent) | `rgba(230, 165, 126, 0.3)` |
| Bg (accent light) | `rgba(230, 165, 126, 0.1)` |

---

## 📊 Resumo das Mudanças

| Antes | Depois |
|-------|--------|
| Banner 320px | Banner 400px (ou sem área) |
| Header com border-radius | Header limpo |
| Sem badges de estilo | Badges de estilo no header |
| Seções em cards brancos | Seções transparentes |
| Sem limite de produtos | 8 produtos + "Ver mais" |
| Dropdown ordenação | Removido |
| Dropdown filtro estilos | Removido (apenas badges) |

---

*Documento atualizado em: 24/01/2026*
*Versão: 2.0 - Definições aprovadas*
