# Planejamento: Melhorias na Sidebar de Filtros (Explore/Products)

## 📋 Objetivo
Melhorar a experiência do usuário na sidebar de filtros da página explore/products, tornando-a mais moderna, intuitiva e funcional, seguindo as melhores práticas de desenvolvimento React/TypeScript.

---

## 🏗️ Princípios de Implementação

### **Melhores Práticas a Seguir:**
- ✅ **TypeScript**: Tipagem forte em todas as funções e componentes
- ✅ **Performance**: Uso de `useMemo`, `useCallback` e debounce quando necessário
- ✅ **Acessibilidade**: ARIA labels, navegação por teclado, contraste adequado
- ✅ **Separação de Responsabilidades**: Hooks customizados, utils, constantes
- ✅ **Código Limpo**: Funções pequenas, nomes descritivos, comentários quando necessário
- ✅ **Tratamento de Erros**: Validação de dados e fallbacks
- ✅ **Responsividade**: Mobile-first approach, breakpoints consistentes
- ✅ **Testabilidade**: Código modular e fácil de testar

---

## 🎯 Fases de Implementação

### **FASE 1: Melhorias Visuais e Estruturais** ⭐ (Prioridade Alta)
*Foco: Visual moderno, hierarquia clara e organização melhor*

### **FASE 2: Funcionalidades de UX** ⭐⭐ (Prioridade Alta)
*Foco: Interatividade, busca e seções colapsáveis*

### **FASE 3: Melhorias Avançadas** ⭐⭐⭐ (Prioridade Média/Baixa)
*Foco: Contadores, chips, agrupamento e features extras*

---

## 🔧 Preparação: Estrutura de Código

### **Etapa 0.1: Criar Constantes e Tipos**
**Objetivo:** Centralizar constantes e melhorar tipagem

**Arquivos a criar/modificar:**
- `src/components/product/ProductFilters.constants.ts` (novo)
- `src/components/product/ProductFilters.types.ts` (novo - se necessário)

**Passos:**
1. ✅ Criar arquivo de constantes com mapeamento de ícones por seção
2. ✅ Criar constantes para keys de seções (evitar magic strings)
3. ✅ Exportar tipos reutilizáveis se necessário

**Critérios de verificação:**
- [ ] Constantes estão centralizadas
- [ ] Não há magic strings no código
- [ ] Tipos estão bem definidos
- [ ] Código está mais manutenível

**Estrutura a criar:**
```typescript
// ProductFilters.constants.ts
import { 
  FiGrid, FiUsers, FiDollarSign, FiTag, 
  FiBriefcase, FiRuler, FiPalette 
} from 'react-icons/fi';

export const FILTER_SECTION_KEYS = {
  SECTION: 'section',
  GENDER: 'gender',
  PRICE: 'price',
  CATEGORY: 'category',
  SUBCATEGORY: 'subcategory',
  BRAND: 'brand',
  SIZE: 'size',
  COLOR: 'color',
} as const;

export const FILTER_SECTION_ICONS = {
  [FILTER_SECTION_KEYS.SECTION]: FiGrid,
  [FILTER_SECTION_KEYS.GENDER]: FiUsers,
  [FILTER_SECTION_KEYS.PRICE]: FiDollarSign,
  [FILTER_SECTION_KEYS.CATEGORY]: FiTag,
  [FILTER_SECTION_KEYS.SUBCATEGORY]: FiTag,
  [FILTER_SECTION_KEYS.BRAND]: FiBriefcase,
  [FILTER_SECTION_KEYS.SIZE]: FiRuler,
  [FILTER_SECTION_KEYS.COLOR]: FiPalette,
} as const;

export const DEFAULT_EXPANDED_SECTIONS = new Set([
  FILTER_SECTION_KEYS.SECTION,
  FILTER_SECTION_KEYS.GENDER,
  FILTER_SECTION_KEYS.PRICE,
  FILTER_SECTION_KEYS.CATEGORY,
  FILTER_SECTION_KEYS.BRAND,
  FILTER_SECTION_KEYS.SIZE,
  FILTER_SECTION_KEYS.COLOR,
]);
```

---

### **Etapa 0.2: Criar Hook Customizado para Debounce**
**Objetivo:** Reutilizar lógica de debounce para busca

**Arquivos a criar:**
- `src/hooks/useDebounce.ts` (novo)

**Passos:**
1. ✅ Criar hook `useDebounce` genérico e reutilizável
2. ✅ Tipar corretamente com TypeScript
3. ✅ Adicionar cleanup no useEffect

**Critérios de verificação:**
- [ ] Hook está tipado corretamente
- [ ] Cleanup funciona corretamente
- [ ] Hook é reutilizável
- [ ] Performance está otimizada

