# Implementação: Seção "Produtos Mais Vendidos" - Analytics PRO

## 📋 Resumo da Funcionalidade

Transformar a seção "Produtos Mais Vendidos" em uma interface completa com filtros, busca, paginação e visualização detalhada dos produtos, baseada na referência visual fornecida.

---

## 🎨 Componentes e Funcionalidades Identificadas

### 1. **Barra de Filtros (Top)**

#### 1.1 Tabs de Ordenação
- **"Mais vendidos"** (padrão/ativo)
- **"Menos vendidos"** (alternativa)
- Comportamento: Alterar ordenação entre crescente e decrescente por número de vendas

#### 1.2 Filtro de Categoria
- Dropdown/Select: **"Todos produtos"** (padrão)
- Opções: Lista todas as categorias do vendedor + "Todos produtos"
- Comportamento: Filtrar produtos por categoria selecionada

#### 1.3 Campo de Busca
- Input com ícone de lupa
- Placeholder: "Buscar produtos"
- Comportamento: Filtrar produtos por nome (busca parcial/case-insensitive)

---

### 2. **Lista de Produtos (Main Content)**

#### 2.1 Estrutura de Cada Item
Cada produto deve exibir:

1. **Ranking**:
   - Formato: "1º", "2º", "3º", etc.
   - Posição baseada na ordenação selecionada (Mais/Menos vendidos)

2. **Imagem do Produto**:
   - Thumbnail/imagem principal do produto
   - Circular ou quadrado arredondado
   - Fallback: Placeholder genérico se não houver imagem

3. **Nome do Produto**:
   - Texto do nome completo
   - Máximo de caracteres? (truncar se necessário)

4. **Coluna "Vendas"**:
   - Número de vendas (ex: "240", "181")
   - Formato: `formatNumber(sales)`

5. **Coluna "Total Vendas"**:
   - Valor total em R$ (ex: "R$ 2.696,90")
   - Formato: `formatCurrency(revenue)`

---

### 3. **Paginação (Bottom)**

#### 3.1 Informações de Exibição
- Texto: "Exibindo X de Y"
- Mostrar quantidade atual vs total

#### 3.2 Controles de Navegação
- Botão "← Anterior" (desabilitado na primeira página)
- Botão "Próximo →" (desabilitado na última página)
- Números de página clicáveis (ex: 1, 2, 3, 4, ..., 19)
- Página atual destacada (mesmo estilo do botão ativo das tabs)
- Ellipsis (...) quando houver muitas páginas

---

## 🔧 Adaptações Necessárias

### 1. **Interface de Dados**

**DECISÃO:** Criar novo campo `all_products` na interface (não modificar `top_products` que pode ser usado em outros lugares)

A interface atual `top_products` tem:
```typescript
{
  product_id: string;
  name: string;
  views: number;
  sales: number;
  revenue: number;
  conversion_rate: number;
  rank: number;
}
```

**Novo campo `all_products` será:**
```typescript
{
  product_id: string;
  name: string;
  image_url?: string | null; // URL da imagem principal
  category_id?: string | null;
  category_name?: string | null;
  views: number; // Do período selecionado
  sales: number; // Do período selecionado
  revenue: number; // Do período selecionado
  conversion_rate: number;
}
```

**Mantemos `top_products` intacto para não quebrar outras funcionalidades**

**Novo campo também precisa incluir:**
- ✅ `sales` e `revenue` já existem no conceito
- ❌ `image_url` ou `image` (buscar da tabela `product_images` via JOIN - otimizado)
- ❌ `category_id` ou `category_name` (para filtro de categoria)
- ❌ IMPORTANTE: Incluir TODOS os produtos ativos, não apenas os que têm vendas no período

### 2. **Modificações no Hook**

#### 2.1 Criar novo campo `all_products` (não modificar `top_products`)
- Buscar todos os produtos ativos do vendedor (status = 'ACTIVE')
- Incluir JOIN com `product_images` para pegar imagem principal (is_primary = true ou order = 0)
- Incluir JOIN com `product_categories` para pegar `category_id` e `category_name`
- Para cada produto, buscar dados de analytics (views, sales, revenue) do período selecionado
- Produtos sem vendas devem aparecer com sales = 0, revenue = 0 e views = 0
- Retornar como `all_products` na interface (mantendo `top_products` intacto)

#### 2.2 Ordenação será feita no frontend
- A lógica de "Mais vendidos" vs "Menos vendidos" será feita no componente React
- Backend retorna todos os produtos, frontend ordena conforme filtro selecionado

#### 2.3 Filtros no frontend
- Filtro por categoria: feito no componente após receber dados
- Busca por nome: feito no componente com debounce de ~300ms

---

### 3. **Componente React**

#### 3.1 Estados Locais
```typescript
const [sortOrder, setSortOrder] = useState<'most' | 'least'>('most');
const [selectedCategory, setSelectedCategory] = useState<string>('all');
const [searchQuery, setSearchQuery] = useState<string>('');
const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');
const [currentPage, setCurrentPage] = useState<number>(1);
const itemsPerPage = 5; // Confirmado: 5 itens por página
```

