/**
 * Edge Function: create-client-user
 * Cadastro atômico de usuário COMPRADOR (CLIENT): auth + public.users + addresses.
 * Em falha em qualquer etapa, faz rollback completo (remove users e auth) para
 * que o usuário possa tentar novamente com o mesmo email.
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

interface CreateClientUserBody {
  email: string
  password: string
  firstName: string
  lastName: string
  birthDate: string
  phone: string
  cpf: string
  gender?: string | null
  instagram_handle?: string | null
  address: string
  number: string
  complement?: string | null
  city: string
  state: string
  cep: string
  /** Origem do app para o link de verificação no email (ex: https://www.modifybr.com.br ou http://localhost:5173) */
  appUrl?: string | null
  /** Se true, cria affiliate_profiles com status pending */
  isAffiliate?: boolean
  /** Codigo de indicacao para vincular ao afiliado */
  referralCode?: string
}

function normalizeDigits(value: string): string {
  return (value || '').replace(/\D/g, '')
}

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}

async function generateAffiliateCode(supabaseClient: any, firstName: string): Promise<string> {
  const prefix = (firstName || 'USER')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'X')

  for (let attempt = 0; attempt < 10; attempt++) {
    const digits = Math.floor(1000 + Math.random() * 9000).toString()
    const candidate = `${prefix}${digits}`

    const { count } = await supabaseClient
      .from('affiliate_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('referral_code', candidate)

    if (count === 0) return candidate
  }

  return `${prefix}${Date.now().toString().slice(-4)}`
}

const DEFAULT_APP_URL = 'https://www.modifybr.com.br'
const DEFAULT_APP_URL_LOCALHOST = 'http://localhost:8000'