**Código a criar:**
```typescript
// useDebounce.ts
import { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}
```

---

## 📝 FASE 1: Melhorias Visuais e Estruturais

### **Etapa 1.1: Adicionar Ícones nas Seções de Filtros**
**Objetivo:** Melhorar identificação visual rápida de cada seção

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`
- `src/components/product/ProductFilters.constants.ts` (criar se não existir)

**Passos:**
1. ✅ Usar constantes criadas na Etapa 0.1 (FILTER_SECTION_ICONS)
2. ✅ Criar função helper `getSectionIcon(sectionKey: string)` para obter ícone
3. ✅ Adicionar ícone antes de cada `<h3 className="filter-title">` usando a função helper
4. ✅ Adicionar `aria-hidden="true"` nos ícones SVG (acessibilidade)
5. ✅ Estilizar ícones no CSS (tamanho, cor, espaçamento)
6. ✅ Usar `useMemo` para otimizar renderização se necessário

**Boas Práticas:**
- Usar constantes ao invés de magic strings
- Função helper para reutilização
- Acessibilidade desde o início
- Performance com useMemo se necessário

**Critérios de verificação:**
- [ ] Todos os títulos de seção têm ícones visíveis
- [ ] Ícones estão alinhados corretamente com o texto
- [ ] Ícones têm tamanho consistente (16-18px)
- [ ] Ícones têm cor adequada (#666 ou #1a1a1a)
- [ ] Espaçamento entre ícone e texto está correto (0.5rem)

**CSS a adicionar:**
```css
.filter-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  /* Garantir que não quebra em mobile */
  flex-wrap: nowrap;
}

.filter-title svg {
  width: 16px;
  height: 16px;
  color: #666;
  flex-shrink: 0;
  /* Garantir acessibilidade - ícone não interfere no texto */
  pointer-events: none;
}

/* Responsive - ajustar tamanho em mobile */
@media (max-width: 768px) {
  .filter-title svg {
    width: 14px;
    height: 14px;
  }
}
```

**Boas Práticas CSS:**
- Usar `flex-shrink: 0` para ícones não encolherem
- `pointer-events: none` em ícones decorativos
- Considerar responsividade desde o início
- Usar variáveis CSS se o projeto usar (ex: `--icon-size: 16px`)

---

### **Etapa 1.2: Melhorar Header da Sidebar**
**Objetivo:** Tornar o header mais informativo e visualmente atraente

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Adicionar contador de filtros ativos no título (ex: "Filtros (3)")
2. ✅ Melhorar badge de filtros ativos (tornar mais visível)
3. ✅ Melhorar botão "Limpar filtros" (estilo mais destacado)
4. ✅ Adicionar ícone no botão "Limpar filtros" (FiX ou FiTrash2)

**Critérios de verificação:**
- [ ] Contador aparece quando há filtros ativos: "Filtros (3)"
- [ ] Badge está mais visível (pode ser um círculo com número)
- [ ] Botão "Limpar filtros" tem estilo mais destacado (background ou border)
- [ ] Botão tem ícone visível
- [ ] Layout do header está balanceado

**CSS a modificar:**
```css
.filters-title {
  /* Adicionar contador visual */
}

.active-filters-badge {
  /* Transformar em badge com número */
  background: #000;
  color: white;
  padding: 0.125rem 0.375rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  min-width: 20px;
  text-align: center;
}

.clear-filters {
  /* Melhorar estilo */
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 0.75rem;
  background: #f5f5f5;
  border-radius: 6px;
  transition: all 0.2s;
}

.clear-filters:hover {
  background: #e5e5e5;
}
```

---

### **Etapa 1.3: Customizar Scrollbar**
**Objetivo:** Scrollbar mais discreta e alinhada ao design

**Arquivos a modificar:**
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Adicionar estilos customizados para scrollbar do `.filters-content`
2. ✅ Adicionar estilos para scrollbar das listas (`.filter-checkboxes`)

**Critérios de verificação:**
- [ ] Scrollbar do conteúdo principal está customizada
- [ ] Scrollbar das listas está customizada
- [ ] Scrollbar é discreta (largura fina, cor suave)
- [ ] Scrollbar funciona em Chrome, Firefox e Safari

**CSS a adicionar:**
```css
/* Webkit (Chrome, Safari, Edge) */
.filters-content::-webkit-scrollbar {
  width: 6px;
}

.filters-content::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.filters-content::-webkit-scrollbar-thumb {
  background: #cbd5e0;
  border-radius: 3px;
  transition: background 0.2s ease;
}

.filters-content::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Firefox */
.filters-content {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e0 #f1f1f1;
}

