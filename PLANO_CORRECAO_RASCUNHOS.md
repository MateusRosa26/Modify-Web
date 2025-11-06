# 🔧 PLANO DE CORREÇÃO: FUNCIONALIDADE DE RASCUNHOS

**Data:** 06/11/2025  
**Objetivo:** Implementar funcionalidade completa de edição e recuperação de rascunhos

---

## 📋 CHECKLIST DE IMPLEMENTAÇÃO

### Fase 1: Backend - Buscar Produto por ID
- [ ] Criar hook `useProductById.ts`
- [ ] Implementar query completa com relacionamentos
- [ ] Testar busca de produto com todos os dados
- [ ] Validar retorno de imagens, estoque, exclusividade e qualidade

### Fase 2: Mapeamento de Dados
- [ ] Criar função `mapProductToWizardData`
- [ ] Mapear campos básicos (nome, descrição, preço)
- [ ] Mapear categoria e subcategoria
- [ ] Mapear tamanhos selecionados
- [ ] Mapear cores selecionadas
- [ ] Mapear estoque (converter de product_inventory)
- [ ] Mapear exclusividade (converter de product_exclusivity)
- [ ] Mapear imagens (converter de product_images)
- [ ] Mapear qualidade (converter de product_quality)
- [ ] Mapear informações de envio

### Fase 3: Atualizar Wizard
- [ ] Modificar `useProductWizard` para aceitar productId
- [ ] Carregar dados existentes no estado inicial
- [ ] Distinguir modo criação vs edição
- [ ] Atualizar título do wizard (Criar vs Editar)
- [ ] Atualizar botão final (Criar vs Atualizar)

### Fase 4: Interface de Edição
- [ ] Adicionar handler `handleEditProduct` em MyProducts
- [ ] Passar prop `onEdit` para ProductCard
- [ ] Atualizar roteamento para aceitar productId
- [ ] Implementar navegação com parâmetro

### Fase 5: Atualização de Produto
- [ ] Criar função `updateProduct` no hook de criação
- [ ] Implementar lógica de UPDATE no banco
- [ ] Atualizar estoque (update ou insert)
- [ ] Atualizar exclusividade (update ou insert)
- [ ] Atualizar imagens (deletar antigas, inserir novas)
- [ ] Atualizar qualidade (update ou insert)

### Fase 6: Validações Flexíveis
- [ ] Separar validações obrigatórias por modo (draft vs publish)
- [ ] Permitir menos imagens em rascunho
- [ ] Permitir campos opcionais vazios em rascunho
- [ ] Manter validações completas ao publicar

### Fase 7: UX Melhorada
- [ ] Adicionar botão "Continuar Editando" em rascunhos
- [ ] Adicionar confirmação ao sair sem salvar
- [ ] Implementar auto-save (opcional)
- [ ] Adicionar indicador de progresso do rascunho

### Fase 8: Testes
- [ ] Testar criação de rascunho
- [ ] Testar edição de rascunho
- [ ] Testar publicação de rascunho
- [ ] Testar conversão de rascunho em produto ativo
- [ ] Testar validações por modo
- [ ] Testar navegação entre wizard e listagem

---

## 📝 IMPLEMENTAÇÕES DETALHADAS

### 1. Hook useProductById.ts

```typescript
// src/hooks/product/useProductById.ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export interface ProductComplete {
  id: string;
  name: string;
  description: string;
  price: number;
  category_id: string;
  subcategory_id: string | null;
  seller_id: string;
  status: string;
  gender: string | null;
  cuidados_conservacao: string | null;
  tipo_estampa: string | null;
  size_data: string[] | null;
  size_chart_id: string | null;
  subcategory_size_chart_id: string | null;
  color_data: string[] | null;
  weight: number | null;
  package_length: number | null;
  package_width: number | null;
  package_height: number | null;
  exclusivity_type: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  
  // Relacionamentos
  product_images: Array<{
    id: string;
    image: string;
    image_type: string;
    is_primary: boolean;
    order: number;
    alt_text: string | null;
  }>;
  
  product_inventory: Array<{
    id: string;
    size_name: string | null;
    standard_color_id: string | null;
    seller_custom_color_id: string | null;
    color_name: string | null;
    quantity: number;
    is_active: boolean;
  }>;
  
  product_exclusivity: {
    id: string;
    exclusivity_type: string;
    display_tag: string;
    is_highlighted: boolean;
    allow_restock: boolean;
    max_quantity: number | null;
    delivery_days: number | null;
  } | null;
  
  product_quality: {
    id: string;
    fabric_id: string;
    quality_level_id: string;
    finishing_points: number;
    performance_points: number;
    construction_points: number;
    grammage_points: number;
    total_points: number;
    product_quality_finishing: Array<{ finishing_id: string }>;
    product_quality_performance: Array<{ performance_id: string }>;
    product_quality_construction: Array<{ construction_id: string }>;
  } | null;
}

export function useProductById(productId: string | null) {
  return useQuery({
    queryKey: ['product', productId],
    queryFn: async (): Promise<ProductComplete | null> => {
      if (!productId) return null;
      
      const { data: product, error } = await supabase
        .from('products')
        .select(`
          *,
          product_images (
            id,
            image,
            image_type,
            is_primary,
            order,
            alt_text
          ),
          product_inventory (
            id,
            size_name,
            standard_color_id,
            seller_custom_color_id,
            color_name,
            quantity,
            is_active
          ),
          product_exclusivity (
            id,
            exclusivity_type,
            display_tag,
            is_highlighted,
            allow_restock,
            max_quantity,
            delivery_days
          ),
          product_quality (
            id,
            fabric_id,
            quality_level_id,
            finishing_points,
            performance_points,
            construction_points,
            grammage_points,
            total_points,
            product_quality_finishing (finishing_id),
            product_quality_performance (performance_id),
            product_quality_construction (construction_id)
          )
        `)
        .eq('id', productId)
        .single();
        
      if (error) throw error;
      return product as ProductComplete;
    },
    enabled: !!productId
  });
}
```

