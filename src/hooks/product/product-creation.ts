// =====================================================
// HOOK: useProductCreation
// Criação de produtos com sistema de estoque
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';

interface ProductData {
  // Campos básicos
  name: string;
  description: string;
  price: number;
  categoryId: string;
  subcategoryId?: string;
  sellerId: string;
  images: string[];
  isActive: boolean;
  
  // Campos de gênero
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  
  // Campos de produto (apenas os que vendedor pode definir)
  cuidadosConservacao?: string;
  tags?: string[];
  
  // Campos de tamanhos
  selectedSizes?: string[];
  sizeTableId?: string;
  subcategorySizeTableId?: string;
  
  // Campos de cores
  selectedColors?: string[];
  customColors?: Array<{
    id: string;
    name: string;
    hex: string;
  }>;
  colorImages?: any[];
  colorVariants?: any[];
  
  // Campos de envio (considerar tabela separada product_shipping)
  weight?: number;                    // products.weight (gramas)
  packageLength?: number;            // products.package_length (cm)
  packageWidth?: number;             // products.package_width (cm)
  packageHeight?: number;            // products.package_height (cm)
  packageType?: string;             // products.package_type
  fragility?: string;                // products.fragility
  
  // Campos de exclusividade
  exclusivityType?: 'unique_piece' | 'on_demand' | 'upcycling';
  exclusivityData?: any;
  exclusivityMetadata?: any;
  exclusivityId?: string;
  
  // Campos de qualidade
  qualityLevel?: 'basico' | 'qualidade' | 'premium' | 'alta_qualidade' | 'luxo';
  fabricId?: string;
  finishingIds?: string[];
  performanceIds?: string[];
  constructionIds?: string[];
  grammage?: number;
  
  // Campos de configuração (apenas os que vendedor pode definir)
  status?: 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'DISCONTINUED' | 'ARCHIVED';
  publishDate?: Date;
  
  // REMOVIDOS: Campos controlados pelo sistema
  // sku - Gerado automaticamente pelo sistema
  // slug - Gerado automaticamente pelo sistema  
  // isFeatured - Lógica interna do sistema
  // trackInventory - Sempre true, não alterável pelo vendedor
  // salePrice - Sistema de promoções separado
  // tags - Tags são do vendedor, não do produto
}

interface InventoryItem {
  sizeId?: string;    // UUID de size_table (opcional - não usado no momento)
  sizeName?: string;  // Nome do tamanho como string (ex: "P", "M", "G")
  sizeTableId?: string; // UUID da tabela de tamanhos da categoria
  subcategorySizeTableId?: string; // UUID da tabela de tamanhos da subcategoria
  colorId?: string;   // UUID de standard_colors OU seller_custom_colors
  colorName?: string; // Nome da cor para display
  isCustomColor?: boolean; // Flag para diferenciar standard_color_id de seller_custom_color_id
  quantity: number;
  isActive: boolean;
}

interface ExclusivityData {
  exclusivityType: 'unique_piece' | 'on_demand' | 'upcycling';
  displayTag: string;
  isHighlighted: boolean;
  allowRestock: boolean;
  maxQuantity?: number;
  deliveryDays?: number;
}

interface CreateProductResult {
  success: boolean;
  productId?: string;
  error?: string;
}

interface UseProductCreationReturn {
  isCreating: boolean;
  error: string | null;
  
  // Criação de produto
  createProduct: (productData: ProductData) => Promise<CreateProductResult>;
  createProductWithInventory: (
    productData: ProductData, 
    inventoryItems: InventoryItem[],
    exclusivityData?: ExclusivityData
  ) => Promise<CreateProductResult>;
  
  // Atualização de produto
  updateProductWithInventory: (
    productId: string,
    productData: ProductData, 
    inventoryItems: InventoryItem[],
    exclusivityData?: ExclusivityData
  ) => Promise<CreateProductResult>;
  
  // Validações
  validateProductData: (productData: ProductData) => { isValid: boolean; errors: string[] };
  validateInventoryItems: (inventoryItems: InventoryItem[]) => { isValid: boolean; errors: string[] };
  validateExclusivityData: (exclusivityData: ExclusivityData) => { isValid: boolean; errors: string[] };
}

