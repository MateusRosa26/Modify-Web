/**
 * Criação segura de vendedor V2 — via Edge Function create-seller-user.
 * Fluxo atômico server-side: auth + public.users + seller_profiles + seller_addresses.
 * Rollback completo no servidor em caso de falha.
 */

import { supabase } from '@lib/supabase';

export interface SellerSignupV2Data {
  email: string
  password: string
  fullName: string
  phone: string
  cpf: string
  birthDate: string // DD/MM/YYYY
  cnpj: string
  nomeFantasia: string
  inscricaoEstadual?: string | null
  instagram?: string | null
  endereco: string
  numero: string
  complemento?: string
  bairro: string
  cep: string
  cidade: string
  estado: string // UF 2 chars
}

export interface SafeSellerSignupV2Result {
  success: boolean
  userId?: string
  error?: string
}

/**
 * Cria vendedor de forma atômica via Edge Function (rollback completo no servidor).
 * Após criação, faz login automático com signInWithPassword.
 */
export async function safeCreateSellerV2(
  data: SellerSignupV2Data
): Promise<SafeSellerSignupV2Result> {
  try {
    const { data: fnData, error: fnError } = await supabase.functions.invoke(
      'create-seller-user',
      {
        body: {
          email: data.email,
          password: data.password,
          fullName: data.fullName,
          phone: data.phone,
          cpf: data.cpf,
          birthDate: data.birthDate,
          cnpj: data.cnpj,
          nomeFantasia: data.nomeFantasia,
          inscricaoEstadual: data.inscricaoEstadual ?? null,
          instagram: data.instagram ?? null,
          endereco: data.endereco,
          numero: data.numero,
          complemento: data.complemento ?? '',
          bairro: data.bairro,
          cep: data.cep,
          cidade: data.cidade,
          estado: data.estado,
          appUrl: typeof window !== 'undefined'
            ? window.location.origin
            : (import.meta.env?.VITE_APP_URL || 'http://localhost:8000'),
        },
      }
    )

    if (fnError) {
      // supabase-js v2.x retorna FunctionsHttpError genérico para non-2xx;
      // a mensagem amigável vinda do Edge Function vive em fnError.context (Response).
      let errorMessage = fnError.message || 'Erro ao criar conta. Tente novamente.'
      try {
        const ctx = (fnError as { context?: Response }).context
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.clone().json()
          if (body?.error) errorMessage = body.error
        }
      } catch {
        // mantém o fallback genérico
      }
      return {
        success: false,
        error: errorMessage,
      }
    }

    if (!fnData?.success) {
      return {
        success: false,
        error: fnData?.error || 'Erro ao criar conta. Tente novamente.',
      }
    }

    const userId = fnData.userId

    // Login automático
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    if (signInError) {
      console.warn('[seller-signup-v2] Conta criada mas falha no login automático:', signInError)
      return {
        success: false,
        error: 'Conta criada, mas não foi possível entrar automaticamente. Faça login manualmente.',
      }
    }

    return { success: true, userId }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.',
    }
  }
}
