import { supabase } from '../../lib/supabase';

/**
 * Verifica se o seller tem payment credentials válidas do Mercado Pago
 * @param userId - ID do usuário autenticado
 * @returns true se tem credentials válidas, false caso contrário
 */
export async function hasValidPaymentCredentials(userId: string): Promise<boolean> {
  try {
    // 1. Buscar seller_profile do usuário
    const { data: sellerProfile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (profileError || !sellerProfile) {
      console.log('⚠️ Seller profile não encontrado');
      return false;
    }

    // 2. Buscar payment credentials do seller
    const { data: credentials, error: credentialsError } = await supabase
      .from('seller_payment_credentials')
      .select('id, status, token_expires_at, mp_access_token, mp_refresh_token')
      .eq('seller_id', sellerProfile.id)
      .eq('status', 'active')
      .single();

    if (credentialsError || !credentials) {
      console.log('⚠️ Payment credentials não encontradas ou inativas');
      return false;
    }

    // 3. Verificar se tem tokens
    if (!credentials.mp_access_token || !credentials.mp_refresh_token) {
      console.log('⚠️ Payment credentials sem tokens');
      return false;
    }

    // 4. Verificar se token não expirou (se tiver data de expiração)
    if (credentials.token_expires_at) {
      const expiresAt = new Date(credentials.token_expires_at);
      const now = new Date();
      
      // Considerar expirado se faltar menos de 1 hora para expirar (margem de segurança)
      const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
      
      if (expiresAt < oneHourFromNow) {
        console.log('⚠️ Payment credentials expiradas ou próximas de expirar');
        return false;
      }
    }

    // 5. Tudo OK - credentials válidas
    console.log('✅ Payment credentials válidas encontradas');
    return true;

  } catch (error) {
    console.error('❌ Erro ao verificar payment credentials:', error);
    return false;
  }
}

