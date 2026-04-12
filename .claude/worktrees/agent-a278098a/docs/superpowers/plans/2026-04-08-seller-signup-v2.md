# Seller Signup V2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create an atomic server-side seller signup (v2) via Edge Function, accessible at `/seller/signup-v2`, without touching the v1 flow.

**Architecture:** Edge Function `create-seller-user` handles all DB operations server-side with `service_role`. Client wrapper validates locally, invokes the function, then does `signInWithPassword()`. V2 page duplicates the v1 wizard UI but calls the new wrapper.

**Tech Stack:** Supabase Edge Functions (Deno), React 19, TypeScript, CSS Modules

**Branches:**
- `fix/orphan-user-prevention` — Edge Function (`supabase/functions/create-seller-user/`)
- `fix/orphan-user-prevention-frontend` — Frontend files (`safe-signup-seller-v2.ts`, `SignupV2Page.tsx`, route)

---

## File Structure

### Branch: `fix/orphan-user-prevention` (backend)

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `supabase/functions/create-seller-user/index.ts` | Atomic seller creation: auth + users + seller_profiles + seller_addresses + email verification + rollback |

### Branch: `fix/orphan-user-prevention-frontend` (frontend)

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `src/utils/auth/safe-signup-seller-v2.ts` | Client wrapper: local validation + Edge Function invoke + auto sign-in |
| Create | `src/pages/auth/seller/signup-v2/SignupV2Page.tsx` | V2 wizard page (3 steps, same UI as v1) |
| Create | `src/pages/auth/seller/signup-v2/styles/SellerSignupV2.module.css` | Copy of v1 CSS module |
| Modify | `src/app/routes/auth.routes.tsx` | Add `/seller/signup-v2` route |

---

## Task 1: Edge Function `create-seller-user` (branch: `fix/orphan-user-prevention`)

**Files:**
- Create: `supabase/functions/create-seller-user/index.ts`

- [ ] **Step 1: Create the Edge Function file**

```typescript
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
  endereco: string // "Rua, Número, Complemento"
  cep: string
  cidade: string
  estado: string // UF 2 chars
  appUrl?: string | null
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
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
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
    if (!nomeFantasia) {
      return jsonResponse({ success: false, error: 'Nome fantasia é obrigatório.' }, 400)
    }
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
      .select('id, is_email_verified')
      .eq('email', email)
      .maybeSingle()

    if (existingUser) {
      if (existingUser.is_email_verified) {
        return jsonResponse({ success: false, error: 'Este email já está cadastrado e verificado.' }, 409)
      }
      // Não verificado — limpar órfão
      console.log('[create-seller-user] Limpando usuário não verificado:', existingUser.id)
      await supabase.from('seller_addresses').delete().eq('seller_id',
        (await supabase.from('seller_profiles').select('id').eq('user_id', existingUser.id).maybeSingle()).data?.id || ''
      )
      await supabase.from('seller_profiles').delete().eq('user_id', existingUser.id)
      await supabase.from('users').delete().eq('id', existingUser.id)
      await supabase.auth.admin.deleteUser(existingUser.id)
    } else {
      // Checar se existe apenas em auth.users (órfão puro)
      const { data: authList } = await supabase.auth.admin.listUsers()
      const orphan = authList?.users?.find((u: any) => u.email === email)
      if (orphan) {
        console.log('[create-seller-user] Limpando órfão em auth.users:', orphan.id)
        await supabase.auth.admin.deleteUser(orphan.id)
      }
    }

    // --- Checar CPF/CNPJ duplicados em seller_profiles ---
    const { data: existingCPF } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('cpf', cpf)
      .maybeSingle()
    if (existingCPF) {
      return jsonResponse({ success: false, error: 'Este CPF já está cadastrado no sistema.' }, 409)
    }

    const { data: existingCNPJ } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('cnpj', cnpj)
      .maybeSingle()
    if (existingCNPJ) {
      return jsonResponse({ success: false, error: 'Este CNPJ já está cadastrado no sistema.' }, 409)
    }

    // --- Checar telefone duplicado ---
    const { data: existingPhone } = await supabase
      .from('users')
      .select('id, is_email_verified')
      .eq('phone', phone)
      .maybeSingle()
    if (existingPhone?.is_email_verified) {
      return jsonResponse({ success: false, error: 'Este telefone já está cadastrado no sistema.' }, 409)
    }

    // --- Step 1: Criar em auth.users ---
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Confirma no Supabase Auth (email real verificado via nosso fluxo)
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
      return jsonResponse({
        success: false,
        error: isDuplicate ? 'Este email já está cadastrado. Faça login ou use outro email.' : msg,
      }, 400)
    }

    if (!authData?.user?.id) {
      return jsonResponse({ success: false, error: 'Usuário não foi criado no sistema de autenticação.' }, 500)
    }

    userId = authData.user.id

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
        brand_name: nomeFantasia,
        tipo_vendedor: 'PESSOA_JURIDICA',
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

    // --- Step 5: INSERT seller_addresses ---
    const enderecoParts = endereco.split(',').map((p: string) => p.trim()).filter(Boolean)
    let streetAddress = endereco
    let addressLine2: string | null = null
    if (enderecoParts.length >= 2) {
      streetAddress = `${enderecoParts[0]}, ${enderecoParts[1]}`
      if (enderecoParts.length > 2) {
        addressLine2 = enderecoParts.slice(2).join(', ').trim() || null
      }
    }

    const formattedCEP = `${cep.substring(0, 5)}-${cep.substring(5)}`
    const center = STATE_CENTERS[estado] || STATE_CENTERS['SP']

    const { error: addressError } = await supabase.from('seller_addresses').insert({
      seller_id: sellerProfileId,
      address_type: 'STORE',
      street_address: streetAddress,
      address_line_2: addressLine2,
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
```

