/**
 * Edge Function: create-seller-user
 * Cadastro atômico de vendedor (SELLER): auth + public.users + seller_profiles + seller_addresses.
 * Em falha em qualquer etapa, faz rollback completo para que o usuário possa tentar novamente.
 * Segue o mesmo padrão do create-client-user (comprador).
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

interface CreateSellerUserBody {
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
  numero?: string
  complemento?: string
  bairro?: string
  cep: string
  cidade: string
  estado: string // UF 2 chars
  appUrl?: string
}

function normalizeDigits(value: string): string {
  return (value || '').replace(/\D/g, '')
}

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}

// --- Validação de CPF ---
function isValidCPF(cpf: string): boolean {
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  let sum = 0
  for (let i = 0; i < 9; i++) sum += parseInt(cpf[i]) * (10 - i)
  let r = (sum * 10) % 11
  if (r === 10 || r === 11) r = 0
  if (r !== parseInt(cpf[9])) return false
  sum = 0
  for (let i = 0; i < 10; i++) sum += parseInt(cpf[i]) * (11 - i)
  r = (sum * 10) % 11
  if (r === 10 || r === 11) r = 0
  if (r !== parseInt(cpf[10])) return false
  return true
}

// --- Validação de CNPJ ---
function isValidCNPJ(cnpj: string): boolean {
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false
  let sum = 0, w = 2
  for (let i = 11; i >= 0; i--) { sum += parseInt(cnpj[i]) * w; w = w === 9 ? 2 : w + 1 }
  const d1 = sum % 11 < 2 ? 0 : 11 - (sum % 11)
  if (d1 !== parseInt(cnpj[12])) return false
  sum = 0; w = 2
  for (let i = 12; i >= 0; i--) { sum += parseInt(cnpj[i]) * w; w = w === 9 ? 2 : w + 1 }
  const d2 = sum % 11 < 2 ? 0 : 11 - (sum % 11)
  return d2 === parseInt(cnpj[13])
}

function escapeHtml(text: string): string {
  return String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const DEFAULT_APP_URL = 'https://www.modifybr.com.br'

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
  if (ALLOWED_APP_URLS.some((a) => cleaned.startsWith(a))) return cleaned
  return DEFAULT_APP_URL
}

// Coordenadas do centro de cada estado (para seller_addresses — sem geocodificação)
const STATE_CENTERS: Record<string, { lat: number; lon: number }> = {
  SP: { lat: -23.5505, lon: -46.6333 }, RJ: { lat: -22.9068, lon: -43.1729 },
  MG: { lat: -19.9167, lon: -43.9345 }, RS: { lat: -30.0346, lon: -51.2177 },
  PR: { lat: -25.4284, lon: -49.2733 }, SC: { lat: -27.5954, lon: -48.5480 },
  BA: { lat: -12.9714, lon: -38.5014 }, GO: { lat: -16.6864, lon: -49.2643 },
  PE: { lat: -8.0476, lon: -34.8770 },  CE: { lat: -3.7172, lon: -38.5433 },
  DF: { lat: -15.7942, lon: -47.8822 },
}

/** Monta o email de verificação (mesmo template do create-client-user) */
function buildVerificationEmail(appUrl: string, token: string, code: string) {
  const baseUrl = sanitizeAppUrl(appUrl || DEFAULT_APP_URL)
  // O vendedor usa a mesma rota de verificação do comprador
  const verifyLink = `${baseUrl}/vender/verificar-email?token=${encodeURIComponent(token)}`
  const year = new Date().getFullYear()
  const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('')
  return {
    subject: 'Confirme seu email para começar a vender — Modify',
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
                <span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Vendedor</span>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Verifique seu email</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Olá! Para confirmar seu cadastro de vendedor no Modify, clique no botão abaixo ou use o código de verificação.</p>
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
            Se você não criou uma conta de vendedor no Modify, ignore este email.
          </p>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${baseUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">&copy; ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    text: `Verifique seu email — Modify\n\nOlá!\n\nPara confirmar seu cadastro de vendedor no Modify, acesse o link abaixo ou use o código de verificação.\n\nLink: ${verifyLink}\n\nCódigo: ${code}\n\nExpira em 10 minutos.\n\nSe você não criou uma conta de vendedor no Modify, ignore este email.\n\n---\nModify — modifybr.com.br`,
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
  let sellerProfileId: string | null = null
  let sellerAddressInserted = false

  const rollback = async () => {
    if (!supabase || !userId) return
    try {
      if (sellerAddressInserted && sellerProfileId) {
        await supabase.from('seller_addresses').delete().eq('seller_id', sellerProfileId)
      }
      // seller_profiles é criado pelo trigger — deletar sempre que users foi inserido
      if (usersInserted) {
        await supabase.from('seller_profiles').delete().eq('user_id', userId)
        await supabase.from('users').delete().eq('id', userId)
      }
      await supabase.auth.admin.deleteUser(userId)
      console.log('[create-seller-user] Rollback completo:', userId)
    } catch (e) {
      console.error('[create-seller-user] Erro no rollback:', e)
    }
  }

  try {
    const body = (await req.json()) as CreateSellerUserBody

    // --- Normalização ---
    const email = (body.email || '').trim().toLowerCase()
    const password = body.password
    const fullName = (body.fullName || '').trim()
    const phone = normalizeDigits(body.phone || '')
    const cpf = normalizeDigits(body.cpf || '')
    const cnpj = normalizeDigits(body.cnpj || '')
    const birthDateRaw = (body.birthDate || '').trim()
    const nomeFantasia = (body.nomeFantasia || '').trim()
    const inscricaoEstadual = (body.inscricaoEstadual || '').trim() || null
    const instagram = (body.instagram || '').replace('@', '').trim() || null
    const endereco = (body.endereco || '').trim()
    const cep = normalizeDigits(body.cep || '')
    const cidade = (body.cidade || '').trim()
    const estado = (body.estado || '').trim().toUpperCase()
    const numero = (body.numero || '').trim()
    const complemento = (body.complemento || '').trim()
    const bairro = (body.bairro || '').trim()

    // --- Validação server-side ---
    if (!email || !email.includes('@')) {
      return jsonResponse({ success: false, error: 'Email inválido.' }, 400)
    }
    if (!password || password.length < 8) {
      return jsonResponse({ success: false, error: 'Senha deve ter pelo menos 8 caracteres.' }, 400)
    }
    if (!fullName || fullName.split(' ').length < 2) {
      return jsonResponse({ success: false, error: 'Nome completo é obrigatório (nome e sobrenome).' }, 400)
    }
    if (phone.length < 10) {
      return jsonResponse({ success: false, error: 'Telefone inválido.' }, 400)
    }
    if (cpf.length !== 11 || !isValidCPF(cpf)) {
      return jsonResponse({ success: false, error: 'CPF inválido.' }, 400)
    }
    if (cnpj.length !== 14 || !isValidCNPJ(cnpj)) {
      return jsonResponse({ success: false, error: 'CNPJ inválido.' }, 400)
    }
    // nomeFantasia é opcional — se não informado, usa fullName como fallback
    if (!birthDateRaw) {
      return jsonResponse({ success: false, error: 'Data de nascimento é obrigatória.' }, 400)
    }
    if (!endereco) {
      return jsonResponse({ success: false, error: 'Endereço é obrigatório.' }, 400)
    }
    if (cep.length !== 8) {
      return jsonResponse({ success: false, error: 'CEP deve ter 8 dígitos.' }, 400)
    }
    if (!cidade || estado.length !== 2) {
      return jsonResponse({ success: false, error: 'Cidade e estado são obrigatórios.' }, 400)
    }

    // Converter DD/MM/YYYY para YYYY-MM-DD
    const dateParts = birthDateRaw.split('/')
    let birthDateISO = birthDateRaw
    if (dateParts.length === 3) {
      birthDateISO = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`
    }

    // Nome e sobrenome
    const nameParts = fullName.split(' ')
    const firstName = nameParts[0]
    const lastName = nameParts.slice(1).join(' ')

    // --- Inicializar Supabase com service_role ---
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // --- Checar email duplicado ---
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, is_email_verified, mp_connected')
      .eq('email', email)
      .maybeSingle()

    if (existingUser) {
      if (existingUser.is_email_verified && existingUser.mp_connected) {
        // Conta completa (verificada + MP conectado) — não permitir overwrite
        return jsonResponse({ success: false, error: 'Este email já está cadastrado e verificado.' }, 409)
      }
      // Conta incompleta (não verificada OU sem MP) — limpar para permitir recadastro
      console.log('[create-seller-user] Limpando usuário incompleto:', existingUser.id,
        { verified: existingUser.is_email_verified, mp: existingUser.mp_connected })
      // Limpar dados do usuário não verificado em ordem reversa de dependência
      const { data: orphanProfile } = await supabase
        .from('seller_profiles').select('id').eq('user_id', existingUser.id).maybeSingle()
      if (orphanProfile?.id) {
        const { error: addrErr } = await supabase.from('seller_addresses').delete().eq('seller_id', orphanProfile.id)
        if (addrErr) console.warn('[create-seller-user] Cleanup seller_addresses:', addrErr.message)
        const { error: profErr } = await supabase.from('seller_profiles').delete().eq('user_id', existingUser.id)
        if (profErr) console.warn('[create-seller-user] Cleanup seller_profiles:', profErr.message)
      }
      const { error: usrErr } = await supabase.from('users').delete().eq('id', existingUser.id)
      if (usrErr) console.warn('[create-seller-user] Cleanup users:', usrErr.message)
      const { error: authErr } = await supabase.auth.admin.deleteUser(existingUser.id)
      if (authErr) console.warn('[create-seller-user] Cleanup auth.users:', authErr.message)
    }
    // Limpeza pré-emptiva: órfãos que existem APENAS em auth.users (sem public.users).
    // Em vez de deletar (GoTrue não propaga imediatamente), REUSAMOS o auth user existente.
    try {
      const { data: listData, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
      if (!listError && listData?.users) {
        const authOrphan = listData.users.find((u: any) => u.email === email)
        if (authOrphan) {
          const { data: publicEntry } = await supabase.from('users').select('id').eq('id', authOrphan.id).maybeSingle()
          if (!publicEntry) {
            // Órfão auth-only: reusar atualizando senha e metadata
            console.log('[create-seller-user] Reusando órfão auth-only:', authOrphan.id)
            const { error: updateErr } = await supabase.auth.admin.updateUserById(authOrphan.id, {
              password,
              email_confirm: true,
              user_metadata: {
                user_type: 'SELLER',
                first_name: firstName,
                last_name: lastName,
                phone: body.phone,
                cpf: body.cpf,
              },
            })
            if (updateErr) {
              console.error('[create-seller-user] Erro ao reusar órfão:', updateErr.message)
            } else {
              userId = authOrphan.id
              console.log('[create-seller-user] Órfão auth-only reusado com sucesso:', userId)
            }
          }
        }
      } else if (listError) {
        console.warn('[create-seller-user] Erro ao listar auth users:', listError.message)
      }
    } catch (preCheckErr) {
      console.warn('[create-seller-user] Erro no pre-check auth orphan:', preCheckErr)
    }

    // --- Checar CPF/CNPJ duplicados em seller_profiles ---
    // Se o dono do CPF/CNPJ for um usuário não-verificado (órfão), limpa e prossegue.
    const { data: existingCPF } = await supabase
      .from('seller_profiles')
      .select('id, user_id')
      .eq('cpf', cpf)
      .maybeSingle()
    if (existingCPF) {
      const { data: cpfOwner } = await supabase
        .from('users').select('id, is_email_verified').eq('id', existingCPF.user_id).maybeSingle()
      if (cpfOwner?.is_email_verified) {
        return jsonResponse({ success: false, error: 'Este CPF já está cadastrado no sistema.' }, 409)
      }
      // Órfão não-verificado — limpar
      console.log('[create-seller-user] Limpando órfão por CPF duplicado:', existingCPF.user_id)
      await supabase.from('seller_addresses').delete().eq('seller_id', existingCPF.id)
      await supabase.from('seller_profiles').delete().eq('id', existingCPF.id)
      if (cpfOwner) {
        await supabase.from('users').delete().eq('id', cpfOwner.id)
        await supabase.auth.admin.deleteUser(cpfOwner.id)
      }
    }

    const { data: existingCNPJ } = await supabase
      .from('seller_profiles')
      .select('id, user_id')
      .eq('cnpj', cnpj)
      .maybeSingle()
    if (existingCNPJ) {
      const { data: cnpjOwner } = await supabase
        .from('users').select('id, is_email_verified').eq('id', existingCNPJ.user_id).maybeSingle()
      if (cnpjOwner?.is_email_verified) {
        return jsonResponse({ success: false, error: 'Este CNPJ já está cadastrado no sistema.' }, 409)
      }
      // Órfão não-verificado — limpar
      console.log('[create-seller-user] Limpando órfão por CNPJ duplicado:', existingCNPJ.user_id)
      await supabase.from('seller_addresses').delete().eq('seller_id', existingCNPJ.id)
      await supabase.from('seller_profiles').delete().eq('id', existingCNPJ.id)
      if (cnpjOwner) {
        await supabase.from('users').delete().eq('id', cnpjOwner.id)
        await supabase.auth.admin.deleteUser(cnpjOwner.id)
      }
    }

    // --- Checar telefone duplicado ---
    const { data: existingPhone } = await supabase
      .from('users')
      .select('id, is_email_verified')
      .eq('phone', phone)
      .maybeSingle()
    if (existingPhone) {
      if (existingPhone.is_email_verified) {
        return jsonResponse({ success: false, error: 'Este telefone já está cadastrado no sistema.' }, 409)
      }
      // Órfão não-verificado — limpar
      console.log('[create-seller-user] Limpando órfão por telefone duplicado:', existingPhone.id)
      const { data: phoneProfile } = await supabase
        .from('seller_profiles').select('id').eq('user_id', existingPhone.id).maybeSingle()
      if (phoneProfile?.id) {
        await supabase.from('seller_addresses').delete().eq('seller_id', phoneProfile.id)
        await supabase.from('seller_profiles').delete().eq('user_id', existingPhone.id)
      }
      await supabase.from('users').delete().eq('id', existingPhone.id)
      await supabase.auth.admin.deleteUser(existingPhone.id)
    }

    // --- Step 1: Criar em auth.users (ou reusar se já resolvido pelo pre-check) ---
    if (!userId) {
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          user_type: 'SELLER',
          first_name: firstName,
          last_name: lastName,
          phone: body.phone,
          cpf: body.cpf,
        },
      })

      if (authError) {
        const msg = authError.message || 'Erro ao criar conta.'
        const isDuplicate = msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered')

        if (isDuplicate) {
          // Fallback: órfão auth-only não detectado pelo pre-check. Reusar via updateUserById.
          console.log('[create-seller-user] Fallback: reusando auth user existente...')
          try {
            const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
            const orphan = listData?.users?.find((u: any) => u.email === email)
            if (orphan) {
              const { error: updateErr } = await supabase.auth.admin.updateUserById(orphan.id, {
                password,
                email_confirm: true,
                user_metadata: {
                  user_type: 'SELLER',
                  first_name: firstName,
                  last_name: lastName,
                  phone: body.phone,
                  cpf: body.cpf,
                },
              })
              if (updateErr) {
                console.error('[create-seller-user] Falha ao reusar auth user:', updateErr.message)
                return jsonResponse({ success: false, error: 'Erro ao criar conta. Tente novamente.' }, 500)
              }
              userId = orphan.id
              console.log('[create-seller-user] Auth user reusado via fallback:', userId)
            } else {
              return jsonResponse({ success: false, error: 'Este email já está cadastrado. Faça login ou use outro email.' }, 409)
            }
          } catch (cleanupErr) {
            console.error('[create-seller-user] Erro no fallback:', cleanupErr)
            return jsonResponse({ success: false, error: 'Erro ao criar conta. Tente novamente.' }, 500)
          }
        } else {
          return jsonResponse({ success: false, error: msg }, 400)
        }
      } else if (!authData?.user?.id) {
        return jsonResponse({ success: false, error: 'Usuário não foi criado no sistema de autenticação.' }, 500)
      } else {
        userId = authData.user.id
      }
    }

    // --- Step 2: INSERT public.users ---
    // O trigger create_seller_profile() dispara automaticamente e cria seller_profiles
    const { error: usersError } = await supabase.from('users').insert({
      id: userId,
      email,
      username: email,
      first_name: firstName,
      last_name: lastName,
      user_type: 'SELLER',
      phone,
      cpf,
      birth_date: birthDateISO,
      is_verified: false,
      is_email_verified: false,
      is_active: true,
      mp_connected: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    if (usersError) {
      await rollback()
      const msg = usersError.code === '23505'
        ? 'Este email já está cadastrado. Faça login ou use outro email.'
        : usersError.message || 'Erro ao criar perfil.'
      return jsonResponse({ success: false, error: msg }, 400)
    }

    usersInserted = true

    // --- Step 3: Verificar que trigger criou seller_profiles ---
    // PostgreSQL triggers são síncronos — o INSERT em users já retornou, o trigger já executou
    const { data: sellerProfile, error: profileFetchError } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (profileFetchError || !sellerProfile) {
      console.error('[create-seller-user] Trigger não criou seller_profiles:', profileFetchError)
      await rollback()
      return jsonResponse({ success: false, error: 'Erro crítico: perfil de vendedor não foi criado. Tente novamente.' }, 500)
    }

    sellerProfileId = sellerProfile.id

    // --- Step 4: UPDATE seller_profiles com dados completos ---
    const { error: updateError } = await supabase
      .from('seller_profiles')
      .update({
        brand_name: nomeFantasia || fullName,
        tipo_vendedor: 'PESSOA_JURIDICA', // Todos os vendedores exigem CNPJ, portanto sempre PJ
        cpf,
        cnpj,
        inscricao_estadual_municipal: inscricaoEstadual,
        instagram_handle: instagram,
        endereco_completo: endereco,
        cep,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)

    if (updateError) {
      console.error('[create-seller-user] Erro ao atualizar seller_profiles:', updateError)
      await rollback()
      let errorMsg = `Erro ao salvar dados: ${updateError.message}`
      if (updateError.message?.includes('brazilian') || updateError.message?.includes('document')) {
        errorMsg = 'Erro na validação dos documentos. Verifique CPF e CNPJ e tente novamente.'
      }
      return jsonResponse({ success: false, error: errorMsg }, 400)
    }

    // --- Step 4.1: Notify admin (best-effort, sem rollback) ---
    // Avisa contato@modifybr.com que ha uma nova loja na fila de moderacao.
    // Erros aqui NAO interrompem o signup.
    try {
      const notifyUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-admin-new-seller`
      await fetch(notifyUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ seller_id: sellerProfileId }),
      })
    } catch (notifyErr) {
      console.error('[create-seller-user] notify-admin-new-seller falhou (nao bloqueia signup):', notifyErr)
    }

    // --- Step 5: INSERT seller_addresses ---
    // Campos chegam separados do form; sem mais splits frágeis.
    // Fallback: se `numero` vier vazio mas `endereco` contém "...,123", tenta split (backcompat
    // para chamadas legadas que ainda mandam endereço concatenado).
    let streetAddress = endereco
    let extractedNumber = numero
    let addressLine2: string | null = complemento || null

    if (!extractedNumber && endereco.includes(',')) {
      const parts = endereco.split(',').map((p: string) => p.trim()).filter(Boolean)
      if (parts.length >= 2 && /\d/.test(parts[1])) {
        streetAddress = parts[0]
        extractedNumber = parts[1]
        if (parts.length > 2 && !addressLine2) {
          addressLine2 = parts.slice(2).join(', ').trim() || null
        }
      }
    }

    const formattedCEP = `${cep.substring(0, 5)}-${cep.substring(5)}`
    const center = STATE_CENTERS[estado] || STATE_CENTERS['SP']

    const { error: addressError } = await supabase.from('seller_addresses').insert({
      seller_id: sellerProfileId,
      address_type: 'STORE',
      street_address: streetAddress,
      number: extractedNumber || null,
      address_line_2: addressLine2,
      neighborhood: bairro || null,
      city: cidade,
      state: estado,
      postal_code: formattedCEP,
      country: 'Brasil',
      latitude: center.lat,
      longitude: center.lon,
      recipient_name: fullName,
      company_document: cnpj,
      is_default: true,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    if (addressError) {
      console.error('[create-seller-user] Erro ao criar seller_addresses:', addressError)
      await rollback()
      return jsonResponse({ success: false, error: `Erro ao salvar endereço: ${addressError.message}` }, 400)
    }

    sellerAddressInserted = true

    // --- Step 6: Email de verificação (best-effort) ---
    const appUrl = (body.appUrl || '').trim() || DEFAULT_APP_URL
    const verificationToken = btoa(`${Date.now()}-${Math.random()}`)
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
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
      console.warn('[create-seller-user] Aviso: email_confirmations falhou:', confirmError.message)
    }

    const verificationEmail = buildVerificationEmail(appUrl, verificationToken, verificationCode)
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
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
      if (!res.ok) {
        console.warn('[create-seller-user] send-email falhou:', res.status, await res.text())
      }
    } catch (e) {
      console.warn('[create-seller-user] Erro ao chamar send-email:', e)
    }

    // --- Sucesso ---
    console.log('[create-seller-user] Vendedor criado com sucesso:', userId)
    return jsonResponse({ success: true, userId }, 200)

  } catch (error) {
    if (supabase && userId) {
      await rollback()
    }
    console.error('[create-seller-user] Erro inesperado:', error)
    return jsonResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.',
    }, 500)
  }
})