#### 3.1.1 Debounce para busca
```typescript
// Usar useEffect para debounce do searchQuery
useEffect(() => {
  const timer = setTimeout(() => {
    setDebouncedSearchQuery(searchQuery);
    setCurrentPage(1); // Resetar para primeira página ao buscar
  }, 300);
  return () => clearTimeout(timer);
}, [searchQuery]);
```

#### 3.2 Lógica de Filtragem e Paginação
```typescript
// IMPORTANTE: Os dados já vêm filtrados pelo período do header
// Aqui só aplicamos filtros locais e ordenação

// 1. Filtrar por categoria
let filtered = selectedCategory === 'all' 
  ? analytics.all_products // Todos os produtos ativos do período
  : analytics.all_products.filter(p => p.category_id === selectedCategory);

// 2. Filtrar por busca (usar debouncedSearchQuery)
if (debouncedSearchQuery) {
  filtered = filtered.filter(p => 
    p.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase())
  );
}

// 3. Ordenar (produtos com 0 vendas também aparecem)
if (sortOrder === 'most') {
  filtered.sort((a, b) => b.sales - a.sales);
} else {
  filtered.sort((a, b) => a.sales - b.sales);
}

// 4. Paginar
const totalPages = Math.ceil(filtered.length / itemsPerPage);
const paginated = filtered.slice(
  (currentPage - 1) * itemsPerPage,
  currentPage * itemsPerPage
);

// 5. Resetar página quando filtros mudarem
useEffect(() => {
  setCurrentPage(1);
}, [selectedCategory, debouncedSearchQuery, sortOrder]);
```

---

### 4. **Estrutura HTML/JSX**

```
<div className="products-section">
  {/* Header com título */}
  <div className="section-header">
    <h2>Produtos Mais Vendidos</h2>
  </div>

  {/* Barra de Filtros */}
  <div className="products-filters">
    {/* Tabs de ordenação */}
    <div className="filter-tabs">
      <button className={sortOrder === 'most' ? 'active' : ''}>
        Mais vendidos
      </button>
      <button className={sortOrder === 'least' ? 'active' : ''}>
        Menos vendidos
      </button>
    </div>

    {/* Filtro de categoria */}
    <select value={selectedCategory} onChange={...}>
      <option value="all">Todos produtos</option>
      {categories.map(cat => (
        <option key={cat.id} value={cat.id}>{cat.name}</option>
      ))}
    </select>

    {/* Campo de busca */}
    <div className="search-input">
      <FiSearch />
      <input 
        type="text"
        placeholder="Buscar produtos"
        value={searchQuery}
        onChange={...}
      />
    </div>
  </div>

  {/* Lista de Produtos */}
  <div className="products-table">
    {paginated.map((product, index) => {
      const rank = (currentPage - 1) * itemsPerPage + index + 1;
      return (
        <div key={product.product_id} className="product-row">
          {/* Ranking */}
          <div className="product-rank">{rank}º</div>
          
          {/* Imagem */}
          <div className="product-image">
            <img src={product.image_url || placeholder} alt={product.name} />
          </div>
          
          {/* Nome */}
          <div className="product-info">
            <h3>{product.name}</h3>
          </div>
          
          {/* Vendas */}
          <div className="product-sales">
            {formatNumber(product.sales)}
          </div>
          
          {/* Total Vendas */}
          <div className="product-revenue">
            {formatCurrency(product.revenue)}
          </div>
        </div>
      );
    })}
  </div>

  {/* Paginação */}
  <div className="products-pagination">
    <span>Exibindo {paginated.length} de {filtered.length}</span>
    
    <div className="pagination-controls">
      <button 
        disabled={currentPage === 1}
        onClick={() => setCurrentPage(p => p - 1)}
      >
        ← Anterior
      </button>
      
      {/* Números de página */}
      {generatePageNumbers(totalPages, currentPage).map(page => (
        <button
          key={page}
          className={page === currentPage ? 'active' : ''}
          onClick={() => setCurrentPage(page)}
          disabled={page === '...'}
        >
          {page}
        </button>
      ))}
      
      <button 
        disabled={currentPage === totalPages}
        onClick={() => setCurrentPage(p => p + 1)}
      >
        Próximo →
      </button>
    </div>
  </div>
</div>
```

---

### 5. **Estilização CSS**

#### 5.1 Barra de Filtros
- Layout: Flexbox horizontal com gap
- Alinhamento: Distribuído uniformemente ou agrupado
- Estilo: Similar aos `.category-tabs` existentes

#### 5.2 Lista de Produtos
- Layout: Grid ou Flexbox (dependendo se quer tabela ou cards)
- Cada item: Row com colunas (Rank, Imagem, Info, Vendas, Total)
- Hover effects nos itens

#### 5.3 Paginação
- Layout: Flexbox horizontal
- Botões: Similar aos `.category-tab` mas menor
- Página ativa: Destaque (mesma cor do tab ativo)

