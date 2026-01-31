/**
 * Cadastro atômico de comprador: cria auth user, public.users, addresses,
 * email_confirmations e envia email. Se qualquer passo falhar, desfaz tudo (email liberado).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function rollback(supabase: ReturnType<typeof createClient>, userId: string) {
  const { error: delConfirm } = await supabase.from('email_confirmations').delete().eq('user_id', userId);
  if (delConfirm) console.error('[signup-user] rollback: email_confirmations', delConfirm.message);
  const { error: delAddr } = await supabase.from('addresses').delete().eq('user_id', userId);
  if (delAddr) console.error('[signup-user] rollback: addresses', delAddr.message);
  const { error: delUser } = await supabase.from('users').delete().eq('id', userId);
  if (delUser) console.error('[signup-user] rollback: users', delUser.message);

  let { error: authDel } = await supabase.auth.admin.deleteUser(userId);
  if (authDel) {
    console.error('[signup-user] rollback: auth.admin.deleteUser falhou:', authDel.message);
    await new Promise((r) => setTimeout(r, 1000));
    const retry = await supabase.auth.admin.deleteUser(userId);
    if (retry.error) console.error('[signup-user] rollback: auth.admin.deleteUser retry falhou:', retry.error.message);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let userId: string | null = null;
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ success: false, error: 'Configuração inválida' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const body = await req.json() as {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      birthDate: string;
      phone: string;
      cpf: string;
      gender?: string | null;
      instagram_handle?: string | null;
      address: string;
      number: string;
      complement?: string | null;
      city: string;
      state: string;
      cep: string;
      verificationToken: string;
      verificationCode: string;
      verificationEmail: { subject: string; html: string; text: string };
    };

    const {
      email,
      password,
      firstName,
      lastName,
      birthDate,
      phone,
      cpf,
      gender,
      instagram_handle,
      address,
      number,
      complement,
      city,
      state,
      cep,
      verificationToken,
      verificationCode,
      verificationEmail,
    } = body;

    if (!email || !password || !firstName || !lastName || !birthDate || !phone || !cpf || !address || !number || !city || !state || !cep || !verificationToken || !verificationEmail?.subject) {
      return new Response(
        JSON.stringify({ success: false, error: 'Dados obrigatórios faltando' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Criar usuário no Auth (Admin) — fluxo atômico: se qualquer passo falhar, rollback desfaz tudo
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        birth_date: birthDate,
        phone,
        cpf,
      },
    });

    if (authError) {
      const rawMsg = authError.message || 'Erro ao criar conta.';
      const msg = rawMsg.toLowerCase();
      // Só mostrar "email já cadastrado" quando o Auth indicar claramente duplicata de usuário/email
      const isDuplicateEmail =
        (msg.includes('email') && (msg.includes('already') || msg.includes('registered'))) ||
        (msg.includes('user') && msg.includes('already') && (msg.includes('registered') || msg.includes('exists')));
      if (isDuplicateEmail) {
        return new Response(
          JSON.stringify({ success: false, error: 'Este email já está cadastrado. Faça login ou use outro email.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      console.error('[signup-user] Auth createUser error:', rawMsg, authError.status);
      return new Response(
        JSON.stringify({ success: false, error: rawMsg }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!authData.user?.id) {
      return new Response(
        JSON.stringify({ success: false, error: 'Usuário não foi criado' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    userId = authData.user.id;

    // 2. Inserir public.users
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
      gender: gender || null,
      instagram_handle: instagram_handle?.trim() || null,
      is_verified: false,
      is_email_verified: false,
      is_active: true,
    });

    if (usersError) {
      await rollback(supabase, userId);
      const msg = usersError.code === '23505' ? 'Este email já está cadastrado. Faça login ou use outro email.' : (usersError.message || 'Erro ao criar perfil.');
      return new Response(
        JSON.stringify({ success: false, error: msg }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Inserir endereço
    const streetAddress = `${address}, ${number}`;
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const { error: addressError } = await supabase.from('addresses').insert({
      user_id: userId,
      address_type: 'HOME',
      street_address: streetAddress,
      address_line_2: complement || null,
      city,
      state,
      postal_code: cep.replace(/\D/g, ''),
      country: 'Brasil',
      is_default: true,
      is_active: true,
    });

    if (addressError) {
      await rollback(supabase, userId);
      return new Response(
        JSON.stringify({ success: false, error: `Erro ao salvar endereço: ${addressError.message}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Inserir email_confirmations
    const { error: confirmError } = await supabase.from('email_confirmations').insert({
      user_id: userId,
      email,
      confirmation_token: verificationToken,
      verification_code: verificationCode || null,
      expires_at: expiresAt.toISOString(),
      is_used: false,
    });

    if (confirmError) {
      await rollback(supabase, userId);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao salvar verificação de email.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Enviar email (invocar send-email com conteúdo já montado pelo frontend)
    const sendEmailRes = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        to: email,
        subject: verificationEmail.subject,
        html: verificationEmail.html,
        text: verificationEmail.text,
      }),
    });

    if (!sendEmailRes.ok) {
      console.warn('Envio de email falhou (cadastro concluído):', await sendEmailRes.text());
      // Não faz rollback se só o email falhou; usuário pode pedir reenvio na página de verificação
    }

    return new Response(
      JSON.stringify({ success: true, userId }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error(err);
    if (userId) {
      await rollback(supabase, userId);
    }
    return new Response(
      JSON.stringify({ success: false, error: err instanceof Error ? err.message : 'Erro interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