/* Aplicar também nas listas scrolláveis */
.filter-checkboxes::-webkit-scrollbar {
  width: 4px;
}

.filter-checkboxes::-webkit-scrollbar-track {
  background: transparent;
}

.filter-checkboxes::-webkit-scrollbar-thumb {
  background: #cbd5e0;
  border-radius: 2px;
}

.filter-checkboxes {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e0 transparent;
}
```

**Boas Práticas CSS:**
- Suporte para Webkit e Firefox
- Transições suaves no hover
- Scrollbar mais fina em listas internas
- Background transparente em listas para não competir visualmente

---

### **Etapa 1.4: Melhorar Estados Visuais (Hover, Active, Selected)**
**Objetivo:** Feedback visual mais claro para interações

**Arquivos a modificar:**
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Melhorar hover em `.filter-option`
2. ✅ Melhorar hover em `.filter-checkbox`
3. ✅ Melhorar estado checked em checkboxes
4. ✅ Melhorar estado checked em radio buttons
5. ✅ Adicionar transições suaves

**Critérios de verificação:**
- [ ] Hover em opções de filtro é visível e suave
- [ ] Checkboxes selecionados têm feedback visual claro
- [ ] Radio buttons selecionados têm feedback visual claro
- [ ] Transições são suaves (0.2s ease)
- [ ] Estados não conflitam entre si

**CSS a modificar:**
```css
.filter-option {
  padding: 0.5rem;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.filter-option:hover {
  background: #f9f9f9;
  color: #000;
}

.filter-option input[type="radio"]:checked + span {
  font-weight: 600;
  color: #000;
}

.filter-checkbox {
  padding: 0.5rem;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.filter-checkbox:hover {
  background: #f9f9f9;
}

.filter-checkbox input[type="checkbox"]:checked + span {
  font-weight: 600;
  color: #000;
}
```

---

### **Etapa 1.5: Ajustar Espaçamentos e Hierarquia Visual**
**Objetivo:** Melhor organização visual e hierarquia clara

**Arquivos a modificar:**
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Reduzir gap entre seções de 2rem para 1.5rem
2. ✅ Ajustar padding do `.filters-content`
3. ✅ Melhorar espaçamento interno das seções
4. ✅ Ajustar tamanhos de fonte para melhor hierarquia

**Critérios de verificação:**
- [ ] Gap entre seções está em 1.5rem
- [ ] Padding do conteúdo está balanceado
- [ ] Hierarquia visual está clara (títulos maiores que opções)
- [ ] Espaçamentos são consistentes em toda a sidebar

**CSS a modificar:**
```css
.filters-content {
  gap: 1.5rem; /* Era 2rem */
  padding: 1.25rem 1.5rem; /* Ajustar se necessário */
}

.filter-section {
  gap: 0.875rem; /* Ajustar se necessário */
}
```

---

## 📝 FASE 2: Funcionalidades de UX

### **Etapa 2.1: Implementar Seções Colapsáveis**
**Objetivo:** Permitir que usuário expanda/colapse seções individualmente

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Criar estado para controlar quais seções estão expandidas
2. ✅ Adicionar botão de toggle em cada seção
3. ✅ Adicionar ícone de seta que rotaciona (FiChevronDown)
4. ✅ Implementar animação de expand/collapse
5. ✅ Salvar estado no localStorage (opcional)

**Critérios de verificação:**
- [ ] Cada seção tem botão de expandir/colapsar
- [ ] Ícone de seta rotaciona quando expande/colapsa
- [ ] Animação de expand/collapse é suave
- [ ] Conteúdo fica oculto quando colapsado
- [ ] Estado persiste durante navegação (se implementado localStorage)

**Estrutura a adicionar:**
```tsx
// Usar constantes ao invés de magic strings
import { FILTER_SECTION_KEYS, DEFAULT_EXPANDED_SECTIONS } from './ProductFilters.constants';

// Hook customizado para gerenciar seções expandidas (melhor prática)
const useExpandedSections = (initialSections: Set<string> = DEFAULT_EXPANDED_SECTIONS) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(initialSections);

  const toggleSection = useCallback((sectionKey: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionKey)) {
        newSet.delete(sectionKey);
      } else {
        newSet.add(sectionKey);
      }
      return newSet;
    });
  }, []);

  const isExpanded = useCallback((sectionKey: string) => {
    return expandedSections.has(sectionKey);
  }, [expandedSections]);

  return { expandedSections, toggleSection, isExpanded };
};

// No componente:
const { expandedSections, toggleSection, isExpanded } = useExpandedSections();

// Salvar no localStorage (opcional, mas recomendado)
useEffect(() => {
  const saved = localStorage.getItem('filter-expanded-sections');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      setExpandedSections(new Set(parsed));
    } catch (e) {
      console.error('Erro ao carregar seções expandidas:', e);
    }
  }
}, []);