---

## 📝 Checklist de Implementação

### Fase 1: Preparação de Dados
- [ ] Atualizar interface para incluir `all_products` (todos produtos ativos)
- [ ] Modificar hook para buscar TODOS os produtos ativos do vendedor
- [ ] Modificar hook para incluir imagem principal via JOIN com `product_images`
- [ ] Modificar hook para incluir `category_id` e `category_name` via JOIN com `product_categories`
- [ ] Para cada produto, buscar dados de analytics do período selecionado (sales, revenue)
- [ ] Produtos sem vendas devem aparecer com sales=0 e revenue=0
- [ ] Buscar lista de todas as categorias com produtos ativos para popular o dropdown

### Fase 2: Componente Base
- [ ] Criar estados locais (sortOrder, category, search, debouncedSearch, page)
- [ ] Implementar debounce para busca (~300ms)
- [ ] Implementar lógica de filtragem (categoria + busca)
- [ ] Implementar lógica de ordenação (mais/menos vendidos)
- [ ] Implementar lógica de paginação (5 itens por página)
- [ ] Resetar página quando filtros mudarem

### Fase 3: UI - Filtros
- [ ] Criar tabs "Mais vendidos" / "Menos vendidos"
- [ ] Criar dropdown de categorias
- [ ] Criar campo de busca com ícone
- [ ] Estilizar barra de filtros

### Fase 4: UI - Lista
- [ ] Criar estrutura de row de produto
- [ ] Adicionar ranking (1º, 2º, etc)
- [ ] Adicionar imagem do produto (com fallback)
- [ ] Adicionar nome do produto
- [ ] Adicionar coluna de vendas
- [ ] Adicionar coluna de total de vendas
- [ ] Estilizar lista/table

### Fase 5: UI - Paginação
- [ ] Mostrar texto "Exibindo X de Y"
- [ ] Criar botões Anterior/Próximo
- [ ] Criar números de página
- [ ] Implementar lógica de ellipsis (...)
- [ ] Destacar página atual
- [ ] Estilizar paginação

### Fase 6: Integração e Testes
- [ ] Testar filtros funcionando corretamente
- [ ] Testar paginação
- [ ] Testar busca
- [ ] Garantir que dados estão atualizando com período selecionado
- [ ] Ajustar responsividade

---

## 🎯 Pontos de Atenção

1. **Performance**: 
   - Se houver muitos produtos, considerar paginação no backend ao invés de frontend
   - Debounce no campo de busca para não filtrar a cada tecla

2. **Dados**:
   - Produtos sem imagem: usar placeholder genérico simples
   - Produtos sem categoria: aparecem no filtro "Todos produtos", mas não terão categoria específica no dropdown

3. **Ordenação**:
   - "Menos vendidos" mostrará produtos com 0 vendas primeiro (conforme solicitado)
   - Todos os produtos ativos devem aparecer, mesmo sem vendas

4. **Estética**:
   - Manter consistência com `.category-tabs` e outros componentes existentes
   - Usar cores do tema (azul para ativo, etc)

5. **Filtro de Período (CRÍTICO)**:
   - Os dados de analytics (sales, revenue) devem respeitar o período selecionado no header
   - O hook `useSellerAnalyticsPro` já recebe o período como parâmetro
   - Modificar a busca de produtos para considerar o período ao buscar dados de analytics
   - Os filtros locais (categoria, busca, ordenação) funcionam sobre os produtos, mas os dados de vendas são do período

---

## ✅ Decisões de Implementação

1. **Itens por página:** 5 itens por página (conforme referência)

2. **Imagens:** Buscar imagem principal junto no hook através de JOIN com `product_images` (mais otimizado para performance). Se não houver imagem, usar placeholder genérico simples.

3. **Tags/Atributos:** Não implementar tags. Apenas exibir: Nome, Imagem, Vendas (número absoluto) e Total Vendas (valor financeiro).

4. **Produtos sem vendas:** Incluir produtos com 0 vendas. Deve mostrar TODOS os produtos ativos do vendedor, não apenas os que têm vendas.

5. **Busca:** Implementar debounce de ~300ms para aguardar usuário parar de digitar antes de filtrar.

6. **Filtro de categoria:** Mostrar todas as categorias que o vendedor tem produtos ativos cadastrados, não apenas as que aparecem nos `top_products`.

7. **Filtro de período:** Os dados já vêm filtrados pelo período selecionado no header da página. Os filtros locais (categoria, busca, ordenação) devem funcionar sobre esses dados já filtrados pelo período.

---

## 🔄 Ordem de Execução

1. **Fase 1:** Modificar hook para buscar imagem principal e categoria dos produtos
2. **Fase 2:** Modificar hook para incluir TODOS os produtos ativos (não apenas os com vendas)
3. **Fase 3:** Implementar filtros, ordenação e paginação no componente
4. **Fase 4:** Implementar busca com debounce
5. **Fase 5:** Implementar UI completa (filtros, lista, paginação)
6. **Fase 6:** Estilizar e ajustar responsividade
