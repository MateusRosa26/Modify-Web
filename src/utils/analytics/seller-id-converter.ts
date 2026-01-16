import { supabase } from '../../lib/supabase';

// Cache simples para evitar queries repetidas
const conversionCache = new Map<string, string | null>();
const failedConversions = new Set<string>();

/**
 * Converte seller_profiles.id para users.id para uso em analytics
 * @param sellerProfileId - ID do seller_profiles
 * @returns Promise<string | null> - users.id correspondente ou null se não encontrado
 */
export async function convertSellerIdForAnalytics(sellerProfileId: string): Promise<string | null> {
  // Se já tentamos e falhou, não tentar novamente na mesma sessão
  if (failedConversions.has(sellerProfileId)) {
    return null;
  }

  // Se já temos no cache, retornar
  if (conversionCache.has(sellerProfileId)) {
    return conversionCache.get(sellerProfileId) || null;
  }

  try {
    // Buscar o user_id correspondente ao seller_profiles.id
    // Usa .maybeSingle() para não lançar erro quando não encontra (RLS ou não existe)
    const { data: sellerProfile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('user_id')
      .eq('id', sellerProfileId)
      .maybeSingle();
      
    if (profileError) {
      // Não logar erros comuns de RLS/permissão para evitar spam no console
      if (profileError.code !== 'PGRST116' && profileError.code !== '406') {
        console.warn(`⚠️ Erro ao buscar seller_profile para seller_id ${sellerProfileId}:`, profileError.message);
      }
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }
    
    if (!sellerProfile || !sellerProfile.user_id) {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    // Verificar se o user_id existe na tabela users e é um vendedor
    // Usa .maybeSingle() para não lançar erro quando não encontra (RLS ou não existe)
    const { data: sellerUser, error: userError } = await supabase
      .from('users')
      .select('id, user_type')
      .eq('id', sellerProfile.user_id)
      .maybeSingle();
      
    if (userError) {
      // Não logar erros comuns de RLS/permissão para evitar spam no console
      if (userError.code !== 'PGRST116' && userError.code !== '406') {
        console.warn(`⚠️ Erro ao buscar user para user_id ${sellerProfile.user_id}:`, userError.message);
      }
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }
    
    if (!sellerUser) {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    if (sellerUser.user_type !== 'SELLER') {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    // ✅ Retornar o user_id correto para analytics e cachear
    conversionCache.set(sellerProfileId, sellerProfile.user_id);
    return sellerProfile.user_id;
    
  } catch (error) {
    failedConversions.add(sellerProfileId);
    conversionCache.set(sellerProfileId, null);
    // Apenas logar erros inesperados
    if (error instanceof Error && !error.message.includes('PGRST116') && !error.message.includes('406')) {
      console.warn(`⚠️ Erro inesperado ao converter seller ID ${sellerProfileId}:`, error);
    }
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