---

### 2. Função mapProductToWizardData

```typescript
// src/hooks/product-wizard/mapProductToWizardData.ts
import type { WizardData } from '../../types/wizard';
import type { ProductComplete } from '../product/useProductById';

export function mapProductToWizardData(product: ProductComplete): WizardData {
  // Mapear imagens
  const productImages = product.product_images
    ?.sort((a, b) => a.order - b.order)
    .map(img => ({
      id: img.id,
      file: null as any, // Não temos File object, precisará recarregar se modificar
      preview: img.image,
      isMain: img.is_primary,
      colorId: undefined, // Não temos essa info salva ainda
      colorName: undefined,
    })) || [];

  // Mapear estoque
  const stockEntries = product.product_inventory?.map(inv => ({
    sizeName: inv.size_name || '',
    colorId: inv.standard_color_id || inv.seller_custom_color_id || '',
    colorName: inv.color_name || '',
    colorHex: '#000000', // Precisará buscar da tabela de cores
    quantity: inv.quantity,
  })) || [];

  const totalStock = stockEntries.reduce((sum, entry) => sum + entry.quantity, 0);

  // Mapear exclusividade
  const exclusivity = product.product_exclusivity;

  // Mapear qualidade
  const quality = product.product_quality;
  const qualitySelection = quality ? {
    fabricId: quality.fabric_id,
    finishingIds: quality.product_quality_finishing?.map(f => f.finishing_id) || [],
    performanceIds: quality.product_quality_performance?.map(p => p.performance_id) || [],
    constructionIds: quality.product_quality_construction?.map(c => c.construction_id) || [],
    grammageWeight: undefined, // Não salvo no banco ainda
    finalQualityLevelName: undefined, // Precisará buscar da tabela quality_levels
  } : null;

  // Mapear informações de envio
  const shippingData = (product.weight || product.package_length) ? {
    weight: product.weight || 0,
    packageLength: product.package_length || 0,
    packageWidth: product.package_width || 0,
    packageHeight: product.package_height || 0,
  } : undefined;

  return {
    sellerId: product.seller_id,
    gender: (product.gender as any) || null,
    categoryId: product.category_id,
    categoryName: null, // Precisará buscar da tabela categories
    subcategoryId: product.subcategory_id,
    subcategoryName: null, // Precisará buscar da tabela subcategories
    
    // Passo 4: Informações Básicas
    name: product.name,
    description: product.description,
    price: product.price,
    cuidadosConservacao: product.cuidados_conservacao || undefined,
    tipoEstampa: product.tipo_estampa || undefined,
    
    // Passo 5: Tamanhos
    selectedSizeTable: product.size_chart_id || product.subcategory_size_chart_id || undefined,
    selectedSizeTableType: product.size_chart_id ? 'category' : 
                           product.subcategory_size_chart_id ? 'subcategory' : undefined,
    selectedSizes: product.size_data || [],
    
    // Passo 6: Cores
    selectedColors: product.color_data || [],
    colorMatrix: {}, // Precisará reconstruir da tabela de estoque
    
    // Passo 7: Exclusividade
    exclusivityType: exclusivity?.exclusivity_type as any,
    exclusivityDisplayTag: exclusivity?.display_tag,
    exclusivityDescription: undefined, // Não salvo no banco
    exclusivityIsHighlighted: exclusivity?.is_highlighted,
    exclusivityAllowRestock: exclusivity?.allow_restock,
    
    // Passo 8: Estoque
    stockEntries,
    totalStock,
    
    // Passo 9: Upload de Imagens
    productImages,
    
    // Passo 10: Sistema de Qualidade
    qualitySelection,
    
    // Passo 11: Informações de Envio
    shippingData,
    
    // Passo 12: Preview e Publicação
    publishAction: product.status === 'DRAFT' ? 'draft' : 'publish',
    isReadyToPublish: product.status === 'ACTIVE',
  };
}
```

