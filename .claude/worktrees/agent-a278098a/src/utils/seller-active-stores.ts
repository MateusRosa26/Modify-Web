import { supabase } from '@lib/supabase';

/**
 * Retorna os IDs de seller_profiles que têm pelo menos um produto
 * ativo (status ACTIVE) e em estoque (is_in_stock).
 * Usado para listar apenas lojas que realmente têm produtos à venda.
 */
export async function getSellerIdsWithActiveProducts(): Promise<string[]> {
  const { data, error } = await supabase
    .from('products')
    .select('seller_id')
    .eq('status', 'ACTIVE')
    .eq('is_in_stock', true);

  if (error) {
    console.error('Erro ao buscar sellers com produto ativo:', error);
    return [];
  }

  const ids = [...new Set((data || []).map((r: { seller_id: string }) => r.seller_id).filter(Boolean))];
  return ids;
}