useEffect(() => {
  localStorage.setItem(
    'filter-expanded-sections', 
    JSON.stringify(Array.from(expandedSections))
  );
}, [expandedSections]);
```

**Boas Práticas:**
- Hook customizado para lógica reutilizável
- `useCallback` para evitar re-renders desnecessários
- Tratamento de erros no localStorage
- Validação de dados ao carregar do localStorage

**CSS a adicionar:**
```css
.filter-section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
  /* Área de toque adequada para mobile */
  min-height: 44px;
  padding: 0.5rem 0;
  /* Feedback visual no hover */
  transition: background-color 0.2s ease;
}

.filter-section-header:hover {
  background-color: #f9f9f9;
  border-radius: 4px;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  margin-left: -0.5rem;
  margin-right: -0.5rem;
}

.filter-section-toggle {
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.3s ease, background-color 0.2s ease;
  border-radius: 4px;
  /* Área de toque adequada */
  min-width: 44px;
  min-height: 44px;
  flex-shrink: 0;
}

.filter-section-toggle:hover {
  background-color: #f0f0f0;
}

.filter-section-toggle.expanded {
  transform: rotate(180deg);
}

.filter-section-content {
  overflow: hidden;
  /* Usar max-height grande ao invés de auto para animação suave */
  max-height: 1000px;
  transition: max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1), 
              opacity 0.3s ease,
              margin-top 0.3s ease;
  opacity: 1;
  margin-top: 1rem;
}

.filter-section-content.collapsed {
  max-height: 0;
  opacity: 0;
  margin-top: 0;
  /* Garantir que conteúdo não seja clicável quando colapsado */
  pointer-events: none;
}
```

**Boas Práticas CSS:**
- `cubic-bezier` para animações mais naturais
- Área de toque adequada (44px mínimo)
- Feedback visual no hover
- `pointer-events: none` quando colapsado
- `max-height` grande ao invés de `auto` para animação suave
- Transições performáticas

---

### **Etapa 2.2: Adicionar Busca em Listas Longas (Marcas)**
**Objetivo:** Facilitar encontrar marcas em listas grandes

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Adicionar estado para busca de marcas
2. ✅ Adicionar input de busca acima da lista de marcas
3. ✅ Filtrar marcas baseado no input
4. ✅ Adicionar ícone de busca (FiSearch)
5. ✅ Mostrar mensagem quando não há resultados

**Critérios de verificação:**
- [ ] Input de busca aparece acima da lista de marcas
- [ ] Busca filtra marcas em tempo real
- [ ] Ícone de busca está visível
- [ ] Mensagem aparece quando não há resultados
- [ ] Busca é case-insensitive

**Estrutura a adicionar:**
```tsx
import { useDebounce } from '@hooks/useDebounce';
import { useMemo } from 'react';

const [brandSearch, setBrandSearch] = useState('');
const debouncedBrandSearch = useDebounce(brandSearch, 300); // Debounce de 300ms

// useMemo para otimizar performance - só recalcula quando necessário
const filteredBrands = useMemo(() => {
  if (!debouncedBrandSearch.trim()) {
    return brands;
  }
  
  const searchLower = debouncedBrandSearch.toLowerCase().trim();
  return brands.filter(brand => {
    if (!brand?.brand_name) return false;
    return brand.brand_name.toLowerCase().includes(searchLower);
  });
}, [brands, debouncedBrandSearch]);

// Mensagem quando não há resultados
const hasNoResults = debouncedBrandSearch.trim() && filteredBrands.length === 0;
```

**Boas Práticas:**
- Debounce para evitar muitas re-renderizações
- `useMemo` para otimizar cálculos
- Validação de dados (null checks)
- Trim para evitar espaços em branco
- Mensagem clara quando não há resultados

**CSS a adicionar:**
```css
.filter-search-wrapper {
  position: relative;
  margin-bottom: 0.75rem;
}

.filter-search-input {
  width: 100%;
  padding: 0.625rem 0.625rem 0.625rem 2.25rem;
  border: 1px solid #e5e5e5;
  border-radius: 6px;
  font-size: 0.875rem;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  background: #fff;
  /* Área de toque adequada */
  min-height: 44px;
  box-sizing: border-box;
}

.filter-search-input:focus {
  outline: none;
  border-color: #000;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

.filter-search-input::placeholder {
  color: #999;
}

.filter-search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #999;
  width: 16px;
  height: 16px;
  pointer-events: none;
  z-index: 1;
}