---

### 3. Atualizar useProductWizard

```typescript
// src/hooks/product-wizard/useProductWizard.ts
import React, { useState, useCallback, useEffect } from 'react';
import { useAuthSupabase } from '../use-auth-supabase';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { WizardData, WizardState } from '../../types/wizard';
import { useProductById } from '../product/useProductById';
import { mapProductToWizardData } from './mapProductToWizardData';

const INITIAL_DATA: WizardData = {
  // ... dados iniciais ...
};

const TOTAL_STEPS = 12;

export function useProductWizard(productId?: string | null) {
  // Buscar produto existente se productId for fornecido
  const { data: existingProduct, isLoading: isLoadingProduct } = useProductById(productId || null);
  
  // Buscar seller profile ID
  const { user } = useAuthSupabase();
  const { data: sellerProfile } = useQuery({
    queryKey: ['seller-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id
  });

  // Determinar dados iniciais
  const initialData = existingProduct 
    ? mapProductToWizardData(existingProduct)
    : { ...INITIAL_DATA, sellerId: sellerProfile?.id || null };

  const [state, setState] = useState<WizardState>({
    currentStep: 1,
    totalSteps: TOTAL_STEPS,
    data: initialData,
    isValid: false,
    errors: {},
  });

  // Atualizar quando produto for carregado
  useEffect(() => {
    if (existingProduct && !isLoadingProduct) {
      const mappedData = mapProductToWizardData(existingProduct);
      setState(prev => ({
        ...prev,
        data: mappedData
      }));
    }
  }, [existingProduct, isLoadingProduct]);

  // Atualizar sellerId quando sellerProfile mudar
  useEffect(() => {
    if (sellerProfile?.id && !existingProduct) {
      setState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          sellerId: sellerProfile.id
        }
      }));
    }
  }, [sellerProfile?.id, existingProduct]);

  // ... resto das funções (updateData, nextStep, etc) ...
  
  return {
    state,
    updateData,
    nextStep,
    previousStep,
    resetWizard,
    validateStep,
    isStepValid,
    isEditMode: !!existingProduct,
    isLoadingProduct,
  };
}
```

---

### 4. Adicionar Edição em MyProducts

```typescript
// src/pages/MyProducts.tsx
import { useNavigate } from 'react-router-dom';

export const MyProducts: React.FC<MyProductsProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  
  // ... código existente ...
  
  const handleEditProduct = (productId: string) => {
    // Navegar para wizard com ID do produto
    navigate(`/product-wizard?productId=${productId}`);
  };

  return (
    <div className="my-products">
      {/* ... código existente ... */}
      
      <div className="products-grid">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            isSelected={selectedProducts.includes(product.id)}
            onSelect={() => handleSelectProduct(product.id)}
            onToggleStatus={() => handleToggleStatus(product.id, product.status)}
            onDelete={() => handleDeleteProduct(product.id)}
            onEdit={() => handleEditProduct(product.id)} {/* ✅ ADICIONAR AQUI */}
            onRemoveDiscount={() => handleRemoveDiscount([product.id])}
            isToggling={isToggling}
            isDeleting={isDeleting}
          />
        ))}
      </div>
    </div>
  );
};

// Atualizar interface ProductCardProps
interface ProductCardProps {
  product: any;
  isSelected: boolean;
  onSelect: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
  onEdit?: () => void; // ✅ ADICIONAR AQUI
  onRemoveDiscount: () => void;
  isToggling: boolean;
  isDeleting: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isSelected,
  onSelect,
  onToggleStatus,
  onDelete,
  onEdit, // ✅ ADICIONAR AQUI
  onRemoveDiscount,
  isToggling,
  isDeleting
}) => {
  return (
    <div className={`product-card ${isSelected ? 'selected' : ''}`}>
      {/* ... conteúdo existente ... */}
      
      <div className="product-actions">
        {/* ✅ ADICIONAR BOTÃO EDITAR */}
        {onEdit && (
          <button
            className="btn-sm btn-outline"
            onClick={onEdit}
          >
            ✏️ Editar
          </button>
        )}
        
        {/* ... botões existentes ... */}
      </div>
    </div>
  );
};
```

---

### 5. Atualizar ProductWizard para Modo Edição

