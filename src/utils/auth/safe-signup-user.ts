/**
 * Criação segura de usuário COMPRADOR (CLIENT)
 * Fluxo atômico via Edge Function create-client-user: auth + public.users + addresses.
 * Rollback completo no servidor em caso de falha (email liberado para nova tentativa).
 */

import { supabase } from '@lib/supabase';

export interface UserSignupData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birthDate: string; // formato YYYY-MM-DD
  phone: string;
  cpf: string;
  gender?: string | null;
  instagram_handle?: string | null;
  // Endereço
  address: string;
  number: string;
  complement?: string | null;
  city: string;
  state: string;
  cep: string;
  isAffiliate?: boolean;
  referralCode?: string;
}

export interface SafeUserSignupResult {
  success: boolean;
  userId?: string;
  error?: string;
}

/**
 * Cria usuário COMPRADOR de forma atômica via Edge Function (rollback completo no servidor).
 */
export async function safeCreateUserClient(
  data: UserSignupData
): Promise<SafeUserSignupResult> {
  console.log('🔐 Iniciando criação de usuário COMPRADOR (Edge Function)...');

  try {
    const { data: fnData, error: fnError } = await supabase.functions.invoke(
      'create-client-user',
      {
        body: {
          email: data.email,
          password: data.password,
          firstName: data.firstName,
          lastName: data.lastName,
          birthDate: data.birthDate,
          phone: data.phone,
          cpf: data.cpf,
          gender: data.gender ?? null,
          instagram_handle: data.instagram_handle ?? null,
          address: data.address,
          number: data.number,
          complement: data.complement ?? null,
          city: data.city,
          state: data.state,
          cep: data.cep,
          appUrl: typeof window !== 'undefined' ? window.location.origin : (import.meta.env?.VITE_APP_URL || 'http://localhost:8000'),
          isAffiliate: data.isAffiliate || false,
          referralCode: data.referralCode || '',
        },
      }
    );

    if (fnError) {
      console.error('❌ Erro ao chamar create-client-user:', fnError);
      // supabase-js v2.x retorna FunctionsHttpError genérico para non-2xx;
      // a mensagem amigável vinda do Edge Function vive em fnError.context (Response).
      let errorMessage = fnError.message || 'Erro ao criar conta. Tente novamente.';
      try {
        const ctx = (fnError as { context?: Response }).context;
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.clone().json();
          if (body?.error) errorMessage = body.error;
        }
      } catch {
        // mantém o fallback genérico
      }
      return {
        success: false,
        error: errorMessage,
      };
    }

    const success = fnData?.success === true;
    const userId = fnData?.userId;
    const errorMsg = fnData?.error;

    if (!success) {
      return {
        success: false,
        error: errorMsg || 'Erro ao criar conta. Tente novamente.',
      };
    }

    if (!userId) {
      return {
        success: false,
        error: 'Usuário não foi criado. Tente novamente.',
      };
    }

    console.log('✅ Usuário criado no servidor:', userId);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (signInError) {
      console.warn('⚠️ Conta criada mas falha ao fazer login automático:', signInError);
      return {
        success: false,
        error: 'Conta criada, mas não foi possível entrar. Faça login manualmente.',
      };
    }

    // Email de verificação é enviado pela Edge Function create-client-user via Resend (send-email)
    console.log('🎉 Cadastro de usuário CLIENT concluído com sucesso');

    return {
      success: true,
      userId,
    };
  } catch (error) {
    console.error('❌ Erro inesperado no cadastro:', error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.',
    };
  }
}
