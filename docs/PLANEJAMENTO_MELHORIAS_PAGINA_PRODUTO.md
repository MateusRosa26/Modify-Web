# Planejamento de Melhorias - Página de Detalhes do Produto

## 📋 Objetivo

Melhorar a página de detalhes do produto (`ProductDetailsPage.tsx`) para competir com marcas premium, destacando **material principal** e melhorando conversão. Adaptado ao contexto de marketplace de upcycling/segunda mão.

**Foco**: Badge de material premium (inspirado na Satisfy Running), reviews integrados, galeria melhorada e CTA sticky mobile.

---

## 📊 O que Já Temos

| Componente | Status | Dados Disponíveis |
|------------|--------|-------------------|
| **Sistema de Qualidade** | ✅ Completo | `quality_levels`, `fabric_matrix`, `finishing`, `performance`, `construction` |
| **Badges Básicos** | ✅ Funcional | Quality, Exclusivity, Fabric (visual básico) |
| **Tabela de Tamanhos** | ✅ Funcional | Modal com medidas detalhadas |
| **Sistema de Reviews** | ✅ Existe | Tabela `product_reviews` no banco |
| **Inventory & Variações** | ✅ Completo | Cores, tamanhos, estoque disponível |
| **Campo `cuidados_conservacao`** | ✅ Existe | Campo disponível no produto |
| **Galeria de Imagens** | ⚠️ Básico | Thumbnails + imagem principal (sem zoom) |
| **Descrição** | ⚠️ Texto simples | Campo `description` (sem formatação) |

---

## 🚀 Etapas de Implementação

### **ETAPA 1: Badge de Material Principal** ⭐

**Prioridade**: 🔴 Alta | **Estimativa**: 2-3h | **Dependências**: Nenhuma

**Objetivo**: Criar badge grande e destacado para material principal (ex: "ALGODÃO ORGÂNICO").

**Tarefas**:
- [ ] Criar componente `MaterialBadge` em `src/components/product/MaterialBadge/`
  - [ ] `MaterialBadge.tsx` com interface TypeScript
  - [ ] `MaterialBadge.css` (design premium)
  - [ ] `index.ts` (export)
- [ ] Integrar na `ProductDetailsPage.tsx`
  - [ ] Posicionar após título, antes dos badges secundários
  - [ ] Renderizar condicionalmente: `{product.quality?.fabric_matrix && <MaterialBadge />}`

**Critérios de Aceitação**:
- ✅ Badge exibe `product.quality.fabric_matrix.display_name` em uppercase
- ✅ Design premium: maior que badges secundários
- ✅ Posicionado estrategicamente (entre título e badges de qualidade)
- ✅ Responsivo (mobile e desktop)

**Arquivos**:
```
src/components/product/MaterialBadge/
  ├── MaterialBadge.tsx (NOVO)
  ├── MaterialBadge.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR)
```

**CSS Sugerido**:
```css
.material-badge-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.875rem 1.5rem;
  background: linear-gradient(135deg, #fafafa 0%, #f5f5f5 100%);
  border: 2px solid #1a1a1a;
  border-radius: 12px;
  font-weight: 800;
  font-size: 0.9375rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #1a1a1a;
  margin: 1rem 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}
```

---

### **ETAPA 2: Hook useProductReviews**

**Prioridade**: 🔴 Alta | **Estimativa**: 3-4h | **Dependências**: Nenhuma

**Objetivo**: Criar hook para buscar reviews do produto com cálculos de rating.

**Tarefas**:
- [ ] Criar `src/hooks/product/use-product-reviews.ts`
- [ ] Implementar query com React Query
  - [ ] Buscar reviews aprovados (`is_approved = true`)
  - [ ] Calcular rating médio
  - [ ] Calcular distribuição de ratings
  - [ ] Contar compras verificadas
- [ ] Retornar `{ reviews, summary, isLoading, error }`

**Critérios de Aceitação**:
- ✅ `summary` contém: `averageRating`, `totalReviews`, `ratingDistribution`
- ✅ Reviews ordenados por `created_at DESC`
- ✅ Cache configurado (`staleTime: 5min`)

**Código Base**:
```tsx
export function useProductReviews(productId: string) {
  return useQuery({
    queryKey: ['product-reviews', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('*')
        .eq('product_id', productId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      // Calcular summary (rating médio, distribuição, etc.)
      return { reviews: data, summary: calculateSummary(data) };
    },
    enabled: !!productId,
    staleTime: 5 * 60 * 1000
  });
}
```

---

### **ETAPA 3: Componente ProductReviews**

