// =====================================================
// HOOK: useProductUpdate
// Apenas EDIÇÃO de produto existente (atualizar produto + estoque)
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { ensureAutoSectionsFromProductCategories } from '@hooks/store/ensure-auto-sections';
import type { ProductData, InventoryItem, CreateProductResult } from './product-form-shared';
import { validateProductData, validateInventoryItems } from './product-form-shared';

export function useProductUpdate() {
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateProductWithInventory = useCallback(async (
    productId: string,
    productData: ProductData,
    inventoryItems: InventoryItem[]
  ): Promise<CreateProductResult> => {
    setIsUpdating(true);
    setError(null);

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        setIsUpdating(false);
        return { success: false, error: 'Usuário não autenticado' };
      }
      const currentUserId = authData.user.id;

      const productValidation = validateProductData(productData);
      if (!productValidation.isValid) {
        return { success: false, error: productValidation.errors.join(', ') };
      }
      const isDraft = productData.status === 'DRAFT' || (!productData.status && !productData.isActive);
      if (!isDraft || inventoryItems.length > 0) {
        const inventoryValidation = validateInventoryItems(inventoryItems);
        if (!inventoryValidation.isValid) {
          return { success: false, error: inventoryValidation.errors.join(', ') };
        }
      }

      const colorData = Array.isArray(productData.selectedColors) ? productData.selectedColors : [];
      const colorVariants = Array.isArray(productData.colorVariants) ? productData.colorVariants : [];
      const colorImages = productData.colorImageOrder || productData.colorImages || [];
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const nowIso = new Date().toISOString();
      let validSizeChartId = productData.sizeTableId && uuidRegex.test(productData.sizeTableId) ? productData.sizeTableId : null;
      let validSubcategorySizeChartId = productData.subcategorySizeTableId && uuidRegex.test(productData.subcategorySizeTableId) ? productData.subcategorySizeTableId : null;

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
        size_chart_id: validSizeChartId,
        subcategory_size_chart_id: validSubcategorySizeChartId,
        color_data: colorData,
        color_images: colorImages,
        color_variants: colorVariants,
        weight: productData.weight,
        package_length: productData.packageLength,
        package_width: productData.packageWidth,
        package_height: productData.packageHeight,
        is_on_demand: productData.isOnDemand ?? false,
        production_days: productData.isOnDemand ? (productData.productionDays ?? 7) : null,
        published_at: productData.publishDate?.toISOString(),
        updated_at: nowIso,
        last_edited_by: currentUserId,
        last_edited_at: nowIso
      };
      const updatePayload = Object.fromEntries(
        Object.entries(rawUpdate).filter(([, v]) => v !== undefined)
      ) as Record<string, unknown>;

      let updatedRows: { id: string }[] | null = null;
      let productError: { code?: string; message?: string } | null = null;
      ({ data: updatedRows, error: productError } = await supabase
        .from('products')
        .update(updatePayload)
        .eq('id', productId)
        .select('id'));

      if (productError) {
        const isSubcategorySizeChartFk =
          productError.code === '23503' && productError.message?.includes('subcategory_size_chart_id_fkey');
        const isSizeChartFk =
          productError.code === '23503' && productError.message?.includes('size_chart_id');
        if (isSubcategorySizeChartFk || isSizeChartFk) {
          const retryPayload = {
            ...updatePayload,
            subcategory_size_chart_id: null,
            ...(isSizeChartFk ? { size_chart_id: null } : {})
          };
          const { data: retryRows, error: retryError } = await supabase
            .from('products')
            .update(retryPayload)
            .eq('id', productId)
            .select('id');
          if (retryError) throw retryError;
          if (!retryRows || retryRows.length === 0) {
            throw new Error('Não foi possível atualizar o produto. Verifique permissão ou se o produto ainda existe.');
          }
          if (isSubcategorySizeChartFk) validSubcategorySizeChartId = null;
          if (isSizeChartFk) validSizeChartId = null;
        } else {
          throw productError;
        }
      } else if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Não foi possível atualizar o produto. Verifique permissão ou se o produto ainda existe.');
      }

      if (productData.categoryId && productData.sellerId) {
        await ensureAutoSectionsFromProductCategories(productData.sellerId).catch((err) => {
          console.error('[ensureAutoSections] Falha ao criar seções automáticas:', err);
        });
      }

      const uniqueInventoryItems = inventoryItems.filter((item, index, self) => {
        const sizeTableId = item.sizeTableId || item.subcategorySizeTableId || 'null';
        const colorId = item.colorId || 'null';
        const sizeName = item.sizeName?.trim().toLowerCase() || '';
        const key = `${sizeTableId}|${colorId}|${sizeName}`;
        return index === self.findIndex(i => {
          const iSizeTableId = i.sizeTableId || i.subcategorySizeTableId || 'null';
          const iColorId = i.colorId || 'null';
          const iSizeName = i.sizeName?.trim().toLowerCase() || '';
          return `${iSizeTableId}|${iColorId}|${iSizeName}` === key;
        });
      });

      const { data: existingInventory, error: fetchInventoryError } = await supabase
        .from('product_inventory')
        .select('id, product_id, size_table_id, subcategory_size_table_id, size_name, standard_color_id, seller_custom_color_id, color_name, reserved_quantity')
        .eq('product_id', productId);

      if (fetchInventoryError) throw fetchInventoryError;

      const existingInventoryMap = new Map<string, any>();
      const existingBySizeColor = new Map<string, any>();
      if (existingInventory) {
        existingInventory.forEach((inv: any) => {
          const sizeTableId = inv.size_table_id || inv.subcategory_size_table_id || 'null';
          const colorId = inv.standard_color_id || inv.seller_custom_color_id || 'null';
          const sizeName = (inv.size_name ?? '').toString().trim().toLowerCase();
          existingInventoryMap.set(`${productId}|${sizeTableId}|${colorId}|${sizeName}`, inv);
          const shortKey = `${productId}|${colorId}|${sizeName}`;
          if (!existingBySizeColor.has(shortKey)) existingBySizeColor.set(shortKey, inv);
        });
      }

      if (uniqueInventoryItems.length > 0) {
        const colorIds = [...new Set(uniqueInventoryItems.map(item => item.colorId).filter(id => id))];
        const { data: standardColors } = await supabase.from('standard_colors').select('id').in('id', colorIds);
        const standardColorIds = new Set(standardColors?.map(c => c.id) || []);
        const { data: customColors } = await supabase
          .from('seller_custom_colors')
          .select('id')
          .eq('seller_id', productData.sellerId)
          .in('id', colorIds);
        const customColorIds = new Set(customColors?.map(c => c.id) || []);
        const notFoundColorIds = colorIds.filter(id => !standardColorIds.has(id) && !customColorIds.has(id));
        if (notFoundColorIds.length > 0) {
          throw new Error(`Cores não encontradas: ${notFoundColorIds.join(', ')}`);
        }

        const itemsToUpdate: any[] = [];
        const itemsToCreate: any[] = [];
        const existingIdsToKeep = new Set<string>();

        uniqueInventoryItems.forEach(item => {
          const sizeTableId = item.sizeTableId || item.subcategorySizeTableId || 'null';
          const colorId = item.colorId || 'null';
          const sizeName = (item.sizeName ?? '').toString().trim().toLowerCase() || '';
          const key = `${productId}|${sizeTableId}|${colorId}|${sizeName}`;
          const shortKey = `${productId}|${colorId}|${sizeName}`;
          const existingItem = existingInventoryMap.get(key) ?? existingBySizeColor.get(shortKey);
          const quantity = typeof item.quantity === 'number' ? item.quantity : (parseInt(String(item.quantity || 0)) || 0);

          if (existingItem) {
            existingIdsToKeep.add(existingItem.id);
            itemsToUpdate.push({
              id: existingItem.id,
              size_table_id: validSizeChartId,
              subcategory_size_table_id: validSubcategorySizeChartId,
              size_name: item.sizeName || null,
              standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
              seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
              color_name: item.colorName || null,
              quantity,
              reserved_quantity: existingItem.reserved_quantity || 0,
              is_active: item.isActive !== false
            });
          } else {
            itemsToCreate.push({
              product_id: productId,
              size_table_id: validSizeChartId,
              subcategory_size_table_id: validSubcategorySizeChartId,
              size_name: item.sizeName || null,
              standard_color_id: (item.colorId && standardColorIds.has(item.colorId)) ? item.colorId : null,
              seller_custom_color_id: (item.colorId && customColorIds.has(item.colorId)) ? item.colorId : null,
              color_name: item.colorName || null,
              quantity,
              reserved_quantity: 0,
              is_active: item.isActive !== false
            });
          }
        });

        for (const item of itemsToUpdate) {
          const { id, ...updateData } = item;
          const finalUpdateData = {
            ...updateData,
            quantity: typeof updateData.quantity === 'number' ? updateData.quantity : (parseInt(String(updateData.quantity || 0)) || 0)
          };
          const { error: updateError } = await supabase
            .from('product_inventory')
            .update(finalUpdateData)
            .eq('id', id)
            .select();
          if (updateError) throw new Error(`Erro ao atualizar item de estoque: ${updateError.message}`);
        }

        for (const item of itemsToCreate) {
          const { error: itemError } = await supabase.from('product_inventory').insert(item);
          if (itemError) {
            if (itemError.code === '23505' || itemError.message?.includes('duplicate key') || itemError.message?.includes('unique constraint')) {
              // Fallback: registro já existe (mapa não achou). Buscar e atualizar em vez de falhar.
              let q = supabase
                .from('product_inventory')
                .select('id, reserved_quantity')
                .eq('product_id', productId)
                .ilike('size_name', (item.size_name ?? '').toString().trim());
              if (item.standard_color_id) q = q.eq('standard_color_id', item.standard_color_id);
              else if (item.seller_custom_color_id) q = q.eq('seller_custom_color_id', item.seller_custom_color_id);
              const { data: found, error: findErr } = await q.limit(1).maybeSingle();
              if (!findErr && found) {
                const { error: updErr } = await supabase
                  .from('product_inventory')
                  .update({
                    quantity: typeof item.quantity === 'number' ? item.quantity : (parseInt(String(item.quantity || 0)) || 0),
                    reserved_quantity: found.reserved_quantity ?? 0,
                    is_active: item.is_active !== false,
                    color_name: item.color_name ?? null,
                    updated_at: new Date().toISOString()
                  })
                  .eq('id', found.id);
                if (updErr) throw new Error(`Erro ao atualizar "${item.size_name}/${item.color_name}": ${updErr.message}`);
                existingIdsToKeep.add(found.id);
                continue;
              }
              throw new Error(`Conflito ao criar "${item.size_name}/${item.color_name}". Recarregue a página de edição e salve novamente.`);
            }
            if (itemError.code === '23503' || itemError.message?.includes('foreign key')) {
              throw new Error(`Referência inválida (cor ou tamanho): ${itemError.message}`);
            }
            throw new Error(`Erro ao criar item de estoque: ${itemError.message || itemError.hint || 'Erro desconhecido'}`);
          }
        }

        if (existingInventory && existingInventory.length > 0) {
          const idsToDeactivate = existingInventory
            .filter((inv: any) => !existingIdsToKeep.has(inv.id))
            .map((inv: any) => inv.id);
          if (idsToDeactivate.length > 0) {
            const { error: deactivateError } = await supabase
              .from('product_inventory')
              .update({ is_active: false })
              .in('id', idsToDeactivate);
            if (deactivateError) throw new Error(`Erro ao remover cor do estoque: ${deactivateError.message}`);
          }
        }
      }

      // S5: notificar primeiro produto publicado (envio único; não bloqueia)
      const isActive = productData.status === 'ACTIVE' || productData.isActive === true;
      if (isActive && productData.sellerId) {
        supabase.functions.invoke('notify-first-product', { body: { seller_id: productData.sellerId } }).catch(() => {});
      }

      return { success: true, productId };
    } catch (err) {
      const errObj = err as { message?: string; code?: string; hint?: string };
      const errorMessage =
        err instanceof Error
          ? err.message
          : typeof errObj?.message === 'string'
            ? (errObj.code ? `[${errObj.code}] ` : '') + errObj.message + (errObj.hint ? ` (${errObj.hint})` : '')
            : 'Erro ao atualizar produto com estoque';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsUpdating(false);
    }
  }, []);

  return { updateProductWithInventory, isUpdating, error };
}
