import { supabase } from '@lib/supabase';

/**
 * Cria seções do tipo AUTO a partir das categorias dos produtos ativos do vendedor.
 * Só insere se ainda não existir seção para o vendedor com aquele nome.
 * Usado quando a loja não tem nenhuma seção (criação automática a partir das categorias).
 *
 * @param sellerId - ID do vendedor (seller_profiles.id)
 * @param createdBy - Opcional: user_id do criador (para contexto autenticado)
 */
export async function ensureAutoSectionsFromProductCategories(
  sellerId: string,
  createdBy?: string | null
): Promise<void> {
  // 1) IDs de categorias que têm pelo menos um produto ativo deste vendedor
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('category_id')
    .eq('seller_id', sellerId)
    .eq('status', 'ACTIVE')
    .not('category_id', 'is', null);

  if (productsError || !products?.length) return;

  const categoryIds = [...new Set(products.map((p) => p.category_id).filter(Boolean) as string[])];
  if (categoryIds.length === 0) return;

  // 2) Nomes das categorias
  const { data: categories, error: catError } = await supabase
    .from('product_categories')
    .select('id, name')
    .in('id', categoryIds);

  if (catError || !categories?.length) return;

  // 3) Seções já existentes (evitar duplicar por nome ou por category_id em seções AUTO)
  const { data: existingSections } = await supabase
    .from('seller_store_sections')
    .select('name, category_id, section_type')
    .eq('seller_id', sellerId);
  const existingNames = new Set((existingSections || []).map((s) => s.name));
  const existingCategoryIds = new Set(
    (existingSections || [])
      .filter((s) => s.section_type === 'AUTO' && s.category_id)
      .map((s) => s.category_id as string)
  );

  const toInsert = categories
    .filter((c) => c.name && !existingNames.has(c.name) && !existingCategoryIds.has(c.id))
    .map((c, index) => {
      const name = c.name!;
      const slug = (name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')) || `categoria-${index}`;
      return {
        seller_id: sellerId,
        name,
        slug,
        section_type: 'AUTO' as const,
        category_id: c.id,
        is_active: true,
        sort_order: index,
        display_limit: null,
        filter_criteria: null,
        created_by: createdBy ?? null,
      };
    });

  if (toInsert.length === 0) return;

  await supabase.from('seller_store_sections').insert(toInsert);
}
