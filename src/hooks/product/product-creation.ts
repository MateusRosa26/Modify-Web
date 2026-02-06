// =====================================================
// HOOK: useProductCreation
// Criação de produtos com sistema de estoque
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { ensureAutoSectionsFromProductCategories } from '@hooks/store/ensure-auto-sections';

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
    inventoryItems: InventoryItem[]
  ) => Promise<CreateProductResult>;
  
  // Atualização de produto
  updateProductWithInventory: (
    productId: string,
    productData: ProductData, 
    inventoryItems: InventoryItem[]
  ) => Promise<CreateProductResult>;
  
  // Validações
  validateProductData: (productData: ProductData) => { isValid: boolean; errors: string[] };
  validateInventoryItems: (inventoryItems: InventoryItem[]) => { isValid: boolean; errors: string[] };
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

      // Permitir quantidade 0 - o vendedor pode definir depois ou pode ter variantes sem estoque inicial
      // Removida validação que impedia quantidade 0 para permitir todas as combinações serem criadas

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
          
          // Campos de qualidade - REMOVIDO: serão salvos em product_quality separadamente
          // quality_level, fabric_id, finishing_ids, etc. não existem em products
          
          // Campos de configuração (apenas os que vendedor pode definir)
          published_at: productData.publishDate?.toISOString(),
          
          // Campos controlados pelo sistema (não inseridos)
          // sku - Gerado automaticamente pelo sistema
          // slug - Gerado automaticamente pelo sistema
          // is_featured - Lógica interna do sistema
          // track_inventory - Sempre true, padrão do banco
          // sale_price - Sistema de promoções separado (definir como null para novos produtos)
          sale_price: null,
          discount_type: null,
          discount_value: null,
          discount_valid_until: null,
          discount_created_at: null,
          // tags - Tags são do vendedor, não do produto
          
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (createError) throw createError;

      // Garantir seções automáticas na loja a partir das categorias dos produtos
      if (productData.categoryId && productData.sellerId) {
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch(() => {});
      }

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
    inventoryItems: InventoryItem[]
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
          
          // Campos de configuração
          published_at: productData.publishDate?.toISOString(),
          
          // Campos de desconto - definir como null para novos produtos
          sale_price: null,
          discount_type: null,
          discount_value: null,
          discount_valid_until: null,
          discount_created_at: null,
          
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (productError) throw productError;

      // Garantir seções automáticas na loja a partir das categorias dos produtos
      if (productData.categoryId && productData.sellerId) {
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch(() => {});
      }

      console.log('🔍 product-creation - Recebidos inventoryItems:', {
        count: inventoryItems.length,
        items: inventoryItems.map(i => `${i.sizeName}/${i.colorName} (qty: ${i.quantity})`)
      });
      
      // ✅ TAREFA 1.1: Filtrar duplicatas antes de inserir (segurança extra)
      // IMPORTANTE: A constraint única do banco é: UNIQUE (product_id, size_name, color_name)
      // Portanto, devemos usar size_name e color_name para criar a chave única
      // NÃO usar size_table_id ou IDs de cor porque podem ser os mesmos para diferentes combinações
      const uniqueInventoryItems = inventoryItems.filter((item, index, self) => {
        const sizeName = item.sizeName?.trim().toLowerCase() || '';
        const colorName = item.colorName?.trim().toLowerCase() || '';
        const key = `${sizeName}|${colorName}`;
        return index === self.findIndex(i => {
          const iSizeName = i.sizeName?.trim().toLowerCase() || '';
          const iColorName = i.colorName?.trim().toLowerCase() || '';
          return `${iSizeName}|${iColorName}` === key;
        });
      });

      if (uniqueInventoryItems.length !== inventoryItems.length) {
        console.warn(
          `⚠️ Duplicatas removidas: ${inventoryItems.length - uniqueInventoryItems.length} itens duplicados foram filtrados automaticamente`
        );
      }
      
      console.log('🔍 product-creation - Itens únicos após filtro:', {
        count: uniqueInventoryItems.length,
        items: uniqueInventoryItems.map(i => `${i.sizeName}/${i.colorName} (qty: ${i.quantity})`)
      });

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
      // IMPORTANTE: A constraint única do banco parece ser baseada em:
      // UNIQUE (product_id, size_table_id, standard_color_id) ou similar
      // MAS precisamos incluir size_name na verificação porque múltiplos tamanhos (M, G, XG)
      // da mesma tabela e cor devem ser permitidos
      // Portanto, usamos: product_id + size_table_id/subcategory_size_table_id + standard_color_id/seller_custom_color_id + size_name
      const finalInventoryData: typeof inventoryData = [];
      const seenKeys = new Set<string>();

      for (const item of inventoryData) {
        // Criar chave única que inclui size_name para diferenciar tamanhos da mesma tabela e cor
        const sizeTableId = item.size_table_id || item.subcategory_size_table_id || 'null';
        const colorId = item.standard_color_id || item.seller_custom_color_id || 'null';
        const sizeName = item.size_name?.trim().toLowerCase() || '';
        // Incluir size_name na chave para permitir múltiplos tamanhos (M, G, XG) da mesma cor
        const uniqueKey = `${item.product_id}|${sizeTableId}|${colorId}|${sizeName}`;

        if (!seenKeys.has(uniqueKey)) {
          seenKeys.add(uniqueKey);
          finalInventoryData.push(item);
          console.log(`✅ Item adicionado: ${item.size_name}/${item.color_name} (key: ${uniqueKey})`);
        } else {
          console.warn(`⚠️ Item duplicado removido antes da inserção: ${item.size_name}/${item.color_name} (key: ${uniqueKey})`);
        }
      }

      if (finalInventoryData.length !== inventoryData.length) {
        console.warn(
          `⚠️ ${inventoryData.length - finalInventoryData.length} itens duplicados removidos na verificação final`
        );
      }

      // Inserir apenas itens únicos (se houver itens)
      // IMPORTANTE: A constraint única do banco pode não incluir size_name,
      // então inserimos item por item para tratar conflitos individualmente
      if (finalInventoryData.length > 0) {
        const insertErrors: Array<{ item: typeof finalInventoryData[0], error: any }> = [];
        
        // Inserir cada item individualmente para tratar conflitos
        for (const item of finalInventoryData) {
          const { error: itemError } = await supabase
            .from('product_inventory')
            .insert(item);
          
          if (itemError) {
            // Se for erro de constraint única, tentar fazer UPDATE ao invés de INSERT
            if (itemError.code === '23505' || 
                itemError.message?.includes('duplicate key') ||
                itemError.message?.includes('unique constraint')) {
              
              // Buscar o registro existente para fazer UPDATE
              const sizeTableId = item.size_table_id || item.subcategory_size_table_id;
              const colorId = item.standard_color_id || item.seller_custom_color_id;
              
              if (sizeTableId && colorId) {
                let query = supabase
                  .from('product_inventory')
                  .select('id')
                  .eq('product_id', item.product_id)
                  .eq('is_active', true);
                
                if (item.size_table_id) {
                  query = query.eq('size_table_id', item.size_table_id);
                } else if (item.subcategory_size_table_id) {
                  query = query.eq('subcategory_size_table_id', item.subcategory_size_table_id);
                }
                
                if (item.standard_color_id) {
                  query = query.eq('standard_color_id', item.standard_color_id);
                } else if (item.seller_custom_color_id) {
                  query = query.eq('seller_custom_color_id', item.seller_custom_color_id);
                }
                
                const { data: existing, error: findError } = await query.limit(1).single();
                
                if (!findError && existing) {
                  // Fazer UPDATE do registro existente
                  const { error: updateError } = await supabase
                    .from('product_inventory')
                    .update({
                      size_name: item.size_name,
                      quantity: item.quantity,
                      reserved_quantity: item.reserved_quantity || 0,
                      is_active: item.is_active
                    })
                    .eq('id', existing.id);
                  
                  if (updateError) {
                    insertErrors.push({ item, error: updateError });
                  } else {
                    console.log(`✅ Estoque atualizado para ${item.size_name}/${item.color_name}`);
                  }
                } else {
                  insertErrors.push({ item, error: itemError });
                }
              } else {
                insertErrors.push({ item, error: itemError });
              }
            } else {
              insertErrors.push({ item, error: itemError });
            }
          }
        }
        
        // Se houver erros que não foram tratados, lançar exceção
        if (insertErrors.length > 0) {
          const inventoryError = insertErrors[0].error;
          console.error('❌ Erro ao inserir estoque:', inventoryError);
          console.error('📦 Item que causou erro:', insertErrors[0].item);
          
          // Detectar erro de UNIQUE constraint (PostgreSQL code 23505)
          const isConflictError = inventoryError.code === '23505' || 
              inventoryError.message?.includes('duplicate key') ||
              inventoryError.message?.includes('unique constraint');
          
          if (isConflictError) {
            throw new Error(
              'Erro: Conflito ao inserir estoque. ' +
              'A constraint única do banco de dados não permite múltiplos tamanhos (M, G, XG) da mesma cor ' +
              'quando usam a mesma tabela de tamanhos. ' +
              'Isso indica que a constraint do banco precisa incluir size_name. ' +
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
  }, [validateProductData, validateInventoryItems]);

      // Atualizar produto com estoque
  const updateProductWithInventory = useCallback(async (
    productId: string,
    productData: ProductData,
    inventoryItems: InventoryItem[]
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

      // Atualizar produto: remover undefined do payload para não sobrescrever colunas com null.
      // Em edição, color_data e color_variants devem SEMPRE ser enviados (como arrays) para persistir remoção de cores.
      const colorData = Array.isArray(productData.selectedColors) ? productData.selectedColors : [];
      const colorVariants = Array.isArray(productData.colorVariants) ? productData.colorVariants : [];
      const rawUpdate: Record<string, unknown> = {
        name: productData.name,
        description: productData.description,
        price: productData.price,
        category_id: productData.categoryId,
        subcategory_id: productData.subcategoryId,
        status: productData.status || (productData.isActive ? 'ACTIVE' : 'DRAFT'),
        total_stock: inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
        is_in_stock: inventoryItems.some(item => item.quantity > 0 && item.isActive),
        gender: productData.gender,
        cuidados_conservacao: productData.cuidadosConservacao,
        size_data: productData.selectedSizes,
        size_chart_id: productData.sizeTableId,
        subcategory_size_chart_id: productData.subcategorySizeTableId,
        color_data: colorData,
        color_images: productData.colorImages,
        color_variants: colorVariants,
        weight: productData.weight,
        package_length: productData.packageLength,
        package_width: productData.packageWidth,
        package_height: productData.packageHeight,
        published_at: productData.publishDate?.toISOString(),
        updated_at: new Date().toISOString()
      };
      const updatePayload = Object.fromEntries(
        Object.entries(rawUpdate).filter(([, v]) => v !== undefined)
      ) as Record<string, unknown>;

      const { data: updatedRows, error: productError } = await supabase
        .from('products')
        .update(updatePayload)
        .eq('id', productId)
        .select('id');

      if (productError) throw productError;

      if (!updatedRows || updatedRows.length === 0) {
        throw new Error(
          'Não foi possível atualizar o produto. Verifique se você tem permissão ou se o produto ainda existe.'
        );
      }

      // Garantir seções automáticas na loja a partir das categorias dos produtos
      if (productData.categoryId && productData.sellerId) {
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch(() => {});
      }

      // Filtrar duplicatas antes de atualizar
      // IMPORTANTE: Incluir size_name na chave para diferenciar múltiplos tamanhos (P, M, G, XG) da mesma cor
      const uniqueInventoryItems = inventoryItems.filter((item, index, self) => {
        const sizeTableId = item.sizeTableId || item.subcategorySizeTableId || 'null';
        const colorId = item.colorId || 'null';
        const sizeName = item.sizeName?.trim().toLowerCase() || '';
        // Incluir size_name na chave para permitir múltiplos tamanhos da mesma tabela e cor
        const key = `${sizeTableId}|${colorId}|${sizeName}`;
        return index === self.findIndex(i => {
          const iSizeTableId = i.sizeTableId || i.subcategorySizeTableId || 'null';
          const iColorId = i.colorId || 'null';
          const iSizeName = i.sizeName?.trim().toLowerCase() || '';
          return `${iSizeTableId}|${iColorId}|${iSizeName}` === key;
        });
      });
      
      console.log('🔍 [UPDATE] Itens únicos após filtro:', uniqueInventoryItems.length, 'de', inventoryItems.length);
      console.log('🔍 [UPDATE] Tamanhos únicos:', uniqueInventoryItems.map(i => `${i.sizeName}/${i.colorName}`).join(', '));

      // Buscar estoque existente para atualizar em vez de deletar tudo
      // Isso evita erro 409 quando há referências em cart_items, order_items, etc.
      const { data: existingInventory, error: fetchInventoryError } = await supabase
        .from('product_inventory')
        .select('id, size_table_id, subcategory_size_table_id, size_name, standard_color_id, seller_custom_color_id, color_name, reserved_quantity')
        .eq('product_id', productId);

      if (fetchInventoryError) {
        console.error('❌ [UPDATE] Erro ao buscar estoque existente:', fetchInventoryError);
        throw fetchInventoryError;
      }

      console.log('📦 [UPDATE] Estoque existente encontrado:', existingInventory?.length || 0, 'itens');
      console.log('📦 [UPDATE] Detalhes do estoque existente:', existingInventory?.map((inv: any) => 
        `${inv.size_name || 'N/A'}/${inv.color_name || 'N/A'} (id: ${inv.id})`
      ).join(', '));

      // Criar um mapa dos itens existentes para facilitar a busca
      // IMPORTANTE: Incluir size_name na chave para diferenciar múltiplos tamanhos (M, G, XG) da mesma cor
      const existingInventoryMap = new Map<string, any>();
      if (existingInventory) {
        existingInventory.forEach((inv: any) => {
          const sizeTableId = inv.size_table_id || inv.subcategory_size_table_id || 'null';
          const colorId = inv.standard_color_id || inv.seller_custom_color_id || 'null';
          const sizeName = inv.size_name?.trim().toLowerCase() || '';
          // Incluir size_name na chave para permitir múltiplos tamanhos da mesma tabela e cor
          const key = `${inv.product_id}|${sizeTableId}|${colorId}|${sizeName}`;
          console.log(`📦 [UPDATE] Adicionando ao mapa existente: ${inv.size_name} -> key: ${key}`);
          existingInventoryMap.set(key, inv);
        });
      }
      
      console.log('📦 [UPDATE] Tamanho do mapa de itens existentes:', existingInventoryMap.size);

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
        
        // Separar itens para atualizar e criar
        const itemsToUpdate: any[] = [];
        const itemsToCreate: any[] = [];
        const existingIdsToKeep = new Set<string>();

        uniqueInventoryItems.forEach(item => {
          const sizeTableId = item.sizeTableId || item.subcategorySizeTableId || 'null';
          const colorId = item.colorId || 'null';
          const sizeName = item.sizeName?.trim().toLowerCase() || '';
          // Incluir size_name na chave para permitir múltiplos tamanhos da mesma tabela e cor
          const key = `${productId}|${sizeTableId}|${colorId}|${sizeName}`;
          
          console.log(`🔍 [UPDATE] Verificando item: ${item.sizeName}/${item.colorName}, key: ${key}`);
          
          const existingItem = existingInventoryMap.get(key);
          
          if (existingItem) {
            console.log(`✅ [UPDATE] Item existente encontrado no mapa: ${existingItem.size_name} (id: ${existingItem.id})`);
            // Item existe, vamos atualizar (preservando reserved_quantity)
            // Garantir que quantity seja um número válido
            const quantity = typeof item.quantity === 'number' ? item.quantity : (parseInt(String(item.quantity || 0)) || 0);
            
            console.log(`🔄 [UPDATE] Item existente encontrado: ${item.sizeName}/${item.colorName}, quantidade: ${quantity} (original: ${item.quantity})`);
            
            existingIdsToKeep.add(existingItem.id);
            itemsToUpdate.push({
              id: existingItem.id,
              size_table_id: item.sizeTableId || null,
              subcategory_size_table_id: item.subcategorySizeTableId || null,
              size_name: item.sizeName || null,
              standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
              seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
              color_name: item.colorName || null,
              quantity: quantity, // Garantir que seja número
              reserved_quantity: existingItem.reserved_quantity || 0, // Preservar reservas existentes
              is_active: item.isActive !== false
            });
          } else {
            // Item novo, vamos criar
            // Garantir que quantity seja um número válido
            const quantity = typeof item.quantity === 'number' ? item.quantity : (parseInt(String(item.quantity || 0)) || 0);
            
            console.log(`➕ [UPDATE] Novo item: ${item.sizeName}/${item.colorName}, quantidade: ${quantity} (original: ${item.quantity})`);
            
            itemsToCreate.push({
              product_id: productId,
              size_table_id: item.sizeTableId || null,
              subcategory_size_table_id: item.subcategorySizeTableId || null,
              size_name: item.sizeName || null,
              standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
              seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
              color_name: item.colorName || null,
              quantity: quantity, // Garantir que seja número
              reserved_quantity: 0,
              is_active: item.isActive !== false
            });
          }
        });

        console.log('📦 [UPDATE] Itens para atualizar:', itemsToUpdate.length);
        console.log('📦 [UPDATE] Itens para criar:', itemsToCreate.length);
        console.log('📦 [UPDATE] Detalhes dos itens para criar:', itemsToCreate.map(i => `${i.size_name}/${i.color_name} (qty: ${i.quantity})`).join(', '));
        console.log('📦 [UPDATE] Mapa de itens existentes:', Array.from(existingInventoryMap.keys()));

        // Atualizar itens existentes
        if (itemsToUpdate.length > 0) {
          console.log('🔄 [UPDATE] Atualizando', itemsToUpdate.length, 'itens existentes');
          for (const item of itemsToUpdate) {
            const { id, ...updateData } = item;
            console.log(`🔄 [UPDATE] Atualizando item ${id}:`, {
              ...updateData,
              quantity: updateData.quantity,
              quantityType: typeof updateData.quantity
            });
            
            // Garantir que quantity seja um número antes de atualizar
            const finalUpdateData = {
              ...updateData,
              quantity: typeof updateData.quantity === 'number' ? updateData.quantity : (parseInt(String(updateData.quantity || 0)) || 0)
            };
            
            const { error: updateError, data: updateResult } = await supabase
              .from('product_inventory')
              .update(finalUpdateData)
              .eq('id', id)
              .select();
            
            if (updateError) {
              console.error(`❌ [UPDATE] Erro ao atualizar item ${id}:`, updateError);
              throw new Error(`Erro ao atualizar item de estoque ${id}: ${updateError.message}`);
            }
            
            console.log(`✅ [UPDATE] Item ${id} atualizado com sucesso:`, updateResult);
          }
        }

        // Criar novos itens - inserir item por item para tratar conflitos
        if (itemsToCreate.length > 0) {
          console.log('➕ [UPDATE] Criando', itemsToCreate.length, 'novos itens');
          console.log('➕ [UPDATE] Detalhes completos dos itens para criar:', JSON.stringify(itemsToCreate, null, 2));
          const insertErrors: Array<{ item: typeof itemsToCreate[0], error: any }> = [];
          
          // Inserir cada item individualmente para tratar conflitos
          for (const item of itemsToCreate) {
            console.log(`➕ [UPDATE] Tentando inserir: ${item.size_name}/${item.color_name}, dados:`, {
              product_id: item.product_id,
              size_table_id: item.size_table_id,
              subcategory_size_table_id: item.subcategory_size_table_id,
              size_name: item.size_name,
              standard_color_id: item.standard_color_id,
              seller_custom_color_id: item.seller_custom_color_id,
              quantity: item.quantity
            });
            
            const { error: itemError } = await supabase
              .from('product_inventory')
              .insert(item);
            
            if (itemError) {
              // Se for erro de constraint única, tentar fazer UPDATE ao invés de INSERT
              if (itemError.code === '23505' || 
                  itemError.message?.includes('duplicate key') ||
                  itemError.message?.includes('unique constraint')) {
                
                console.log(`⚠️ [UPDATE] Conflito detectado ao inserir ${item.size_name}/${item.color_name}, tentando UPDATE...`);
                
                // Buscar o registro existente para fazer UPDATE
                const sizeTableId = item.size_table_id || item.subcategory_size_table_id;
                const colorId = item.standard_color_id || item.seller_custom_color_id;
                
                if (sizeTableId && colorId) {
                  // Buscar TODOS os registros que correspondem à combinação (sem size_name)
                  // porque a constraint não inclui size_name, então pode haver múltiplos registros
                  let query = supabase
                    .from('product_inventory')
                    .select('id, size_name, reserved_quantity, quantity')
                    .eq('product_id', item.product_id)
                    .eq('is_active', true);
                  
                  if (item.size_table_id) {
                    query = query.eq('size_table_id', item.size_table_id);
                  } else if (item.subcategory_size_table_id) {
                    query = query.eq('subcategory_size_table_id', item.subcategory_size_table_id);
                  }
                  
                  if (item.standard_color_id) {
                    query = query.eq('standard_color_id', item.standard_color_id);
                  } else if (item.seller_custom_color_id) {
                    query = query.eq('seller_custom_color_id', item.seller_custom_color_id);
                  }
                  
                  const { data: existingRecords, error: findError } = await query;
                  
                  if (!findError && existingRecords && existingRecords.length > 0) {
                    // Verificar se algum registro já tem o mesmo size_name
                    const sameSizeRecord = existingRecords.find(
                      (r: any) => r.size_name?.trim().toLowerCase() === item.size_name?.trim().toLowerCase()
                    );
                    
                    if (sameSizeRecord) {
                      // Já existe um registro com o mesmo size_name, fazer UPDATE
                      const { error: updateError } = await supabase
                        .from('product_inventory')
                        .update({
                          quantity: item.quantity,
                          reserved_quantity: sameSizeRecord.reserved_quantity || 0, // Preservar reservas
                          is_active: item.is_active
                        })
                        .eq('id', sameSizeRecord.id);
                      
                      if (updateError) {
                        console.error(`❌ [UPDATE] Erro ao atualizar item existente ${sameSizeRecord.id}:`, updateError);
                        insertErrors.push({ item, error: updateError });
                      } else {
                        console.log(`✅ [UPDATE] Item existente ${sameSizeRecord.id} atualizado: ${item.size_name}/${item.color_name} (qty: ${item.quantity})`);
                      }
                    } else {
                      // Não existe registro com o mesmo size_name, mas a constraint não permite criar novo
                      // Isso significa que a constraint do banco precisa incluir size_name
                      console.error(`❌ [UPDATE] Tentativa de adicionar novo tamanho ${item.size_name} mas constraint não permite múltiplos tamanhos da mesma cor`);
                      throw new Error(
                        `Erro: Não é possível adicionar o tamanho "${item.size_name}" para a cor "${item.color_name}". ` +
                        `A constraint única do banco de dados não permite múltiplos tamanhos (M, G, XG) da mesma cor ` +
                        `quando usam a mesma tabela de tamanhos. ` +
                        `A constraint do banco precisa ser alterada para incluir size_name. ` +
                        `Já existe um registro com tamanho diferente para esta combinação.`
                      );
                    }
                  } else {
                    // Não encontrou registro existente, mas deu erro de constraint - situação estranha
                    console.error(`❌ [UPDATE] Conflito de constraint mas não encontrou registro existente para ${item.size_name}/${item.color_name}`);
                    insertErrors.push({ item, error: itemError });
                  }
                } else {
                  insertErrors.push({ item, error: itemError });
                }
              } else {
                // Outro tipo de erro
                insertErrors.push({ item, error: itemError });
              }
            } else {
              console.log(`✅ [UPDATE] Novo item criado: ${item.size_name}/${item.color_name} (qty: ${item.quantity})`);
            }
          }
          
          // Se houver erros que não foram tratados, lançar exceção
          if (insertErrors.length > 0) {
            const inventoryError = insertErrors[0].error;
            console.error('❌ [UPDATE] Erro ao criar novos itens:', inventoryError);
            console.error('📦 Item que causou erro:', insertErrors[0].item);
            
            // Detectar erro de UNIQUE constraint (PostgreSQL code 23505)
            const isConflictError = inventoryError.code === '23505' || 
                inventoryError.message?.includes('duplicate key') ||
                inventoryError.message?.includes('unique constraint');
            
            if (isConflictError) {
              throw new Error(
                'Erro: Conflito ao inserir estoque. ' +
                'A constraint única do banco de dados não permite múltiplos tamanhos (M, G, XG) da mesma cor ' +
                'quando usam a mesma tabela de tamanhos. ' +
                'O sistema tentou atualizar o registro existente, mas ainda assim ocorreu um erro. ' +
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
              `Erro ao criar novos itens de estoque: ${inventoryError.message || inventoryError.hint || 'Erro desconhecido'}`
            );
          }
        }

        // Deletar apenas itens que não estão mais na lista E não têm reservas/pedidos
        // Verificar quais itens podem ser deletados com segurança
        if (existingInventory && existingInventory.length > 0) {
          const itemsToDelete = existingInventory.filter((inv: any) => {
            // Não deletar se está na lista de manter
            if (existingIdsToKeep.has(inv.id)) return false;
            
            // Não deletar se tem reservas (reserved_quantity > 0)
            if (inv.reserved_quantity > 0) {
              console.log(`⚠️ [UPDATE] Mantendo item ${inv.id} pois tem ${inv.reserved_quantity} reservas`);
              return false;
            }
            
            return true;
          });

          if (itemsToDelete.length > 0) {
            const idsToDelete = itemsToDelete.map((inv: any) => inv.id);
            console.log('🗑️ [UPDATE] Deletando itens obsoletos:', idsToDelete.length);
            
            // Tentar deletar, mas não falhar se houver constraint (pode ter referências em outras tabelas)
            const { error: deleteError } = await supabase
              .from('product_inventory')
              .delete()
              .in('id', idsToDelete);
            
            if (deleteError) {
              // Log do erro mas não falhar - pode haver referências em cart_items, order_items, etc.
              console.warn('⚠️ [UPDATE] Não foi possível deletar alguns itens (podem ter referências):', deleteError.message);
            }
          }
        }
      }

      return {
        success: true,
        productId: productId
      };

    } catch (err) {
      console.error('❌ [UPDATE] Erro completo ao atualizar produto:', err);
      const errorMessage = err instanceof Error ? err.message : 'Erro ao atualizar produto com estoque';
      setError(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsCreating(false);
    }
  }, [validateProductData, validateInventoryItems]);

  return {
    isCreating,
    error,
    createProduct,
    createProductWithInventory,
    updateProductWithInventory,
    validateProductData,
    validateInventoryItems
  };
}