export function useProductCreation(): UseProductCreationReturn {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Validar dados do produto
  const validateProductData = useCallback((productData: ProductData): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!productData.name || productData.name.trim().length < 3) {
      errors.push('Nome do produto deve ter pelo menos 3 caracteres');
    }

    if (!productData.description || productData.description.trim().length < 10) {
      errors.push('Descrição deve ter pelo menos 10 caracteres');
    }

    if (!productData.price || productData.price <= 0) {
      errors.push('Preço deve ser maior que 0');
    }

    if (!productData.categoryId) {
      errors.push('Categoria é obrigatória');
    }

    if (!productData.sellerId) {
      errors.push('Vendedor é obrigatório');
    }

    // ✅ TAREFA 2.2: Validar sizeTableId obrigatório (se houver tamanhos selecionados)
    if (productData.selectedSizes && productData.selectedSizes.length > 0) {
      if (!productData.sizeTableId && !productData.subcategorySizeTableId) {
        errors.push('Tabela de tamanhos (sizeTableId ou subcategorySizeTableId) é obrigatória quando há tamanhos selecionados');
      }
    }

    // Não validar images aqui - imagens serão validadas no PreviewStep antes do upload
    // images não são mais salvas em products, mas em product_images separadamente
    // A validação de imagens deve ser feita no frontend antes de chamar createProductWithInventory

    return {
      isValid: errors.length === 0,
      errors
    };
  }, []);

  // Validar itens de estoque
  const validateInventoryItems = useCallback((inventoryItems: InventoryItem[]): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!inventoryItems || inventoryItems.length === 0) {
      errors.push('Pelo menos um item de estoque é obrigatório');
      return { isValid: false, errors };
    }

    // ✅ TAREFA 1.1: Validar duplicatas (product_id + size_name + color_name)
    const seen = new Map<string, number>();
    
    inventoryItems.forEach((item, index) => {
      // Validações básicas
      if (item.quantity < 0) {
        errors.push(`Item ${index + 1}: Quantidade não pode ser negativa`);
      }

      if (item.quantity === 0 && item.isActive) {
        errors.push(`Item ${index + 1}: Quantidade não pode ser 0 se estiver ativo`);
      }

      // ✅ Validar campos obrigatórios
      if (!item.sizeName || item.sizeName.trim() === '') {
        errors.push(`Item ${index + 1}: sizeName é obrigatório`);
      }

      if (!item.colorName || item.colorName.trim() === '') {
        errors.push(`Item ${index + 1}: colorName é obrigatório`);
      }

      if (!item.colorId || item.colorId.trim() === '') {
        errors.push(`Item ${index + 1}: colorId é obrigatório`);
      }

      // ✅ TAREFA 2.1: Validar formato de UUID para Foreign Keys
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      
      if (item.colorId && !uuidRegex.test(item.colorId)) {
        errors.push(`Item ${index + 1}: colorId deve ser um UUID válido`);
      }

      if (item.sizeTableId && !uuidRegex.test(item.sizeTableId)) {
        errors.push(`Item ${index + 1}: sizeTableId deve ser um UUID válido`);
      }

      if (item.subcategorySizeTableId && !uuidRegex.test(item.subcategorySizeTableId)) {
        errors.push(`Item ${index + 1}: subcategorySizeTableId deve ser um UUID válido`);
      }

      // ✅ Validar duplicatas (size_name + color_name)
      const key = `${item.sizeName?.trim().toLowerCase()}|${item.colorName?.trim().toLowerCase()}`;
      if (seen.has(key)) {
        const firstIndex = seen.get(key)!;
        errors.push(
          `Item ${index + 1}: Duplicata detectada - combinação de tamanho "${item.sizeName}" e cor "${item.colorName}" já existe no item ${firstIndex + 1}`
        );
      } else {
        seen.set(key, index);
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }, []);

  // Validar dados de exclusividade
  const validateExclusivityData = useCallback((exclusivityData: ExclusivityData): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!exclusivityData.exclusivityType) {
      errors.push('Tipo de exclusividade é obrigatório');
    }

    if (!exclusivityData.displayTag || exclusivityData.displayTag.trim().length < 2) {
      errors.push('Tag de exibição deve ter pelo menos 2 caracteres');
    }

    if (exclusivityData.maxQuantity && exclusivityData.maxQuantity <= 0) {
      errors.push('Quantidade máxima deve ser maior que 0');
    }

    if (exclusivityData.deliveryDays && exclusivityData.deliveryDays <= 0) {
      errors.push('Dias de entrega devem ser maiores que 0');
    }

    // Validações específicas por tipo
    switch (exclusivityData.exclusivityType) {
      case 'unique_piece':
        if (exclusivityData.maxQuantity && exclusivityData.maxQuantity !== 1) {
          errors.push('Peça única: quantidade máxima deve ser 1');
        }
        if (exclusivityData.allowRestock) {
          errors.push('Peça única: não pode permitir re-estoque');
        }
        break;
      
      case 'on_demand':
        if (exclusivityData.maxQuantity) {
          errors.push('Sob demanda: não deve ter quantidade máxima');
        }
        if (!exclusivityData.deliveryDays || exclusivityData.deliveryDays < 7) {
          errors.push('Sob demanda: dias de entrega devem ser pelo menos 7');
        }
        break;
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }, []);

  // Criar produto básico
  const createProduct = useCallback(async (productData: ProductData): Promise<CreateProductResult> => {
    setIsCreating(true);
    setError(null);

    try {
      // Validar dados
      const validation = validateProductData(productData);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.errors.join(', ')
        };
      }

      // Criar produto
      const { data, error: createError } = await supabase
        .from('products')
        .insert({
          // Campos básicos
          name: productData.name,
          description: productData.description,
          price: productData.price,
          category_id: productData.categoryId,
          subcategory_id: productData.subcategoryId,
          seller_id: productData.sellerId,
          // images removido - será salvo em product_images após criar produto
          // is_active removido - não existe no banco, usar apenas status
          status: productData.status || (productData.isActive ? 'ACTIVE' : 'DRAFT'),
          total_stock: 0,
          is_in_stock: false,
          
          // Campos de gênero
          gender: productData.gender,
          
          // Campos de produto (apenas os que vendedor pode definir)
          cuidados_conservacao: productData.cuidadosConservacao,
          
          // Campos de tamanhos
          size_data: productData.selectedSizes,
          size_chart_id: productData.sizeTableId,
          subcategory_size_chart_id: productData.subcategorySizeTableId,
          
          // Campos de cores
          color_data: productData.selectedColors,
          color_images: productData.colorImages,
          color_variants: productData.colorVariants,
          
          // Campos de envio
          weight: productData.weight,
          package_length: productData.packageLength,
          package_width: productData.packageWidth,
          package_height: productData.packageHeight,
          
          // Campos de exclusividade (null se não houver exclusividade)
          exclusivity_type: productData.exclusivityType || null,
          exclusivity_data: productData.exclusivityData || null,
          exclusivity_metadata: productData.exclusivityMetadata || null,
          exclusivity_id: productData.exclusivityId || null,
          
          // Campos de qualidade - REMOVIDO: serão salvos em product_quality separadamente
          // quality_level, fabric_id, finishing_ids, etc. não existem em products
          
          // Campos de configuração (apenas os que vendedor pode definir)
          published_at: productData.publishDate?.toISOString(),
          
          // Campos controlados pelo sistema (não inseridos)
          // sku - Gerado automaticamente pelo sistema
          // slug - Gerado automaticamente pelo sistema
          // is_featured - Lógica interna do sistema
          // track_inventory - Sempre true, padrão do banco
          // sale_price - Sistema de promoções separado
          // tags - Tags são do vendedor, não do produto
          
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (createError) throw createError;

      return {
        success: true,
        productId: data.id
      };

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao criar produto';
      setError(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsCreating(false);
    }
  }, [validateProductData]);

  // Criar produto com estoque
  const createProductWithInventory = useCallback(async (
    productData: ProductData,
    inventoryItems: InventoryItem[],
    exclusivityData?: ExclusivityData
  ): Promise<CreateProductResult> => {
    setIsCreating(true);
    setError(null);

    try {
      // Validar dados do produto
      const productValidation = validateProductData(productData);
      if (!productValidation.isValid) {
        return {
          success: false,
          error: productValidation.errors.join(', ')
        };
      }

      // Validar itens de estoque apenas se não for rascunho ou se houver itens
      // Para rascunhos (DRAFT), permitir salvar sem estoque
      const isDraft = productData.status === 'DRAFT' || (!productData.status && !productData.isActive);
      if (!isDraft || inventoryItems.length > 0) {
        const inventoryValidation = validateInventoryItems(inventoryItems);
        if (!inventoryValidation.isValid) {
          return {
            success: false,
            error: inventoryValidation.errors.join(', ')
          };
        }
      }

      // Validar exclusividade se fornecida
      if (exclusivityData) {
        const exclusivityValidation = validateExclusivityData(exclusivityData);
        if (!exclusivityValidation.isValid) {
          return {
            success: false,
            error: exclusivityValidation.errors.join(', ')
          };
        }
      }

      // Criar produto
      const { data: product, error: productError } = await supabase
        .from('products')
        .insert({
          // Campos básicos
          name: productData.name,
          description: productData.description,
          price: productData.price,
          category_id: productData.categoryId,
          subcategory_id: productData.subcategoryId,
          seller_id: productData.sellerId,
          // images removido - será salvo em product_images após criar produto
          // tags removido - não existe no banco (tags são do vendedor, não do produto)
          // is_active removido - não existe no banco, usar apenas status
          status: productData.status || (productData.isActive ? 'ACTIVE' : 'DRAFT'),
          total_stock: inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
          is_in_stock: inventoryItems.some(item => item.quantity > 0 && item.isActive),
          
          // Campos de gênero
          gender: productData.gender,
          
          // Campos de produto
          cuidados_conservacao: productData.cuidadosConservacao,
          
          // Campos de tamanhos
          size_data: productData.selectedSizes,
          size_chart_id: productData.sizeTableId,
          subcategory_size_chart_id: productData.subcategorySizeTableId,
          
          // Campos de cores
          color_data: productData.selectedColors,
          color_images: productData.colorImages,
          color_variants: productData.colorVariants,
          
          // Campos de envio
          weight: productData.weight,
          package_length: productData.packageLength,
          package_width: productData.packageWidth,
          package_height: productData.packageHeight,
          
          // Campos de exclusividade (null se não houver exclusividade)
          exclusivity_type: productData.exclusivityType || null,
          exclusivity_data: productData.exclusivityData || null,
          exclusivity_metadata: productData.exclusivityMetadata || null,
          exclusivity_id: productData.exclusivityId || null,
          
          // Campos de configuração
          published_at: productData.publishDate?.toISOString(),
          
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (productError) throw productError;

      // ✅ TAREFA 1.1: Filtrar duplicatas antes de inserir (segurança extra)
      // Criar chave única baseada em: size_table_id/subcategory_size_table_id + size_name + color_id
      const uniqueInventoryItems = inventoryItems.filter((item, index, self) => {
        const sizeKey = item.sizeTableId || item.subcategorySizeTableId || item.sizeName?.trim().toLowerCase() || '';
        const colorKey = item.colorId || item.colorName?.trim().toLowerCase() || '';
        const key = `${sizeKey}|${colorKey}`;
        return index === self.findIndex(i => {
          const iSizeKey = i.sizeTableId || i.subcategorySizeTableId || i.sizeName?.trim().toLowerCase() || '';
          const iColorKey = i.colorId || i.colorName?.trim().toLowerCase() || '';
          return `${iSizeKey}|${iColorKey}` === key;
        });
      });

      if (uniqueInventoryItems.length !== inventoryItems.length) {
        console.warn(
          `⚠️ Duplicatas removidas: ${inventoryItems.length - uniqueInventoryItems.length} itens duplicados foram filtrados automaticamente`
        );
      }

      // Criar itens de estoque
      // IMPORTANTE: 
      // - sizeName é STRING (ex: "P", "M", "G") → vai em size_name
      // - sizeId seria UUID de tabela → vai em size_table_id (por enquanto null)
      // - colorId é UUID → diferenciar se é standard_colors ou seller_custom_colors usando isCustomColor
      // - colorName é STRING → vai em color_name (para display)
      // - created_at e updated_at são gerenciados automaticamente pelo banco (triggers/defaults)
      
      // VALIDAÇÃO DE CORES: Verificar quais cores são padrão e quais são customizadas
      const colorIds = [...new Set(uniqueInventoryItems
        .map(item => item.colorId)
        .filter(id => id))];
      
      console.log('🎨 Validando cores:', colorIds);
      
      // Buscar cores padrão
      const { data: standardColors } = await supabase
        .from('standard_colors')
        .select('id')
        .in('id', colorIds);
      
      const standardColorIds = new Set(standardColors?.map(c => c.id) || []);
      console.log('✅ Cores padrão encontradas:', standardColorIds.size, Array.from(standardColorIds));
      
      // Buscar cores customizadas (somente do vendedor atual)
      const { data: customColors } = await supabase
        .from('seller_custom_colors')
        .select('id')
        .eq('seller_id', productData.sellerId)
        .in('id', colorIds);
      
      const customColorIds = new Set(customColors?.map(c => c.id) || []);
      console.log('✅ Cores customizadas encontradas:', customColorIds.size, Array.from(customColorIds));
      
      // Verificar se alguma cor não foi encontrada
      const notFoundColorIds = colorIds.filter(id => 
        !standardColorIds.has(id) && !customColorIds.has(id)
      );
      
      if (notFoundColorIds.length > 0) {
        console.error('❌ Cores não encontradas:', notFoundColorIds);
        throw new Error(
          `Erro: As seguintes cores não foram encontradas no sistema: ${notFoundColorIds.join(', ')}. ` +
          `Verifique se as cores foram criadas corretamente ou selecione cores válidas.`
        );
      }
      
      const inventoryData = uniqueInventoryItems.map(item => ({
        product_id: product.id,
        size_table_id: item.sizeTableId || null,
        subcategory_size_table_id: item.subcategorySizeTableId || null,
        size_name: item.sizeName || null,  // ✅ String do nome do tamanho
        // ✅ Diferenciar cores padrão de customizadas BASEADO NA VALIDAÇÃO
        standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
        seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
        color_name: item.colorName || null,  // ✅ Nome da cor para display
        quantity: item.quantity,
        reserved_quantity: 0,
        is_active: item.isActive
        // Removido created_at e updated_at - gerenciados automaticamente pelo banco
      }));
      
      console.log('📦 Inventory data preparado:', inventoryData);

      // ✅ Verificação final: garantir que não há duplicatas no array antes de inserir
      // Esta verificação é baseada na constraint única provável do banco:
      // product_id + (size_table_id OU subcategory_size_table_id) + size_name + (standard_color_id OU seller_custom_color_id)
      const finalInventoryData: typeof inventoryData = [];
      const seenKeys = new Set<string>();

      for (const item of inventoryData) {
        // Criar chave única baseada na constraint do banco
        const sizeTableKey = item.size_table_id || item.subcategory_size_table_id || item.size_name || '';
        const colorKey = item.standard_color_id || item.seller_custom_color_id || item.color_name || '';
        const uniqueKey = `${item.product_id}|${sizeTableKey}|${colorKey}`;

        if (!seenKeys.has(uniqueKey)) {
          seenKeys.add(uniqueKey);
          finalInventoryData.push(item);
        } else {
          console.warn(`⚠️ Item duplicado removido antes da inserção: ${uniqueKey}`);
        }
      }

      if (finalInventoryData.length !== inventoryData.length) {
        console.warn(
          `⚠️ ${inventoryData.length - finalInventoryData.length} itens duplicados removidos na verificação final`
        );
      }

      // Inserir apenas itens únicos (se houver itens)
      if (finalInventoryData.length > 0) {
        const { error: inventoryError } = await supabase
          .from('product_inventory')
          .insert(finalInventoryData);

        // ✅ TAREFA 1.4: Tratamento de erros específico para UNIQUE constraint
        if (inventoryError) {
        console.error('❌ Erro ao inserir estoque:', inventoryError);
        console.error('📦 Dados enviados:', JSON.stringify(finalInventoryData, null, 2));
        
        // Detectar erro de UNIQUE constraint (PostgreSQL code 23505)
        // Erro 409 (Conflict) também indica violação de constraint única
        const isConflictError = inventoryError.code === '23505' || 
            inventoryError.message?.includes('duplicate key') ||
            inventoryError.message?.includes('unique constraint') ||
            (inventoryError as any).status === 409 ||
            (inventoryError as any).statusCode === 409;
        
        if (isConflictError) {
          
          // Tentar identificar quais itens causaram o conflito
          const duplicateItems = finalInventoryData.filter((item, index) => {
            // Verificar se há duplicatas no próprio array
            return finalInventoryData.some((otherItem, otherIndex) => 
              otherIndex !== index &&
              otherItem.product_id === item.product_id &&
              (otherItem.size_table_id === item.size_table_id || 
               (otherItem.size_table_id === null && item.size_table_id === null)) &&
              (otherItem.subcategory_size_table_id === item.subcategory_size_table_id ||
               (otherItem.subcategory_size_table_id === null && item.subcategory_size_table_id === null)) &&
              otherItem.size_name === item.size_name &&
              ((otherItem.standard_color_id === item.standard_color_id && item.standard_color_id !== null) ||
               (otherItem.seller_custom_color_id === item.seller_custom_color_id && item.seller_custom_color_id !== null))
            );
          });

          if (duplicateItems.length > 0) {
            throw new Error(
              `Erro: Combinação duplicada de tamanho e cor detectada. ` +
              `Foram encontrados ${duplicateItems.length} itens duplicados. ` +
              `Verifique se não há entradas repetidas no estoque. ` +
              `Detalhes: ${inventoryError.message}`
            );
          }

          throw new Error(
            'Erro: Conflito ao inserir estoque. ' +
            'Pode haver uma combinação duplicada de produto, tamanho e cor que já existe no banco. ' +
            `Detalhes: ${inventoryError.message || inventoryError.hint || 'Erro desconhecido'}`
          );
        }
        
        // Detectar erro de Foreign Key (PostgreSQL code 23503)
        if (inventoryError.code === '23503' || inventoryError.message?.includes('foreign key')) {
          throw new Error(
            'Erro: Referência inválida detectada (cor ou tamanho não existe). ' +
            `Detalhes: ${inventoryError.message}`
          );
        }
        
        // Outros erros
        throw new Error(
          `Erro ao inserir estoque: ${inventoryError.message || inventoryError.hint || 'Erro desconhecido'}`
        );
        }
      }

      // Criar exclusividade se fornecida
      if (exclusivityData) {
        const { error: exclusivityError } = await supabase
          .from('product_exclusivity')
          .insert({
            product_id: product.id,
            exclusivity_type: exclusivityData.exclusivityType,
            display_tag: exclusivityData.displayTag,
            is_highlighted: exclusivityData.isHighlighted,
            allow_restock: exclusivityData.allowRestock,
            max_quantity: exclusivityData.maxQuantity || null,
            delivery_days: exclusivityData.deliveryDays || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        if (exclusivityError) throw exclusivityError;

        // Atualizar produto com exclusivity_id
        const { data: exclusivity, error: fetchExclusivityError } = await supabase
          .from('product_exclusivity')
          .select('id')
          .eq('product_id', product.id)
          .single();

        if (fetchExclusivityError) throw fetchExclusivityError;

        await supabase
          .from('products')
          .update({ exclusivity_id: exclusivity.id })
          .eq('id', product.id);
      }

      return {
        success: true,
        productId: product.id
      };

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao criar produto com estoque';
      setError(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsCreating(false);
    }
  }, [validateProductData, validateInventoryItems, validateExclusivityData]);

      // Atualizar produto com estoque
  const updateProductWithInventory = useCallback(async (
    productId: string,
    productData: ProductData,
    inventoryItems: InventoryItem[],
    exclusivityData?: ExclusivityData
  ): Promise<CreateProductResult> => {
    setIsCreating(true);
    setError(null);

    try {
      // Validar dados do produto
      const productValidation = validateProductData(productData);
      if (!productValidation.isValid) {
        return {
          success: false,
          error: productValidation.errors.join(', ')
        };
      }

      // Validar itens de estoque apenas se não for rascunho ou se houver itens
      // Para rascunhos (DRAFT), permitir salvar sem estoque
      const isDraft = productData.status === 'DRAFT' || (!productData.status && !productData.isActive);
      if (!isDraft || inventoryItems.length > 0) {
        const inventoryValidation = validateInventoryItems(inventoryItems);
        if (!inventoryValidation.isValid) {
          return {
            success: false,
            error: inventoryValidation.errors.join(', ')
          };
        }
      }

      // Validar exclusividade se fornecida
      if (exclusivityData) {
        const exclusivityValidation = validateExclusivityData(exclusivityData);
        if (!exclusivityValidation.isValid) {
          return {
            success: false,
            error: exclusivityValidation.errors.join(', ')
          };
        }
      }

      // Atualizar produto
      const { error: productError } = await supabase
        .from('products')
        .update({
          // Campos básicos
          name: productData.name,
          description: productData.description,
          price: productData.price,
          category_id: productData.categoryId,
          subcategory_id: productData.subcategoryId,
          status: productData.status || (productData.isActive ? 'ACTIVE' : 'DRAFT'),
          total_stock: inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
          is_in_stock: inventoryItems.some(item => item.quantity > 0 && item.isActive),
          
          // Campos de gênero
          gender: productData.gender,
          
          // Campos de produto
          cuidados_conservacao: productData.cuidadosConservacao,
          
          // Campos de tamanhos
          size_data: productData.selectedSizes,
          size_chart_id: productData.sizeTableId,
          subcategory_size_chart_id: productData.subcategorySizeTableId,
          
          // Campos de cores
          color_data: productData.selectedColors,
          color_images: productData.colorImages,
          color_variants: productData.colorVariants,
          
          // Campos de envio
          weight: productData.weight,
          package_length: productData.packageLength,
          package_width: productData.packageWidth,
          package_height: productData.packageHeight,
          
          // Campos de exclusividade (null se não houver exclusividade)
          exclusivity_type: productData.exclusivityType || null,
          exclusivity_data: productData.exclusivityData || null,
          exclusivity_metadata: productData.exclusivityMetadata || null,
          
          // Campos de configuração
          published_at: productData.publishDate?.toISOString(),
          
          updated_at: new Date().toISOString()
        })
        .eq('id', productId);

      if (productError) throw productError;

      // Filtrar duplicatas antes de atualizar
      const uniqueInventoryItems = inventoryItems.filter((item, index, self) => {
        const sizeKey = item.sizeTableId || item.subcategorySizeTableId || item.sizeName?.trim().toLowerCase() || '';
        const colorKey = item.colorId || item.colorName?.trim().toLowerCase() || '';
        const key = `${sizeKey}|${colorKey}`;
        return index === self.findIndex(i => {
          const iSizeKey = i.sizeTableId || i.subcategorySizeTableId || i.sizeName?.trim().toLowerCase() || '';
          const iColorKey = i.colorId || i.colorName?.trim().toLowerCase() || '';
          return `${iSizeKey}|${iColorKey}` === key;
        });
      });

      // Deletar estoque existente e inserir novo
      const { error: deleteInventoryError } = await supabase
        .from('product_inventory')
        .delete()
        .eq('product_id', productId);

      if (deleteInventoryError) throw deleteInventoryError;

      // Inserir novo estoque (se houver itens)
      if (uniqueInventoryItems.length > 0) {
        // VALIDAÇÃO DE CORES: Verificar quais cores são padrão e quais são customizadas
        const colorIds = [...new Set(uniqueInventoryItems
          .map(item => item.colorId)
          .filter(id => id))];
        
        console.log('🎨 [UPDATE] Validando cores:', colorIds);
        
        // Buscar cores padrão
        const { data: standardColors } = await supabase
          .from('standard_colors')
          .select('id')
          .in('id', colorIds);
        
        const standardColorIds = new Set(standardColors?.map(c => c.id) || []);
        console.log('✅ [UPDATE] Cores padrão encontradas:', standardColorIds.size);
        
        // Buscar cores customizadas (somente do vendedor atual)
        const { data: customColors } = await supabase
          .from('seller_custom_colors')
          .select('id')
          .eq('seller_id', productData.sellerId)
          .in('id', colorIds);
        
        const customColorIds = new Set(customColors?.map(c => c.id) || []);
        console.log('✅ [UPDATE] Cores customizadas encontradas:', customColorIds.size);
        
        // Verificar se alguma cor não foi encontrada
        const notFoundColorIds = colorIds.filter(id => 
          !standardColorIds.has(id) && !customColorIds.has(id)
        );
        
        if (notFoundColorIds.length > 0) {
          console.error('❌ [UPDATE] Cores não encontradas:', notFoundColorIds);
          throw new Error(
            `Erro: As seguintes cores não foram encontradas no sistema: ${notFoundColorIds.join(', ')}. ` +
            `Verifique se as cores foram criadas corretamente ou selecione cores válidas.`
          );
        }
        
        const inventoryData = uniqueInventoryItems.map(item => ({
          product_id: productId,
          size_table_id: item.sizeTableId || null,
          subcategory_size_table_id: item.subcategorySizeTableId || null,
          size_name: item.sizeName || null,
          // ✅ Diferenciar cores padrão de customizadas BASEADO NA VALIDAÇÃO
          standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
          seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
          color_name: item.colorName || null,
          quantity: item.quantity,
          reserved_quantity: 0,
          is_active: item.isActive
        }));
        
        console.log('📦 [UPDATE] Inventory data preparado:', inventoryData.length, 'itens');

        const { error: inventoryError } = await supabase
          .from('product_inventory')
          .insert(inventoryData);

        if (inventoryError) throw inventoryError;
      }

      // Atualizar exclusividade se fornecida
      if (exclusivityData) {
        // Verificar se já existe exclusividade
        const { data: existingExclusivity } = await supabase
          .from('product_exclusivity')
          .select('id')
          .eq('product_id', productId)
          .single();

        if (existingExclusivity) {
          // Atualizar existente
          const { error: exclusivityError } = await supabase
            .from('product_exclusivity')
            .update({
              exclusivity_type: exclusivityData.exclusivityType,
              display_tag: exclusivityData.displayTag,
              is_highlighted: exclusivityData.isHighlighted,
              allow_restock: exclusivityData.allowRestock,
              max_quantity: exclusivityData.maxQuantity || null,
              delivery_days: exclusivityData.deliveryDays || null,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingExclusivity.id);

          if (exclusivityError) throw exclusivityError;
        } else {
          // Criar nova
          const { data: newExclusivity, error: createExclusivityError } = await supabase
            .from('product_exclusivity')
            .insert({
              product_id: productId,
              exclusivity_type: exclusivityData.exclusivityType,
              display_tag: exclusivityData.displayTag,
              is_highlighted: exclusivityData.isHighlighted,
              allow_restock: exclusivityData.allowRestock,
              max_quantity: exclusivityData.maxQuantity || null,
              delivery_days: exclusivityData.deliveryDays || null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .select('id')
            .single();

          if (createExclusivityError) throw createExclusivityError;

          // Atualizar produto com exclusivity_id
          await supabase
            .from('products')
            .update({ exclusivity_id: newExclusivity.id })
            .eq('id', productId);
        }
      } else {
        // Se não há exclusividade, remover se existir
        const { error: deleteExclusivityError } = await supabase
          .from('product_exclusivity')
          .delete()
          .eq('product_id', productId);

        if (deleteExclusivityError) throw deleteExclusivityError;

        // Limpar exclusivity_id do produto
        await supabase
          .from('products')
          .update({ exclusivity_id: null })
          .eq('id', productId);
      }

      return {
        success: true,
        productId: productId
      };

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao atualizar produto com estoque';
      setError(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsCreating(false);
    }
  }, [validateProductData, validateInventoryItems, validateExclusivityData]);

  return {
    isCreating,
    error,
    createProduct,
    createProductWithInventory,
    updateProductWithInventory,
    validateProductData,
    validateInventoryItems,
    validateExclusivityData
  };
}