/* Botão de limpar busca (opcional) */
.filter-search-clear {
  position: absolute;
  right: 0.5rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.25rem;
  display: flex;
  align-items: center;
  color: #999;
  border-radius: 4px;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.filter-search-clear:hover {
  background-color: #f0f0f0;
  color: #666;
}
```

**Boas Práticas CSS:**
- Estados de focus bem definidos
- Área de toque adequada
- Botão de limpar busca para melhor UX
- Transições suaves
- Box-shadow sutil no focus

---

### **Etapa 2.3: Melhorar Inputs de Preço**
**Objetivo:** Tornar inputs de preço mais intuitivos e com melhor UX

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Criar função helper `formatCurrencyInput(value: string): string` para formatação
2. ✅ Criar função helper `parseCurrencyInput(value: string): number` para parsing
3. ✅ Adicionar prefixo "R$" nos inputs
4. ✅ Melhorar placeholder (ex: "Mínimo" / "Máximo")
5. ✅ Adicionar validação de valores (min < max, valores positivos)
6. ✅ Melhorar layout dos inputs
7. ✅ Adicionar validação visual (borda vermelha se inválido)
8. ✅ Usar `useCallback` para handlers de input

**Boas Práticas:**
- Funções helper para formatação/parsing
- Validação de dados antes de aplicar filtros
- Feedback visual imediato
- Performance com useCallback

**Critérios de verificação:**
- [ ] Inputs têm prefixo "R$" visível
- [ ] Placeholders são informativos
- [ ] Layout dos inputs está melhorado
- [ ] Validação visual funciona (borda vermelha se inválido)

**Código TypeScript a adicionar:**
```tsx
// Helpers para formatação de moeda
const formatCurrencyInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) return '';
  return value.toFixed(2).replace('.', ',');
};

const parseCurrencyInput = (value: string): number | undefined => {
  const cleaned = value.replace(/[^\d,]/g, '').replace(',', '.');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? undefined : parsed;
};

// Validação
const validatePriceRange = (min?: number, max?: number): boolean => {
  if (min === undefined || max === undefined) return true;
  if (min < 0 || max < 0) return false;
  return min <= max;
};

// Handlers com useCallback
const handleMinPriceChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
  const value = parseCurrencyInput(e.target.value);
  if (value !== undefined && value < 0) return; // Validação
  
  const newMin = value;
  if (newMin !== undefined && localFilters.maxPrice !== undefined) {
    if (newMin > localFilters.maxPrice) {
      // Mostrar erro visual
      return;
    }
  }
  
  handlePriceChange('min', e.target.value);
}, [localFilters.maxPrice, handlePriceChange]);

const handleMaxPriceChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
  const value = parseCurrencyInput(e.target.value);
  if (value !== undefined && value < 0) return;
  
  const newMax = value;
  if (newMax !== undefined && localFilters.minPrice !== undefined) {
    if (newMax < localFilters.minPrice) {
      // Mostrar erro visual
      return;
    }
  }
  
  handlePriceChange('max', e.target.value);
}, [localFilters.minPrice, handlePriceChange]);
```

**CSS a modificar:**
```css
.price-inputs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.price-input-wrapper {
  position: relative;
  flex: 1;
}

.price-input-wrapper::before {
  content: 'R$';
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #666;
  font-size: 0.875rem;
  pointer-events: none;
  z-index: 1;
}

.price-inputs input {
  padding-left: 2.5rem;
}

.price-inputs input:invalid,
.price-inputs input.error {
  border-color: #ef4444;
  background-color: #fef2f2;
}
```

---

## 📝 FASE 3: Melhorias Avançadas

### **Etapa 3.1: Adicionar Contadores de Produtos**
**Objetivo:** Mostrar quantos produtos existem para cada opção de filtro

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`
- `src/hooks/product/use-products-explore.ts` (se necessário)

**Passos:**
1. ✅ Criar hook customizado `useFilterCounts(filters)` para contar produtos
2. ✅ Usar `useMemo` para otimizar cálculos de contagem
3. ✅ Adicionar loading state para contadores
4. ✅ Adicionar contador ao lado de cada opção
5. ✅ Estilizar contadores (cor cinza, fonte menor)
6. ✅ Atualizar contadores quando filtros mudam (com debounce se necessário)
7. ✅ Tratar erros na busca de contadores

**Boas Práticas:**
- Hook customizado para lógica complexa
- `useMemo` para performance
- Loading states para UX
- Tratamento de erros
- Debounce se necessário para evitar muitas requisições

**Critérios de verificação:**
- [ ] Contadores aparecem ao lado das opções
- [ ] Contadores mostram números corretos
- [ ] Contadores são atualizados quando filtros mudam
- [ ] Estilo dos contadores está consistente