**Prioridade**: 🔴 Alta | **Estimativa**: 4-5h | **Dependências**: Etapa 2

**Objetivo**: Criar seção completa de reviews na página do produto.

**Tarefas**:
- [ ] Criar componente `ProductReviews` em `src/components/product/ProductReviews/`
  - [ ] `ProductReviews.tsx` (componente principal)
  - [ ] `ReviewCard.tsx` (card individual - com `React.memo`)
  - [ ] `ProductReviews.css`
  - [ ] `index.ts`
- [ ] Exibir rating médio no topo (próximo ao SKU): "⭐ 4.5 (128 avaliações)"
- [ ] Seção completa abaixo da descrição
  - [ ] Resumo (rating + contador)
  - [ ] Lista de 3 reviews iniciais
  - [ ] Botão "Ver todas" se `totalReviews > 3`
- [ ] Estados: loading, error, empty
- [ ] Integrar na `ProductDetailsPage.tsx`

**Critérios de Aceitação**:
- ✅ Rating médio aparece próximo ao SKU
- ✅ Seção de reviews abaixo da descrição
- ✅ Mostra 3 reviews inicialmente
- ✅ Loading e error states funcionam

**Arquivos**:
```
src/components/product/ProductReviews/
  ├── ProductReviews.tsx (NOVO)
  ├── ReviewCard.tsx (NOVO)
  ├── ProductReviews.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR)
```

---

### **ETAPA 4: Galeria com Zoom**

**Prioridade**: 🔴 Alta | **Estimativa**: 4-6h | **Dependências**: Nenhuma

**Objetivo**: Adicionar zoom e fullscreen nas imagens da galeria.

**Tarefas**:
- [ ] Criar componente `ImageGallery` em `src/components/product/ImageGallery/`
  - [ ] `ImageGallery.tsx`
  - [ ] `ImageGallery.css`
  - [ ] `index.ts`
- [ ] Implementar zoom ao hover (desktop)
- [ ] Implementar zoom ao clique (mobile)
- [ ] Modal fullscreen ao clicar na imagem
- [ ] Navegação entre imagens no modal (setas)
- [ ] Indicador de quantidade (ex: "1/5")
- [ ] Manter thumbnails funcionando
- [ ] Integrar na `ProductDetailsPage.tsx`

**Critérios de Aceitação**:
- ✅ Zoom funciona ao hover/clique
- ✅ Modal fullscreen abre ao clicar
- ✅ Navegação por setas funciona
- ✅ Thumbnails continuam funcionando
- ✅ Performance: sem lag no scroll

**Arquivos**:
```
src/components/product/ImageGallery/
  ├── ImageGallery.tsx (NOVO)
  ├── ImageGallery.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR - substituir galeria atual)
```

**Bibliotecas Sugeridas**:
- `react-image-zoom` ou CSS custom para zoom
- `react-modal` ou modal custom para fullscreen

---

### **ETAPA 5: CTA Sticky Mobile**

**Prioridade**: 🔴 Alta | **Estimativa**: 3-4h | **Dependências**: Nenhuma

**Objetivo**: Barra fixa no rodapé mobile com preço e botão de compra.

**Tarefas**:
- [ ] Criar hook `useStickyCTA` em `src/hooks/product/use-sticky-cta.ts`
  - [ ] Detectar scroll e breakpoint mobile (< 768px)
  - [ ] Usar `requestAnimationFrame` para performance
  - [ ] Retornar `{ isSticky, shouldShow }`
- [ ] Criar componente `StickyCTABar` em `src/components/product/StickyCTABar/`
  - [ ] `StickyCTABar.tsx`
  - [ ] `StickyCTABar.css`
  - [ ] `index.ts`
- [ ] Exibir preço atual (com desconto se houver)
- [ ] Botão "Adicionar ao Carrinho"
- [ ] Validação: aviso se cor/tamanho não selecionado
- [ ] Integrar na `ProductDetailsPage.tsx`

**Critérios de Aceitação**:
- ✅ Aparece apenas em mobile/tablet (< 768px)
- ✅ Aparece quando scroll > 200px do topo
- ✅ Mostra preço atual
- ✅ Botão desabilitado se tamanho não selecionado
- ✅ Performance: sem lag no scroll

**Arquivos**:
```
src/hooks/product/use-sticky-cta.ts (NOVO)
src/components/product/StickyCTABar/
  ├── StickyCTABar.tsx (NOVO)
  ├── StickyCTABar.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR)
```

---

### **ETAPA 6: Descrição com Bullets**

**Prioridade**: 🟡 Média | **Estimativa**: 2-3h | **Dependências**: Nenhuma

