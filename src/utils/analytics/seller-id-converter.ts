import { supabase } from '../../lib/supabase';

// Cache simples para evitar queries repetidas
const conversionCache = new Map<string, string | null>();
const failedConversions = new Set<string>();

/**
 * Converte seller_profiles.id para users.id para uso em analytics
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
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }
    
    if (!sellerProfile || !sellerProfile.user_id) {
      failedConversions.add(sellerProfileId);
      conversionCache.set(sellerProfileId, null);
      return null;
    }

    // seller_profiles.user_id is the auth uid — no need to verify against
    // the users table (which anonymous visitors can't read due to RLS)
    conversionCache.set(sellerProfileId, sellerProfile.user_id);
    return sellerProfile.user_id;
    
  } catch {
    failedConversions.add(sellerProfileId);
    conversionCache.set(sellerProfileId, null);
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
