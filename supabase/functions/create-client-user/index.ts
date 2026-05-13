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
  neighborhood?: string | null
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

const ALLOWED_APP_URLS = [
  'https://www.modifybr.com.br',
  'https://modifybr.com.br',
  'https://modifybr.com',
  'https://app.modifybr.com',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://localhost:8000',
]

function sanitizeAppUrl(url: string): string {
  const cleaned = url.replace(/\/$/, '')
  if (ALLOWED_APP_URLS.some((allowed) => cleaned.startsWith(allowed))) return cleaned
  return DEFAULT_APP_URL
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Gera token e código de verificação e monta o email (Resend via send-email) */
function buildVerificationEmail(appUrl: string, token: string, code: string) {
  const baseUrl = sanitizeAppUrl(appUrl || Deno.env.get('APP_URL') || DEFAULT_APP_URL_LOCALHOST || DEFAULT_APP_URL)
  const verifyLink = `${baseUrl}/user/verify-email?token=${encodeURIComponent(token)}`
  const year = new Date().getFullYear()
  const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('')
  return {
    subject: 'Confirme seu email para começar — Modify',
    html: `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <title>Verifique seu email — Modify</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    Seu código: ${escapeHtml(code)}. Expira em 10 minutos.
  </div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
    ${preheaderPadding}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="32" style="width:32px;">
                <div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div>
              </td>
              <td width="10" style="width:10px;"></td>
              <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
              <td align="right">
                <span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Conta</span>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Verifique seu email</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Olá! Para confirmar seu cadastro no Modify, clique no botão abaixo ou use o código de verificação.</p>
          <div style="text-align:center;margin:24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              <tr>
                <td align="center" bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
                  <a href="${verifyLink}" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">
                    Verificar Email
                  </a>
                </td>
              </tr>
            </table>
          </div>
          <div style="margin:20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="100%" style="width:100%;padding:3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                        <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Código de verificação</div>
                        <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(code)}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </div>
          <p style="font-size:12px;color:#737373;line-height:1.6;margin:16px 0 8px 0;">
            Este link e código expiram em <strong>10 minutos</strong>.
          </p>
          <p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;">
            Se você não criou uma conta no Modify, ignore este email.
          </p>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${baseUrl}/minha-conta/pedidos" style="color:#737373;font-size:11px;text-decoration:none;">Minha conta</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${baseUrl}/minha-conta/suporte" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${baseUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    text: `Verifique seu email — Modify\n\nOlá!\n\nPara confirmar seu cadastro no Modify, acesse o link abaixo ou use o código de verificação.\n\nLink de verificação:\n${verifyLink}\n\nCódigo de verificação: ${code}\n\nEste link e código expiram em 10 minutos.\n\nSe você não criou uma conta no Modify, ignore este email.\n\n---\nModify — modifybr.com.br`,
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
    const neighborhood = (body.neighborhood || '').trim()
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

    // --- Cleanup de órfãos (best-effort, não bloqueia cadastro novo) ---
    // Espelha o padrão de create-seller-user: limpa registros parciais de tentativas
    // anteriores que falharam após o auth.admin.createUser, evitando que o usuário
    // fique preso em "email já cadastrado" quando na verdade nunca completou.
    try {
      // Caso 1: existe em public.users mas não verificado → limpar tudo (rollback retroativo)
      const { data: existingPublic } = await supabase
        .from('users')
        .select('id, is_email_verified')
        .eq('email', email)
        .maybeSingle()

      if (existingPublic && !existingPublic.is_email_verified) {
        console.log('[create-client-user] Limpando órfão público não-verificado:', existingPublic.id)
        const orphanId = existingPublic.id
        // Deletar dependências antes de users (best-effort, ignora erros isolados)
        const tables = ['addresses', 'email_confirmations', 'affiliate_profiles']
        for (const table of tables) {
          try {
            await supabase.from(table).delete().eq('user_id', orphanId)
          } catch (e) {
            console.warn(`[create-client-user] cleanup ${table}:`, e)
          }
        }
        try {
          await supabase.from('users').delete().eq('id', orphanId)
        } catch (e) {
          console.warn('[create-client-user] cleanup users:', e)
        }
        try {
          await supabase.auth.admin.deleteUser(orphanId)
        } catch (e) {
          console.warn('[create-client-user] cleanup auth.users:', e)
        }
      } else if (existingPublic?.is_email_verified) {
        // Conta válida — não tocamos. createUser abaixo retornará 422 e o handler exibe erro amigável.
      }

      // Caso 2: existe APENAS em auth.users (público.users vazio) → reutilizar.
      // Em vez de deletar (GoTrue não propaga imediatamente), reusar via updateUserById.
      const { data: listData, error: listError } = await supabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      })
      if (!listError && listData?.users) {
        const authOrphan = listData.users.find((u: any) => u.email === email)
        if (authOrphan) {
          const { data: publicEntry } = await supabase
            .from('users')
            .select('id')
            .eq('id', authOrphan.id)
            .maybeSingle()
          if (!publicEntry) {
            console.log('[create-client-user] Reusando órfão auth-only:', authOrphan.id)
            const { error: updateErr } = await supabase.auth.admin.updateUserById(authOrphan.id, {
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
            if (updateErr) {
              console.warn('[create-client-user] updateUserById falhou:', updateErr.message)
            } else {
              userId = authOrphan.id
              console.log('[create-client-user] Órfão auth-only reusado:', userId)
            }
          }
        }
      } else if (listError) {
        console.warn('[create-client-user] listUsers falhou:', listError.message)
      }
    } catch (cleanupErr) {
      // Cleanup é best-effort. Se falhar, segue para createUser normal — pior caso = erro original
      console.warn('[create-client-user] cleanup geral falhou (seguindo):', cleanupErr)
    }

    // Se não reusamos um órfão auth-only, criar novo auth user
    if (!userId) {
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
    }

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

    const resolvedNumber = number || 'S/N'

    const { error: addressError } = await supabase.from('addresses').insert({
      user_id: userId,
      address_type: 'HOME',
      street_address: address,
      number: resolvedNumber,
      address_line_2: body.complement?.trim() || null,
      neighborhood: neighborhood || null,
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