/** Gera token e código de verificação e monta o email (Resend via send-email) */
function buildVerificationEmail(appUrl: string, token: string, code: string) {
  const baseUrl = (appUrl || Deno.env.get('APP_URL') || DEFAULT_APP_URL_LOCALHOST || DEFAULT_APP_URL).replace(/\/$/, '')
  const verifyLink = `${baseUrl}/user/verify-email?token=${token}`
  return {
    subject: 'Verifique seu email - Modify',
    html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Verificação de Email - Modify</title>
<style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#4F46E5;color:white;padding:20px;text-align:center}.content{padding:30px;background:#f9f9f9}.button{display:inline-block;background:#4F46E5;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;margin:20px 0}.code{background:#e5e7eb;padding:15px;border-radius:6px;font-family:monospace;font-size:18px;text-align:center;margin:20px 0}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style>
</head>
<body><div class="container"><div class="header"><h1>Modify</h1><p>Verificação de Email</p></div>
<div class="content"><h2>Olá!</h2><p>Obrigado por se cadastrar no Modify. Para ativar sua conta, verifique seu email clicando no botão abaixo:</p>
<div style="text-align:center"><a href="${verifyLink}" class="button">Verificar Email</a></div>
<p>Ou use este código de verificação:</p><div class="code">${code}</div>
<p>Este link e código expiram em 10 minutos.</p><p>Se você não criou uma conta no Modify, ignore este email.</p></div>
<div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`,
    text: `Verificação de Email - Modify\n\nOlá!\n\nObrigado por se cadastrar no Modify. Para ativar sua conta, acesse:\n${verifyLink}\n\nOu use este código de verificação: ${code}\n\nEste link e código expiram em 10 minutos.\nSe você não criou uma conta no Modify, ignore este email.\n\n© 2024 Modify. Todos os direitos reservados.`,
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Método não permitido.' }, 405)
  }

  let supabase: ReturnType<typeof createClient> | null = null
  let userId: string | null = null
  let usersInserted = false

  const rollback = async () => {
    if (!supabase || !userId) return
    try {
      if (usersInserted) {
        await supabase.from('users').delete().eq('id', userId)
      }
      await supabase.auth.admin.deleteUser(userId)
    } catch (e) {
      console.error('[create-client-user] Erro no rollback:', e)
    }
  }

  try {
    const body = (await req.json()) as CreateClientUserBody

    const email = (body.email || '').trim().toLowerCase()
    const password = body.password
    const firstName = (body.firstName || '').trim()
    const lastName = (body.lastName || '').trim()
    const birthDate = (body.birthDate || '').trim()
    const phone = normalizeDigits(body.phone || '')
    const cpf = normalizeDigits(body.cpf || '')
    const address = (body.address || '').trim()
    const number = (body.number || '').trim()
    const city = (body.city || '').trim()
    const state = (body.state || '').trim().toUpperCase()
    const cep = normalizeDigits(body.cep || '')
    const referralCode = (body.referralCode || '').trim().toUpperCase()

    if (!email || !password) {
      return jsonResponse({
        success: false,
        error: 'Email e senha são obrigatórios.',
      }, 400)
    }
    if (!firstName || !lastName) {
      return jsonResponse({
        success: false,
        error: 'Nome e sobrenome são obrigatórios.',
      }, 400)
    }
    if (!birthDate) {
      return jsonResponse({
        success: false,
        error: 'Data de nascimento é obrigatória.',
      }, 400)
    }
    if (phone.length < 10) {
      return jsonResponse({
        success: false,
        error: 'Telefone inválido.',
      }, 400)
    }
    if (cpf.length !== 11) {
      return jsonResponse({
        success: false,
        error: 'CPF deve ter 11 dígitos.',
      }, 400)
    }
    if (!address || !number || !city || state.length !== 2 || cep.length !== 8) {
      return jsonResponse({
        success: false,
        error: 'Endereço incompleto (rua, número, cidade, estado e CEP obrigatórios).',
      }, 400)
    }

    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        user_type: 'CLIENT',
        first_name: firstName,
        last_name: lastName,
        phone: body.phone,
        cpf: body.cpf,
      },
    })

    if (authError) {
      const msg = authError.message || 'Erro ao criar conta.'
      const isDuplicate =
        msg.toLowerCase().includes('already') ||
        msg.toLowerCase().includes('registered') ||
        authError.status === 422
      return jsonResponse({
        success: false,
        error: isDuplicate
          ? 'Este email já está cadastrado. Faça login ou use outro email.'
          : msg,
      }, 400)
    }

    if (!authData?.user?.id) {
      return jsonResponse({
        success: false,
        error: 'Usuário não foi criado no sistema de autenticação.',
      }, 500)
    }

    userId = authData.user.id

    // Resolve referral code → referrer user_id (v3: dual lookup)
    let referredBy: string | null = null
    if (referralCode) {
      // 1. Try client referral: lookup users.referral_code
      const { data: referrerUser } = await supabase
        .from('users')
        .select('id')
        .eq('referral_code', referralCode)
        .maybeSingle()

      if (referrerUser) {
        referredBy = referrerUser.id
        console.log('[create-client-user] Client referral binding:', referralCode, '->', referredBy)
      } else {
        // 2. Fallback: affiliate referral code
        const { data: affProfile } = await supabase
          .from('affiliate_profiles')
          .select('user_id, status')
          .eq('referral_code', referralCode)
          .eq('status', 'approved')
          .maybeSingle()

        if (affProfile) {
          referredBy = affProfile.user_id
          console.log('[create-client-user] Affiliate referral binding:', referralCode, '->', referredBy)
        }
      }
    }

    const { error: usersError } = await supabase.from('users').insert({
      id: userId,
      email,
      username: email,
      first_name: firstName,
      last_name: lastName,
      user_type: 'CLIENT',
      phone,
      cpf,
      birth_date: birthDate,
      gender: body.gender && body.gender.trim() ? body.gender.trim() : null,
      instagram_handle: body.instagram_handle?.trim() || null,
      is_verified: false,
      is_email_verified: false,
      is_active: true,
      referred_by: referredBy,
    })

    if (usersError) {
      await rollback()
      const msg =
        usersError.code === '23505'
          ? 'Este email já está cadastrado. Faça login ou use outro email.'
          : usersError.message || 'Erro ao criar perfil.'
      return jsonResponse({ success: false, error: msg }, 400)
    }

    usersInserted = true

    // Generate referral_code for the new client (v3: auto for all clients)
    const codePrefix = (firstName || 'USER')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4)
      .padEnd(4, 'X')

    let generatedCode = ''
    for (let attempt = 0; attempt < 10; attempt++) {
      const digits = Math.floor(1000 + Math.random() * 9000).toString()
      const candidate = `${codePrefix}${digits}`
      const { count } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('referral_code', candidate)
      if (count === 0) {
        generatedCode = candidate
        break
      }
    }
    if (!generatedCode) {
      generatedCode = `${codePrefix}${Date.now().toString().slice(-4)}`
    }

    await supabase
      .from('users')
      .update({ referral_code: generatedCode })
      .eq('id', userId)

    console.log('[create-client-user] Referral code generated:', generatedCode)

    const streetAddress = `${address}, ${number}`

    const { error: addressError } = await supabase.from('addresses').insert({
      user_id: userId,
      address_type: 'HOME',
      street_address: streetAddress,
      address_line_2: body.complement?.trim() || null,
      city,
      state,
      postal_code: cep,
      country: 'Brasil',
      is_default: true,
      is_active: true,
    })

    if (addressError) {
      await rollback()
      return jsonResponse({
        success: false,
        error: `Erro ao salvar endereço: ${addressError.message}`,
      }, 400)
    }

    // Email de verificação via Resend (send-email). appUrl: origem do app (ex: https://www.modifybr.com.br ou http://localhost:8000)
    const appUrl = (body.appUrl || '').trim() || Deno.env.get('APP_URL') || DEFAULT_APP_URL_LOCALHOST || DEFAULT_APP_URL
    const verificationToken = btoa(`${Date.now()}-${Math.random()}`)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date()
    expiresAt.setMinutes(expiresAt.getMinutes() + 10)

    const { error: confirmError } = await supabase.from('email_confirmations').insert({
      user_id: userId,
      email,
      confirmation_token: verificationToken,
      verification_code: verificationCode,
      expires_at: expiresAt.toISOString(),
      is_used: false,
    })
    if (confirmError) {
      console.warn('[create-client-user] Aviso: não foi possível salvar email_confirmations:', confirmError.message)
    }

    const verificationEmail = buildVerificationEmail(appUrl, verificationToken, verificationCode)
    try {
      const sendEmailRes = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: email,
          subject: verificationEmail.subject,
          html: verificationEmail.html,
          text: verificationEmail.text,
        }),
      })
      if (!sendEmailRes.ok) {
        const errBody = await sendEmailRes.text()
        console.warn('[create-client-user] Aviso: send-email falhou:', sendEmailRes.status, errBody)
      }
    } catch (e) {
      console.warn('[create-client-user] Aviso: erro ao chamar send-email:', e)
    }

    // Affiliate profile (best-effort — não faz rollback se falhar)
    let affiliateRequested = false
    if (body.isAffiliate) {
      try {
        const { data: bronzeTier } = await supabase
          .from('affiliate_tiers')
          .select('id')
          .order('sort_order', { ascending: true })
          .limit(1)
          .single()

        const affiliateCode = await generateAffiliateCode(supabase, firstName)

        const { error: affErr } = await supabase
          .from('affiliate_profiles')
          .insert({
            user_id: userId,
            type: 'affiliate',
            status: 'pending',
            tier_id: bronzeTier?.id || null,
            referral_code: affiliateCode,
            pix_key: null,
          })

        if (affErr) {
          console.warn('[create-client-user] Aviso: falha ao criar affiliate_profiles:', affErr.message)
        } else {
          affiliateRequested = true
          console.log('[create-client-user] Affiliate profile criado com sucesso:', affiliateCode)
        }
      } catch (affError) {
        console.warn('[create-client-user] Aviso: erro ao criar affiliate_profiles:', affError)
      }
    }

    return jsonResponse({ success: true, userId, affiliateRequested, referredBy: !!referredBy }, 200)
  } catch (error) {
    if (supabase && userId) {
      await rollback()
    }
    console.error('[create-client-user] Erro inesperado:', error)
    return jsonResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.',
    }, 500)
  }
})
