// =====================================================
// HOOK: useProductCreation
// Apenas CRIAÇÃO de produto novo (com estoque).
// Edição fica em product-update.ts
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { ensureAutoSectionsFromProductCategories } from '@hooks/store/ensure-auto-sections';
import type { ProductData, InventoryItem, CreateProductResult } from './product-form-shared';
import { validateProductData, validateInventoryItems } from './product-form-shared';
import { useProductUpdate } from './product-update';

export type { ProductData, InventoryItem, CreateProductResult } from './product-form-shared';
export { validateProductData, validateInventoryItems } from './product-form-shared';

export interface UseProductCreationReturn {
  isCreating: boolean;
  error: string | null;
  createProduct: (productData: ProductData) => Promise<CreateProductResult>;
  createProductWithInventory: (productData: ProductData, inventoryItems: InventoryItem[]) => Promise<CreateProductResult>;
  updateProductWithInventory: (productId: string, productData: ProductData, inventoryItems: InventoryItem[]) => Promise<CreateProductResult>;
  validateProductData: (productData: ProductData) => { isValid: boolean; errors: string[] };
  validateInventoryItems: (inventoryItems: InventoryItem[]) => { isValid: boolean; errors: string[] };
}

export function useProductCreation(): UseProductCreationReturn {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { updateProductWithInventory, isUpdating, error: updateError } = useProductUpdate();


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

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const validSizeChartId = productData.sizeTableId && uuidRegex.test(productData.sizeTableId) ? productData.sizeTableId : null;
      const validSubcategorySizeChartId = productData.subcategorySizeTableId && uuidRegex.test(productData.subcategorySizeTableId) ? productData.subcategorySizeTableId : null;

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
          
          // Campos de tamanhos (apenas IDs válidos para evitar FK violation)
          size_data: productData.selectedSizes,
          size_chart_id: validSizeChartId,
          subcategory_size_chart_id: validSubcategorySizeChartId,
          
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
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch((err) => {
          console.error('[ensureAutoSections] Falha ao criar seções automáticas:', err);
        });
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

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const validSizeChartId = productData.sizeTableId && uuidRegex.test(productData.sizeTableId) ? productData.sizeTableId : null;
      const validSubcategorySizeChartId = productData.subcategorySizeTableId && uuidRegex.test(productData.subcategorySizeTableId) ? productData.subcategorySizeTableId : null;

      const buildProductInsert = (sizeChartId: string | null, subcategorySizeChartId: string | null) => ({
        name: productData.name,
        description: productData.description,
        price: productData.price,
        category_id: productData.categoryId,
        subcategory_id: productData.subcategoryId,
        seller_id: productData.sellerId,
        status: productData.status || (productData.isActive ? 'ACTIVE' : 'DRAFT'),
        total_stock: inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
        is_in_stock: inventoryItems.some(item => item.quantity > 0 && item.isActive),
        gender: productData.gender,
        cuidados_conservacao: productData.cuidadosConservacao,
        size_data: productData.selectedSizes,
        size_chart_id: sizeChartId,
        subcategory_size_chart_id: subcategorySizeChartId,
        color_data: productData.selectedColors,
        color_images: productData.colorImages,
        color_variants: productData.colorVariants,
        weight: productData.weight,
        package_length: productData.packageLength,
        package_width: productData.packageWidth,
        package_height: productData.packageHeight,
        published_at: productData.publishDate?.toISOString(),
        sale_price: null,
        discount_type: null,
        discount_value: null,
        discount_valid_until: null,
        discount_created_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      let product: { id: string } | null = null;
      let productError: { code?: string; message?: string } | null = null;
      ({ data: product, error: productError } = await supabase
        .from('products')
        .insert(buildProductInsert(validSizeChartId, validSubcategorySizeChartId))
        .select()
        .single());

      if (productError) {
        const isSizeChartFk = productError.code === '23503' && (
          productError.message?.includes('subcategory_size_chart_id_fkey') ||
          productError.message?.includes('size_chart_id')
        );
        if (isSizeChartFk) {
          const { data: retryProduct, error: retryError } = await supabase
            .from('products')
            .insert(buildProductInsert(null, null))
            .select()
            .single();
          if (retryError) throw retryError;
          if (!retryProduct) throw new Error('Erro ao criar produto após tentativa sem tabela de tamanhos.');
          product = retryProduct;
        } else {
          throw productError;
        }
      }
      if (!product) throw new Error('Erro ao criar produto: nenhum dado retornado.');

      // Garantir seções automáticas na loja a partir das categorias dos produtos
      if (productData.categoryId && productData.sellerId) {
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch((err) => {
          console.error('[ensureAutoSections] Falha ao criar seções automáticas:', err);
        });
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

  // Edição de produto está em product-update.ts (useProductUpdate)

  return {
    isCreating: isCreating || isUpdating,
    error: error ?? updateError,
    createProduct,
    createProductWithInventory,
    updateProductWithInventory,
    validateProductData,
    validateInventoryItems
  };
}