**Estrutura a adicionar:**
```tsx
// Exemplo: (12) ao lado de cada categoria
<span className="filter-count">(12)</span>
```

**CSS a adicionar:**
```css
.filter-count {
  color: #999;
  font-size: 0.75rem;
  margin-left: auto;
}
```

---

### **Etapa 3.2: Adicionar Chips de Filtros Ativos no Topo**
**Objetivo:** Mostrar filtros selecionados como chips removíveis

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Criar componente separado `FilterChips` (separação de responsabilidades)
2. ✅ Criar função helper `getFilterLabel(filterKey, filterValue)` para labels
3. ✅ Adicionar área de chips abaixo do header
4. ✅ Criar função `removeFilter(filterKey, filterValue)` com `useCallback`
5. ✅ Estilizar chips (background, border, botão X)
6. ✅ Adicionar animação ao adicionar/remover chips (CSS transitions)
7. ✅ Adicionar `aria-label` nos botões de remover
8. ✅ Usar `useMemo` para calcular chips ativos

**Boas Práticas:**
- Componente separado para reutilização
- Funções helper para lógica de negócio
- `useCallback` para handlers
- `useMemo` para cálculos
- Acessibilidade completa
- Animações performáticas com CSS

**Critérios de verificação:**
- [ ] Chips aparecem quando há filtros ativos
- [ ] Cada chip mostra o nome do filtro
- [ ] Botão X remove o filtro específico
- [ ] Chips têm estilo consistente
- [ ] Animações são suaves

**CSS a adicionar:**
```css
.active-filters-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e5e5e5;
  background: #fafafa;
}

.filter-chip {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.75rem;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 20px;
  font-size: 0.875rem;
}

.filter-chip-remove {
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  color: #999;
}
```

---

### **Etapa 3.3: Agrupamento Alfabético (Opcional)**
**Objetivo:** Agrupar marcas/categorias por letra inicial

**Arquivos a modificar:**
- `src/components/product/ProductFilters.tsx`
- `src/components/product/ProductFilters.css`

**Passos:**
1. ✅ Criar função para agrupar por letra inicial
2. ✅ Renderizar grupos com headers de letra
3. ✅ Estilizar headers de grupo
4. ✅ Adicionar scroll para letra (opcional)

**Critérios de verificação:**
- [ ] Itens estão agrupados por letra
- [ ] Headers de letra são visíveis
- [ ] Layout está organizado
- [ ] Funciona para marcas e categorias

---

## ✅ Checklist de Verificação Final

### **Visual e Design**
- [ ] Todos os ícones estão presentes e alinhados
- [ ] Header está melhorado com contador e botão destacado
- [ ] Scrollbar está customizada e discreta
- [ ] Estados hover/active/selected estão claros
- [ ] Espaçamentos estão consistentes
- [ ] Hierarquia visual está clara

### **Funcionalidades**
- [ ] Seções são colapsáveis individualmente
- [ ] Busca em marcas funciona corretamente
- [ ] Inputs de preço estão melhorados
- [ ] Contadores de produtos aparecem (se implementado)
- [ ] Chips de filtros ativos funcionam (se implementado)

### **Responsividade**
- [ ] Todas as melhorias funcionam no mobile
- [ ] Layout não quebra em telas pequenas
- [ ] Touch targets são adequados (44px mínimo)

### **Performance**
- [ ] Não há lag ao expandir/colapsar seções
- [ ] Busca é performática (debounce se necessário)
- [ ] Animações são suaves (60fps)

### **Acessibilidade**
- [ ] Ícones têm `aria-label` ou `aria-hidden="true"` quando decorativos
- [ ] Botões têm textos descritivos ou `aria-label`
- [ ] Seções colapsáveis têm `aria-expanded`
- [ ] Navegação por teclado funciona (Tab, Enter, Space, Esc)
- [ ] Contraste de cores está adequado (WCAG AA mínimo)
- [ ] Focus visible está claro (outline ou box-shadow)
- [ ] Screen readers conseguem navegar corretamente

---

## 📅 Ordem Recomendada de Implementação

### **Fase 0: Preparação (Fazer Primeiro)**
0. **Etapa 0.1** - Criar constantes e tipos ⚠️ **OBRIGATÓRIO**
0. **Etapa 0.2** - Criar hook useDebounce ⚠️ **OBRIGATÓRIO**

### **Fase 1: Melhorias Visuais**
1. **Etapa 1.1** - Ícones nas seções (rápido, impacto visual imediato)
2. **Etapa 1.2** - Melhorar header (rápido, melhora UX)
3. **Etapa 1.3** - Customizar scrollbar (rápido, polimento visual)
4. **Etapa 1.4** - Melhorar estados visuais (rápido, melhora feedback)
5. **Etapa 1.5** - Ajustar espaçamentos (rápido, organização)

