import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { ProductBase } from './base';

export function useProductDetails(idOrSlug: string) {
  return useQuery<ProductBase | null>({
    queryKey: ['product', idOrSlug],
    queryFn: async (): Promise<ProductBase | null> => {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
      const isShortId = /^[a-f0-9]{8}$/i.test(idOrSlug);
      
      const selectFields = `
        *,
        seller_id,
        categories:category_id(
          id,
          name,
          slug
        ),
        subcategories:product_subcategories!subcategory_id(
          id,
          name,
          slug
        ),
        seller:seller_id(
          id,
          slug,
          brand_name,
          is_verified,
          profile_image,
          average_rating,
          total_reviews
        ),
        images:product_images(
          id,
          image,
          alt_text,
          is_primary,
          order
        ),
        quality:product_quality(
          id,
          finishing_points,
          performance_points,
          construction_points,
          grammage_points,
          grammage_weight,
          grammage_unit,
          total_points,
          is_verified,
          quality_levels:quality_level_id(
            id,
            name,
            description,
            display_name
          ),
          fabric_matrix:fabric_id(
            id,
            name,
            description,
            fabric_type,
            display_name
          ),
          finishing:product_quality_finishing(
            id,
            params:finishing_id(
              id,
              name,
              display_name,
              description
            )
          ),
          performance:product_quality_performance(
            id,
            params:performance_id(
              id,
              name,
              display_name,
              description
            )
          ),
          construction:product_quality_construction(
            id,
            params:construction_id(
              id,
              name,
              display_name,
              description
            )
          )
        ),
        exclusivity:product_exclusivity!exclusivity_id(
          id,
          exclusivity_type,
          display_tag,
          is_highlighted,
          allow_restock,
          max_quantity,
          delivery_days
        ),
        inventory:product_inventory(
          id,
          size_name,
          color_name,
          standard_color_id,
          seller_custom_color_id,
          quantity,
          available_quantity,
          is_active,
          sku,
          standard_colors:standard_color_id(
            name,
            hex_code
          ),
          seller_custom_colors:seller_custom_color_id(
            name,
            hex_code
          )
        ),
        size_table:category_size_tables!size_chart_id(
          id,
          name,
          description,
          sizes
        )
      `;

      let query = supabase.from('products').select(selectFields);

      if (isUuid) {
        query = query.eq('id', idOrSlug);
      } else if (isShortId) {
        query = query.eq('short_id', idOrSlug);
      } else {
        query = query.eq('slug', idOrSlug);
      }

      const { data, error } = await query.single();

      if (error) {
        console.error('Error fetching product details:', error);
        return null;
      }

      // Só retornar inventory ativo (cores/estoque removidos ficam is_active: false)
      if (data && Array.isArray((data as any).inventory)) {
        (data as any).inventory = (data as any).inventory.filter((inv: any) => inv.is_active !== false);
      }

      // Debug: verificar se subcategoria está sendo retornada
      if (data) {
        const dataAny = data as any;
        if (dataAny.subcategories) {
          console.log('✅ Subcategoria encontrada:', dataAny.subcategories);
        } else if (dataAny.product_subcategories) {
          // Se retornou com nome diferente, ajustar
          dataAny.subcategories = dataAny.product_subcategories;
          console.log('✅ Subcategoria encontrada (product_subcategories):', dataAny.subcategories);
        } else if (dataAny.subcategory_id) {
          console.log('⚠️ subcategory_id existe mas subcategories não foi retornada:', dataAny.subcategory_id);
          console.log('📋 Dados retornados:', Object.keys(dataAny));
        }
      }

      // ✅ CORREÇÃO: Verificar se data é um objeto válido e ordenar imagens
      if (data && typeof data === 'object' && !('error' in data) && 'images' in data && Array.isArray((data as any).images)) {
        (data as any).images.sort((a: any, b: any) => {
          // Primeiro: is_primary (true vem antes de false)
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          // Segundo: order (menor vem antes)
          return (a.order || 0) - (b.order || 0);
        });
      }

      return data as unknown as ProductBase;
    },
    enabled: !!idOrSlug,
  });
}

