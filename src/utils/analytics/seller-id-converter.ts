import { supabase } from '../../lib/supabase';

/**
 * Converte seller_profiles.id para users.id para uso em analytics
 * @param sellerProfileId - ID do seller_profiles
 * @returns Promise<string | null> - users.id correspondente ou null se não encontrado
 */
export async function convertSellerIdForAnalytics(sellerProfileId: string): Promise<string | null> {
  try {
    // Buscar o user_id correspondente ao seller_profiles.id
    const { data: sellerProfile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('user_id')
      .eq('id', sellerProfileId)
      .single();
      
    if (profileError || !sellerProfile) {
      console.warn(`⚠️ Perfil do vendedor não encontrado para seller_id ${sellerProfileId}:`, profileError?.message);
      return null;
    }

    // Verificar se o user_id existe na tabela users e é um vendedor
    const { data: sellerUser, error: userError } = await supabase
      .from('users')
      .select('id, user_type')
      .eq('id', sellerProfile.user_id)
      .single();
      
    if (userError || !sellerUser) {
      console.warn(`⚠️ Usuário do vendedor não encontrado para user_id ${sellerProfile.user_id}:`, userError?.message);
      return null;
    }

    if (sellerUser.user_type !== 'SELLER') {
      console.warn(`⚠️ Usuário ${sellerProfile.user_id} não é um vendedor (tipo: ${sellerUser.user_type})`);
      return null;
    }

    // ✅ Retornar o user_id correto para analytics
    console.log(`✅ Seller ID convertido: ${sellerProfileId} (seller_profiles.id) → ${sellerProfile.user_id} (users.id)`);
    return sellerProfile.user_id;
    
  } catch (error) {
    console.warn(`⚠️ Erro inesperado ao converter seller ID ${sellerProfileId}:`, error);
    return null;
  }
}

/**
 * Converte seller_profiles.id para users.id com fallback
 * @param sellerProfileId - ID do seller_profiles
 * @param fallbackId - ID de fallback se a conversão falhar
 * @returns Promise<string> - users.id correspondente ou fallbackId
 */
export async function convertSellerIdWithFallback(sellerProfileId: string, fallbackId: string): Promise<string> {
  const convertedId = await convertSellerIdForAnalytics(sellerProfileId);
  return convertedId || fallbackId;
}