**Objetivo**: Extrair informações técnicas e criar bullets visuais acima da descrição.

**Tarefas**:
- [ ] Criar utilitário `extractProductHighlights` em `src/utils/product-highlights.ts`
  - [ ] Extrair: material, gramatura, acabamentos, performance, construção
- [ ] Criar componente `DescriptionHighlights` em `src/components/product/DescriptionHighlights/`
  - [ ] `DescriptionHighlights.tsx` (com `React.memo`)
  - [ ] `DescriptionHighlights.css`
  - [ ] `index.ts`
- [ ] Renderizar lista com bullets (✓)
- [ ] Posicionar acima da descrição completa
- [ ] Integrar na `ProductDetailsPage.tsx`

**Critérios de Aceitação**:
- ✅ Bullets aparecem apenas se houver dados técnicos
- ✅ Formato: "✓ Material: Algodão Orgânico"
- ✅ Posicionado entre título e descrição completa

**Arquivos**:
```
src/utils/product-highlights.ts (NOVO)
src/components/product/DescriptionHighlights/
  ├── DescriptionHighlights.tsx (NOVO)
  ├── DescriptionHighlights.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR)
```

---

### **ETAPA 7: Badges de Estoque**

**Prioridade**: 🟡 Média | **Estimativa**: 2-3h | **Dependências**: Nenhuma

**Objetivo**: Adicionar indicadores visuais de estoque baixo.

**Tarefas**:
- [ ] Criar hook `useProductStock` em `src/hooks/product/use-product-stock.ts`
  - [ ] Calcular estoque total
  - [ ] Determinar status (baixo/crítico/esgotado)
  - [ ] Gerar mensagem apropriada
- [ ] Criar componente `StockIndicator` em `src/components/product/StockIndicator/`
  - [ ] `StockIndicator.tsx`
  - [ ] `StockIndicator.css`
  - [ ] `index.ts`
- [ ] Badge "Últimas unidades" (< 10 unidades)
- [ ] Badge "Esgotando" (< 5 unidades)
- [ ] Exibir quantidade exata quando baixo
- [ ] Integrar na `ProductDetailsPage.tsx`

**Critérios de Aceitação**:
- ✅ Badge aparece apenas se estoque < 10
- ✅ "Esgotando" se estoque < 5
- ✅ "Últimas unidades" se estoque 5-9
- ✅ Mostra quantidade exata

**Arquivos**:
```
src/hooks/product/use-product-stock.ts (NOVO)
src/components/product/StockIndicator/
  ├── StockIndicator.tsx (NOVO)
  ├── StockIndicator.css (NOVO)
  └── index.ts (NOVO)

src/pages/product/ProductDetailsPage.tsx (MODIFICAR)
```

---

### **ETAPA 8: Melhorias de Badges Secundários**

**Prioridade**: 🟡 Média | **Estimativa**: 2-3h | **Dependências**: Etapa 1

**Objetivo**: Redesign visual dos badges de qualidade e exclusividade.

**Tarefas**:
- [ ] Revisar CSS dos badges atuais em `ProductDetailsPage.css`
- [ ] Ajustar tamanho e espaçamento
- [ ] Melhorar contraste e legibilidade
- [ ] Garantir hierarquia visual clara (Material > Quality > Exclusivity)
- [ ] Testar responsividade

**Critérios de Aceitação**:
- ✅ Hierarquia visual clara (Material > outros badges)
- ✅ Legibilidade melhorada
- ✅ Responsivo

**Arquivos**:
```
src/pages/product/ProductDetailsPage.css (MODIFICAR)
```

---

## 📐 Estrutura Visual da Página