### **Fase 2: Funcionalidades**
6. **Etapa 2.1** - Seções colapsáveis (médio, grande impacto UX)
7. **Etapa 2.2** - Busca em marcas (médio, melhora usabilidade) - **Requer Etapa 0.2**
8. **Etapa 2.3** - Melhorar inputs de preço (médio, melhora UX)

### **Fase 3: Avançado**
9. **Etapa 3.1** - Contadores (avançado, requer lógica adicional)
10. **Etapa 3.2** - Chips de filtros (avançado, melhora visualização)
11. **Etapa 3.3** - Agrupamento alfabético (opcional, nice-to-have)

**⚠️ IMPORTANTE:** 
- **Nunca pule a Fase 0** - Ela é fundamental para código limpo
- **Siga a ordem** - Etapas posteriores podem depender das anteriores
- **Teste cada etapa** antes de prosseguir

---

## 🎯 Critérios de Sucesso Geral

- ✅ Sidebar está visualmente mais moderna e profissional
- ✅ Usuários conseguem encontrar filtros mais facilmente
- ✅ Interações têm feedback visual claro
- ✅ Performance não foi comprometida
- ✅ Responsividade está mantida ou melhorada
- ✅ Código está limpo e bem organizado

---

## 📝 Notas de Implementação

### **Estrutura de Código Recomendada:**
```
src/components/product/
├── ProductFilters.tsx          # Componente principal
├── ProductFilters.css          # Estilos
├── ProductFilters.constants.ts # Constantes e mapeamentos
├── ProductFilters.types.ts     # Tipos TypeScript (se necessário)
├── FilterChips.tsx            # Componente de chips (Etapa 3.2)
└── hooks/
    └── useFilterCounts.ts     # Hook para contadores (Etapa 3.1)
```

### **Padrões de Código:**
- ✅ **Nomes descritivos**: `handleFilterChange` ao invés de `handleChange`
- ✅ **Funções pequenas**: Uma responsabilidade por função
- ✅ **Comentários quando necessário**: Explicar "por quê", não "o quê"
- ✅ **Early returns**: Reduzir nesting e melhorar legibilidade
- ✅ **Validação de dados**: Sempre validar antes de usar
- ✅ **Tratamento de erros**: Try/catch onde necessário, fallbacks

### **Performance:**
- ✅ Usar `useMemo` para cálculos pesados (filtros, transformações)
- ✅ Usar `useCallback` para funções passadas como props
- ✅ Debounce em inputs de busca (300ms recomendado)
- ✅ Lazy loading se necessário (componentes pesados)
- ✅ Evitar re-renders desnecessários (React.memo quando apropriado)
- ✅ Virtualização para listas muito grandes (se > 100 itens)
- ✅ Code splitting para componentes grandes

### **Otimizações Específicas:**

#### **useMemo - Quando Usar:**
```typescript
// ✅ BOM: Cálculo pesado que depende de props/state
const filteredBrands = useMemo(() => {
  return brands.filter(brand => 
    brand.brand_name.toLowerCase().includes(search.toLowerCase())
  );
}, [brands, search]);

// ❌ EVITAR: Cálculo simples que não precisa de memoização
const simpleValue = useMemo(() => value * 2, [value]); // Desnecessário
```

#### **useCallback - Quando Usar:**
```typescript
// ✅ BOM: Função passada como prop ou em dependências
const handleFilterChange = useCallback((key: string, value: any) => {
  // lógica
}, [dependencies]);

// ❌ EVITAR: Função simples que não é passada como prop
const simpleHandler = useCallback(() => {
  setValue(prev => !prev);
}, []); // Pode ser desnecessário se não for prop
```

#### **Debounce - Configuração:**
```typescript
// Busca: 300ms (balance entre responsividade e performance)
const debouncedSearch = useDebounce(search, 300);

// Inputs de preço: 500ms (usuário pode digitar vários números)
const debouncedPrice = useDebounce(price, 500);

// Validação: 1000ms (não precisa ser tão responsivo)
const debouncedValidation = useDebounce(value, 1000);
```

### **Acessibilidade:**
- ✅ `aria-label` em todos os botões sem texto
- ✅ `aria-expanded` em seções colapsáveis
- ✅ `aria-hidden="true"` em ícones decorativos
- ✅ Navegação por teclado funcional
- ✅ Contraste de cores adequado (WCAG AA mínimo)

### **Testes:**
- **Testar cada etapa individualmente** antes de prosseguir
- **Testar em diferentes navegadores** (Chrome, Firefox, Safari, Edge)
- **Testar em diferentes tamanhos de tela** (mobile, tablet, desktop)
- **Testar com diferentes dados** (listas vazias, listas grandes, dados inválidos)
- **Testar acessibilidade** (navegação por teclado, screen readers)