- [ ] **Step 2: Test locally with Supabase CLI**

Run: `cd supabase && supabase functions serve create-seller-user --no-verify-jwt`

Test with curl:
```bash
curl -X POST http://localhost:54321/functions/v1/create-seller-user \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <SUPABASE_ANON_KEY>" \
  -d '{
    "email": "teste-v2@teste.com",
    "password": "SenhaForte123!",
    "fullName": "Teste Vendedor",
    "phone": "11999999999",
    "cpf": "52998224725",
    "birthDate": "15/03/1990",
    "cnpj": "11222333000181",
    "nomeFantasia": "Loja Teste V2",
    "endereco": "Rua Teste, 123, Sala 1",
    "cep": "01310100",
    "cidade": "São Paulo",
    "estado": "SP"
  }'
```

Expected: `{ "success": true, "userId": "..." }` or validation error

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/create-seller-user/index.ts
git commit -m "feat(auth): add create-seller-user Edge Function for atomic seller signup v2"
```

---

## Task 2: Client wrapper `safe-signup-seller-v2.ts` (branch: `fix/orphan-user-prevention-frontend`)

**Files:**
- Create: `src/utils/auth/safe-signup-seller-v2.ts`

**Pre-requisite:** Create and switch to the frontend branch:
```bash
git checkout fix/orphan-user-prevention
git checkout -b fix/orphan-user-prevention-frontend
```

- [ ] **Step 1: Create the client wrapper**

```typescript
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
  endereco: string // "Rua, Número, Complemento"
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
      return {
        success: false,
        error: fnError.message || 'Erro ao criar conta. Tente novamente.',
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
```

- [ ] **Step 2: Commit**

```bash
git add src/utils/auth/safe-signup-seller-v2.ts
git commit -m "feat(auth): add safe-signup-seller-v2 client wrapper"
```

---

## Task 3: CSS Module for V2 page (branch: `fix/orphan-user-prevention-frontend`)

**Files:**
- Copy: `src/pages/auth/seller/signup/styles/SellerSignup.module.css` → `src/pages/auth/seller/signup-v2/styles/SellerSignupV2.module.css`

- [ ] **Step 1: Copy the CSS module**

```bash
mkdir -p src/pages/auth/seller/signup-v2/styles
cp src/pages/auth/seller/signup/styles/SellerSignup.module.css \
   src/pages/auth/seller/signup-v2/styles/SellerSignupV2.module.css
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/auth/seller/signup-v2/styles/SellerSignupV2.module.css
git commit -m "feat(auth): add CSS module for seller signup v2"
```

---

## Task 4: V2 Page `SignupV2Page.tsx` (branch: `fix/orphan-user-prevention-frontend`)

**Files:**
- Create: `src/pages/auth/seller/signup-v2/SignupV2Page.tsx`

This is the largest task. The page replicates the v1 wizard UI but:
- Step 1 is **only local validation** (no auth.signUp — nothing is created)
- Step 2 calls `safeCreateSellerV2()` which does everything atomically
- Step 3 remains the same (Mercado Pago OAuth)

- [ ] **Step 1: Create `SignupV2Page.tsx`**

The file should be based on the v1 `SignupPage.tsx` with these key changes:

1. **Import** `safeCreateSellerV2` instead of `safeCreateUser`
2. **Remove** all `import.meta.env.VITE_ROLLBACK_SECRET` references
3. **Step 1 (`handleStep1`)**: Only validate email format + password strength locally. Do NOT call `supabase.auth.signUp()`. Just advance to step 2.
4. **Step 2 (`handleStep2`)**: Instead of calling `safeCreateUser()` and managing multiple DB steps, build the data object and call `safeCreateSellerV2()`. On success, advance to step 3.
5. **Step 3 (`handleStep3`)**: Keep identical to v1 — checks auth, verifies email, redirects to MP OAuth.
6. **Remove** all `setTimeout` waits for trigger propagation.
7. **Remove** `clearAnyStoredData()` — no sensitive data is stored because we don't do `signUp()` on step 1.
8. **SEO**: `canonical: '/seller/signup-v2'`, `noIndex: true`
9. **Import CSS**: from `./styles/SellerSignupV2.module.css`

Key code for the new `handleStep2`:

```typescript
const handleStep2 = async () => {
  if (!validateCurrentStep()) return

  setIsRegisterLoading(true)
  try {
    // Montar endereço completo: "Rua, Número, Complemento"
    const enderecoPartes = [formData.endereco, formData.numero]
    if (formData.complemento) enderecoPartes.push(formData.complemento)
    const enderecoCompleto = enderecoPartes.join(', ')

    const result = await safeCreateSellerV2({
      email: formData.email,
      password: formData.password,
      fullName: formData.fullName,
      phone: formData.phone,
      cpf: formData.cpfResponsavel,
      birthDate: formData.birthDate,
      cnpj: formData.cnpj,
      nomeFantasia: formData.nomeFantasia,
      inscricaoEstadual: formData.inscricao_estadual_municipal || null,
      instagram: formData.instagram || null,
      endereco: enderecoCompleto,
      cep: formData.cep,
      cidade: formData.cidade,
      estado: formData.estado,
    })

    if (!result.success) {
      showNotification('Erro', result.error || 'Erro ao criar conta.', 'error')
      return
    }

    showNotification('Sucesso', 'Conta criada com sucesso! Verifique seu email.', 'success')
    setCurrentStep(3)
  } catch (error) {
    showNotification('Erro', 'Erro inesperado. Tente novamente.', 'error')
  } finally {
    setIsRegisterLoading(false)
  }
}
```

Key code for the simplified `handleStep1`:

```typescript
const handleStep1 = async () => {
  // Apenas validação local — nada é criado no servidor
  if (!validateCurrentStep()) return
  setCurrentStep(2)
}
```

- [ ] **Step 2: Verify the page renders**

Run: `npm run dev`
Navigate to: `http://localhost:8080/seller/signup-v2`
Expected: The wizard renders with 3 steps, same layout as v1

- [ ] **Step 3: Commit**

```bash
git add src/pages/auth/seller/signup-v2/SignupV2Page.tsx
git commit -m "feat(auth): add SignupV2Page with atomic Edge Function signup"
```

---

## Task 5: Add route (branch: `fix/orphan-user-prevention-frontend`)

**Files:**
- Modify: `src/app/routes/auth.routes.tsx`

- [ ] **Step 1: Add the v2 route**

Add import and route to `auth.routes.tsx`:

```typescript
// At the top, add import:
import SellerSignUpV2 from '@pages/auth/seller/signup-v2/SignupV2Page'

// Inside AuthRoutes, add:
<Route path="/seller/signup-v2" element={<SellerSignUpV2 />} />

// Inside authRoutes, add:
<Route path="/seller/signup-v2" element={<SellerSignUpV2 />} />
```

- [ ] **Step 2: Verify route works**

Run: `npm run dev`
Navigate to: `http://localhost:8080/seller/signup-v2`
Expected: V2 page loads. V1 at `/vender` still works unchanged.

- [ ] **Step 3: Verify build passes**

Run: `npm run build`
Expected: No TypeScript or build errors

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/auth.routes.tsx
git commit -m "feat(auth): add /seller/signup-v2 route"
```

---

## Task 6: Integration test (manual)

No automated tests for this task — the signup flow involves Supabase Edge Functions and real database operations.

- [ ] **Step 1: Test happy path**

1. Navigate to `http://localhost:8080/seller/signup-v2`
2. Fill step 1: email + password
3. Fill step 2: all seller data (nome, CPF, CNPJ, endereço, etc.)
4. Click "Criar Conta"
5. Verify in Supabase dashboard:
   - `auth.users` has the new user
   - `public.users` has the new user with `user_type = 'SELLER'`
   - `seller_profiles` has a record with correct CPF, CNPJ, brand_name
   - `seller_addresses` has a record with correct address
   - `email_confirmations` has a verification token
6. Verify user is logged in automatically
7. Verify step 3 (MP OAuth) works

- [ ] **Step 2: Test error cases**

1. Try signup with email already verified → should get 409 error
2. Try signup with invalid CPF → should get 400 error
3. Try signup with invalid CNPJ → should get 400 error
4. Try signup with duplicate CNPJ → should get 409 error
5. Verify v1 at `/vender` still works (navigate and confirm page loads)

- [ ] **Step 3: Test rollback**

1. Temporarily break the `seller_addresses` insert (e.g., invalid `seller_id`)
2. Attempt signup
3. Verify NO orphan records remain in `auth.users`, `public.users`, or `seller_profiles`
4. Revert the temporary break

---

## Summary

| Task | Branch | Files | Description |
|------|--------|-------|-------------|
| 1 | `fix/orphan-user-prevention` | `supabase/functions/create-seller-user/index.ts` | Edge Function atômica |
| 2 | `fix/orphan-user-prevention-frontend` | `src/utils/auth/safe-signup-seller-v2.ts` | Client wrapper |
| 3 | `fix/orphan-user-prevention-frontend` | CSS module (copy) | Estilos duplicados do v1 |
| 4 | `fix/orphan-user-prevention-frontend` | `src/pages/auth/seller/signup-v2/SignupV2Page.tsx` | Página V2 |
| 5 | `fix/orphan-user-prevention-frontend` | `src/app/routes/auth.routes.tsx` | Rota `/seller/signup-v2` |
| 6 | — | Manual | Teste de integração |