```typescript
// src/pages/ProductWizard.tsx
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProductWizard } from '../hooks/product-wizard/useProductWizard';
// ... imports dos steps ...

const queryClient = new QueryClient();

export const ProductWizard: React.FC = () => {
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId');
  
  const {
    state,
    updateData,
    nextStep,
    previousStep,
    resetWizard,
    isStepValid,
    isEditMode,
    isLoadingProduct,
  } = useProductWizard(productId);

  const handleNext = () => {
    if (isStepValid(state.currentStep)) {
      nextStep();
    }
  };

  const handlePrevious = () => {
    previousStep();
  };

  const handleCancel = () => {
    const message = isEditMode 
      ? 'Tem certeza que deseja cancelar? As alterações não salvas serão perdidas.'
      : 'Tem certeza que deseja cancelar? Todos os dados serão perdidos.';
      
    if (confirm(message)) {
      resetWizard();
      window.history.back();
    }
  };

  if (isLoadingProduct) {
    return (
      <div className="product-wizard-loading">
        <div className="loading-spinner"></div>
        <h2>Carregando produto...</h2>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="product-wizard">
        {/* Header com progresso */}
        <div className="wizard-progress">
          <div className="progress-header">
            {/* ✅ TÍTULO DINÂMICO */}
            <h2>{isEditMode ? 'Editar Produto' : 'Cadastro de Produto'}</h2>
            <div className="progress-text">
              Passo {state.currentStep} de {state.totalSteps}
            </div>
          </div>
          
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${(state.currentStep / state.totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* ... resto do código ... */}
      </div>
    </QueryClientProvider>
  );
};
```

---

### 6. Validações Flexíveis para Rascunho

```typescript
// src/pages/ProductWizard/steps/PreviewStep.tsx
const handleSubmit = async () => {
  setIsSubmitting(true);
  setSubmitError(null);

  try {
    // ✅ VALIDAÇÕES CONDICIONAIS BASEADAS NO MODO
    if (publishAction !== 'draft') {
      // Validações rigorosas apenas para publicação
      if (!data.productImages || data.productImages.length < 3) {
        setSubmitError('É necessário pelo menos 3 imagens para publicar o produto.');
        setIsSubmitting(false);
        return;
      }
      
      // Validar estoque
      if (!data.totalStock || data.totalStock === 0) {
        setSubmitError('É necessário adicionar estoque para publicar o produto.');
        setIsSubmitting(false);
        return;
      }
    } else {
      // Validações mínimas para rascunho
      if (!data.name || !data.description || !data.price) {
        setSubmitError('Nome, descrição e preço são obrigatórios mesmo em rascunho.');
        setIsSubmitting(false);
        return;
      }
    }

    // Validar postagem agendada
    if (publishAction === 'schedule') {
      // ... validações de agendamento ...
    }

    // ... resto do código de salvamento ...
    
  } catch (error) {
    console.error('Erro ao salvar produto:', error);
    setSubmitError('Erro ao salvar o produto. Tente novamente.');
  } finally {
    setIsSubmitting(false);
  }
};
```

---

## 🎯 PRIORIZAÇÃO

### 🔴 CRÍTICO (Implementar Primeiro):
1. Hook `useProductById` - Sem isso não conseguimos buscar o produto
2. Função `mapProductToWizardData` - Sem isso não conseguimos carregar dados no wizard
3. Atualizar `useProductWizard` - Sem isso o wizard não funciona em modo edição
4. Handler de edição em MyProducts - Sem isso usuário não consegue iniciar edição

### 🟡 IMPORTANTE (Implementar em Seguida):
5. Validações flexíveis - Melhora UX mas não bloqueia funcionalidade
6. Título dinâmico do wizard - Melhora UX mas não bloqueia funcionalidade
7. Função de UPDATE - Tecnicamente pode usar INSERT por enquanto

### 🟢 DESEJÁVEL (Implementar Depois):
8. Botão "Continuar Editando" específico para rascunhos
9. Auto-save
10. Indicador de progresso

---

## 📈 ESTIMATIVA DE TEMPO

- **Fase 1-4** (Backend + Interface Básica): 4-6 horas
- **Fase 5** (Update de Produto): 2-3 horas
- **Fase 6** (Validações): 1-2 horas
- **Fase 7** (UX Melhorada): 2-3 horas
- **Fase 8** (Testes): 2-3 horas

**TOTAL ESTIMADO: 11-17 horas de desenvolvimento**

---

## 🐛 TESTES NECESSÁRIOS

### Cenários de Teste:
1. ✅ Criar rascunho com dados mínimos
2. ✅ Criar rascunho com dados completos
3. ✅ Editar rascunho adicionando imagens
4. ✅ Editar rascunho alterando estoque
5. ✅ Publicar rascunho existente
6. ✅ Converter rascunho em ativo
7. ✅ Validações corretas por modo (draft vs publish)
8. ✅ Navegação wizard ↔ listagem
9. ✅ Cancelar edição de rascunho
10. ✅ Deletar rascunho

---

**Documento criado em:** 06/11/2025  
**Última atualização:** 06/11/2025