### **Versionamento:**
- **Fazer commits pequenos** por etapa para facilitar rollback
- **Mensagens de commit descritivas**: "feat: adiciona ícones nas seções de filtros"
- **Manter compatibilidade** com código existente
- **Documentar mudanças** importantes no código

### **Code Review Checklist:**
- [ ] Código segue padrões do projeto
- [ ] TypeScript sem erros
- [ ] Performance otimizada (useMemo, useCallback)
- [ ] Acessibilidade implementada
- [ ] Responsividade testada
- [ ] Tratamento de erros adequado
- [ ] Código limpo e legível

---

---

## 🔍 Validação e Testes por Etapa

### **Checklist de Validação (Aplicar em Cada Etapa):**

#### **Antes de Commitar:**
- [ ] Código compila sem erros TypeScript
- [ ] Não há warnings no console
- [ ] Linter passa sem erros
- [ ] Funcionalidade testada manualmente
- [ ] Responsividade testada (mobile, tablet, desktop)
- [ ] Acessibilidade básica verificada (navegação por teclado)

#### **Testes Manuais Essenciais:**
- [ ] Funcionalidade principal funciona
- [ ] Estados de loading/error tratados
- [ ] Validações funcionam corretamente
- [ ] Animações são suaves
- [ ] Performance está adequada (sem lag)
- [ ] Não quebra funcionalidades existentes

#### **Testes de Regressão:**
- [ ] Filtros ainda funcionam corretamente
- [ ] Produtos são filtrados corretamente
- [ ] URL é atualizada quando necessário
- [ ] Estado persiste quando esperado

---

## ⚠️ Tratamento de Erros e Edge Cases

### **Casos a Considerar em Cada Etapa:**

#### **Etapa 1.1 (Ícones):**
- [ ] Tratar caso de ícone não encontrado (fallback)
- [ ] Validar se seção existe antes de renderizar ícone

#### **Etapa 1.2 (Header):**
- [ ] Validar se `hasActiveFilters` calcula corretamente
- [ ] Tratar caso de contador = 0 (não mostrar ou mostrar "0")
- [ ] Validar se `clearFilters` limpa todos os filtros

#### **Etapa 2.1 (Seções Colapsáveis):**
- [ ] Tratar erro ao salvar no localStorage (quota exceeded)
- [ ] Validar dados ao carregar do localStorage
- [ ] Fallback se localStorage não disponível
- [ ] Tratar seção key inválida

#### **Etapa 2.2 (Busca):**
- [ ] Tratar lista vazia de marcas
- [ ] Tratar busca com caracteres especiais
- [ ] Validar se `brand.brand_name` existe antes de filtrar
- [ ] Limpar busca quando filtros mudam (opcional)

#### **Etapa 2.3 (Inputs de Preço):**
- [ ] Validar valores negativos
- [ ] Validar min > max
- [ ] Tratar valores muito grandes (overflow)
- [ ] Validar formato de entrada
- [ ] Limpar inputs quando filtros são resetados

#### **Etapa 3.1 (Contadores):**
- [ ] Tratar erro na API de contagem
- [ ] Mostrar loading state durante busca
- [ ] Fallback se contagem falhar
- [ ] Validar se dados existem antes de contar

#### **Etapa 3.2 (Chips):**
- [ ] Tratar filtros com valores undefined/null
- [ ] Validar se filtro existe antes de criar chip
- [ ] Tratar remoção de filtro inexistente
- [ ] Validar se label existe antes de renderizar

### **Padrão de Tratamento de Erros:**
```typescript
// Sempre usar try/catch em operações que podem falhar
try {
  const data = await fetchData();
  // processar dados
} catch (error) {
  console.error('Erro ao buscar dados:', error);
  // Fallback ou estado de erro
  return defaultValue;
}

// Validar dados antes de usar
if (!data || !Array.isArray(data)) {
  return [];
}

// Usar optional chaining
const value = data?.property?.nested?.value ?? defaultValue;
```

---

## 📚 Recursos e Referências

### **Documentação Útil:**
- [React Hooks Best Practices](https://react.dev/reference/react)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [WCAG Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [CSS Animations Performance](https://web.dev/animations/)

### **Padrões do Projeto:**
- Seguir convenções de nomenclatura existentes
- Usar padrões de importação do projeto
- Seguir estrutura de pastas estabelecida
- Manter consistência com outros componentes

---

**Última atualização:** 2026-01-23
**Status:** Planejamento completo e otimizado - Pronto para implementação
**Versão:** 2.0 (Revisado com melhores práticas)