```
┌─────────────────────────────────────────────────────────┐
│ Header (fixo)                                            │
├─────────────────────────────────────────────────────────┤
│ Breadcrumbs: Início > Marketplace > Categoria > Produto │
├──────────────────────────┬──────────────────────────────┤
│                          │ [Marca/Vendedor]             │
│  ┌─────────────────┐    │ Nome do Produto              │
│  │                 │    │ SKU: XXX-XXX                 │
│  │  Galeria de     │    │ ⭐ 4.5 (128 avaliações)      │
│  │  Imagens        │    │                              │
│  │  [Zoom + Full]  │    │ R$ 299,90                    │
│  │  [1/5] ◄ ►      │    │                              │
│  └─────────────────┘    │ [🧶 ALGODÃO ORGÂNICO] ← ETAPA 1
│                          │                              │
│  Thumbnails              │ [✨ Premium] [🔥 Edição]     │
│  [img][img][img]         │                              │
│                          │ Cor: [●][●][●]               │
│                          │ Tamanho: [P][M][G][GG]      │
│                          │ [📏 Tabela de Medidas]       │
│                          │                              │
│                          │ [🛒 ADICIONAR AO CARRINHO]  │
│                          │ [💚 Favoritar]               │
│                          │                              │
│                          │ 📦 Vendido por [Loja]        │
├──────────────────────────┴──────────────────────────────┤
│ Descrição Rápida (Bullets) ← ETAPA 6                    │
│ • Material: Algodão Orgânico                             │
│ • Gramatura: 8/10                                        │
├─────────────────────────────────────────────────────────┤
│ Descrição Completa                                       │
├─────────────────────────────────────────────────────────┤
│ Especificações de Qualidade                              │
├─────────────────────────────────────────────────────────┤
│ Avaliações (4.5/5 - 128 avaliações) ← ETAPA 3           │
│ [3 reviews + botão "Ver todas"]                         │
├─────────────────────────────────────────────────────────┤
│ Cuidados e Conservação                                   │
└─────────────────────────────────────────────────────────┘

Mobile: CTA Sticky no rodapé ← ETAPA 5
┌─────────────────────────────────────────┐
│ [Preço] [🛒 ADICIONAR AO CARRINHO]     │
└─────────────────────────────────────────┘
```

---

## ✅ Ordem Recomendada de Implementação

### **Fase 1 - Fundação** (Etapas Independentes)
1. **Etapa 1**: Badge de Material Principal
2. **Etapa 2**: Hook useProductReviews
3. **Etapa 4**: Galeria com Zoom

### **Fase 2 - Funcionalidades Principais**
4. **Etapa 3**: Componente ProductReviews (depende da Etapa 2)
5. **Etapa 5**: CTA Sticky Mobile

### **Fase 3 - Melhorias Visuais**
6. **Etapa 6**: Descrição com Bullets
7. **Etapa 7**: Badges de Estoque
8. **Etapa 8**: Melhorias de Badges Secundários (depende da Etapa 1)

---

## 🎨 Especificações de Design

### Paleta de Cores
- Preto: `#1a1a1a`
- Cinza claro: `#f5f5f5`
- Brand color: `#E6A57E` (já existente)
- Texto secundário: `#666`
- Borders: `#e5e5e5`

### Tipografia
- Títulos: `Inter`, bold (700-800)
- Corpo: `Inter`, regular (400-500)
- Badges: uppercase, letter-spacing 0.1em

---

## ✅ Checklist de Validação

Cada etapa deve passar por:
- [ ] Funcionalidade: Funciona como esperado
- [ ] Visual: Alinhado com design proposto
- [ ] Responsivo: Funciona em mobile e desktop
- [ ] Performance: Sem impacto negativo
- [ ] Acessibilidade: ARIA labels, semântica HTML
- [ ] Integração: Não quebra funcionalidades existentes
- [ ] TypeScript: Sem erros de tipo
- [ ] CSS: Sem conflitos de estilo

---

## 📝 Notas Importantes

### ❌ O que NÃO implementar
- Informações de "Modelo veste X" (não temos modelos)
- Informações detalhadas de produção/origem (marketplace, não produção)
- Certificações complexas de sustentabilidade (contexto diferente)
- Parcelamento na página (removido do planejamento)

### ✅ Boas Práticas
- Usar `React.memo` em componentes puros
- Usar `useMemo` para cálculos pesados
- Usar `useCallback` para funções passadas como props
- TypeScript: interfaces explícitas
- React Query: cache adequado (`staleTime`, `gcTime`)
- Performance: lazy load de imagens, debounce em scroll

---

## 📊 Resumo das Etapas

| Etapa | Nome | Prioridade | Tempo |
|-------|------|------------|-------|
| 1 | Badge de Material Principal | 🔴 Alta | 2-3h |
| 2 | Hook useProductReviews | 🔴 Alta | 3-4h |
| 3 | Componente ProductReviews | 🔴 Alta | 4-5h |
| 4 | Galeria com Zoom | 🔴 Alta | 4-6h |
| 5 | CTA Sticky Mobile | 🔴 Alta | 3-4h |
| 6 | Descrição com Bullets | 🟡 Média | 2-3h |
| 7 | Badges de Estoque | 🟡 Média | 2-3h |
| 8 | Melhorias de Badges Secundários | 🟡 Média | 2-3h |

**Tempo Total Estimado**: 22-31 horas

---

**Documento criado em**: 2024  
**Status**: 📝 Pronto para Implementação Faseada
