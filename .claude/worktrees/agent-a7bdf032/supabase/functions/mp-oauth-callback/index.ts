// /supabase/functions/mp-oauth-callback/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
const MP_TOKEN_URL = 'https://api.mercadopago.com/oauth/token';
serve(async (req)=>{
  try {
    // 1. Validar método HTTP (GET para redirect do MP, POST para testes)
    if (req.method !== 'GET' && req.method !== 'POST') {
      return new Response('Method not allowed', {
        status: 405
      });
    }
    // 2. Log da requisição para debug
    console.log('OAuth callback received:', {
      method: req.method,
      url: req.url,
      headers: Object.fromEntries(req.headers.entries())
    });
    // 3. Extrair parâmetros (suporta GET e POST)
    const url = new URL(req.url);
    const qs = Object.fromEntries(url.searchParams.entries());
    const body = req.method === 'POST' ? await req.json().catch(()=>({})) : {};
    const code = qs.code ?? body.code;
    const stateRaw = qs.state ?? body.state;
    console.log('Extracted parameters:', {
      code: code ? 'present' : 'missing',
      state: stateRaw ? 'present' : 'missing',
      queryParams: qs
    });
    // 4. Validar parâmetros obrigatórios
    if (!code || !stateRaw) {
      console.error('Missing code or state:', {
        code: !!code,
        state: !!stateRaw
      });
      return redirectToApp(); // { error: 'missing_params' }
    }
    // 5. Decodificar e validar state
    let seller_id;
    let returnTo;
    try {
      const stateData = JSON.parse(atob(stateRaw));
      seller_id = stateData.seller_id;
      if (!seller_id) {
        throw new Error('seller_id not found in state');
      }
      returnTo = stateData.returnTo;
    } catch (error) {
      console.error('Invalid state:', error);
      return redirectToApp(); // { error: 'invalid_state' }
    }
    // 6. Buscar variáveis de ambiente
    const clientId = Deno.env.get('MP_APP_ID');
    const clientSecret = Deno.env.get('MP_CLIENT_SECRET');
    const redirectUri = Deno.env.get('MP_OAUTH_CALLBACK_URI'); // URL desta Edge Function (callback do OAuth)
    const encKey = Deno.env.get('TOKENS_ENCRYPTION_KEY');
    if (!clientId || !clientSecret || !redirectUri || !encKey) {
      console.error('Missing environment variables');
      return new Response(JSON.stringify({
        error: 'Server misconfigured'
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json'
        }
      });
    }
    // 7. Trocar authorization_code por tokens no Mercado Pago
    console.log('Exchanging code for tokens...', {
      seller_id
    });
    const tokenRes = await fetch(MP_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        redirect_uri: redirectUri
      }).toString()
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error('MP token exchange failed:', {
        status: tokenRes.status,
        error: tokenJson
      });
      return redirectToApp(returnTo); // { uri: returnTo, error: `mp_token_error&status=${tokenRes.status}` }
    }
    console.log('tokenJson:', tokenJson);
    // 8. Extrair dados da resposta
    const { access_token, refresh_token, user_id, public_key, expires_in// Tempo de expiração em segundos (normalmente 6 meses = 15552000)
     } = tokenJson;
    if (!access_token || !refresh_token || !user_id) {
      console.error('Incomplete token response:', Object.keys(tokenJson));
      return redirectToApp(returnTo); // { uri: returnTo, error: 'incomplete_token_response' }
    }
    // 9. Calcular data de expiração (com margem de segurança de 1 minuto)
    const token_expires_at = new Date(Date.now() + (expires_in - 60) * 1000).toISOString();
    console.log('Token exchange successful:', {
      seller_id,
      mp_user_id: user_id,
      expires_at: token_expires_at
    });
    // 10. Criar cliente Supabase com SERVICE ROLE (necessário para função de criptografia)
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    // 11. Salvar tokens criptografados no banco via função SQL
    const { data, error } = await supabaseAdmin.rpc('save_mp_tokens', {
      p_seller_id: seller_id,
      p_mp_user_id: String(user_id),
      p_access_token: access_token,
      p_refresh_token: refresh_token,
      p_mp_public_key: public_key,
      p_token_expires_at: token_expires_at,
      p_key: encKey
    });
    if (error) {
      console.error('Error saving tokens to database:', error);
      return redirectToApp(returnTo); // { uri: returnTo, error: `db_error&details=${encodeURIComponent(error.message)}` }
    }
    console.log('Tokens saved successfully:', {
      credential_id: data
    });

    // 12. Atualizar mp_connected na tabela users
    // Buscar user_id a partir do seller_id
    const { data: sellerProfile, error: sellerError } = await supabaseAdmin
      .from('seller_profiles')
      .select('user_id')
      .eq('id', seller_id)
      .single();

    if (sellerError || !sellerProfile?.user_id) {
      console.error('Error fetching seller profile for mp_connected update:', sellerError);
      // Tokens já foram salvos — não bloquear o redirect por causa disso
    } else {
      const { error: updateError } = await supabaseAdmin
        .from('users')
        .update({
          mp_connected: true,
          updated_at: new Date().toISOString()
        })
        .eq('id', sellerProfile.user_id);

      if (updateError) {
        console.error('Error updating mp_connected:', updateError);
      } else {
        console.log('mp_connected updated to true for user:', sellerProfile.user_id);
      }
    }

    // 13. Redirecionar de volta ao app com sucesso
    return redirectToApp(returnTo);
  } catch (error) {
    console.error('Unexpected error in mp-oauth-callback:', error);
    return redirectToApp(); // { error: `unexpected&message=${encodeURIComponent(error.message)}` }
  }
});
/**
 * Helper: Redireciona de volta ao app React Native via deep link
 */ function redirectToApp(uri) {
  const appDeepLink = uri ?? Deno.env.get('APP_OAUTH_REDIRECT') ?? 'modify://oauth/mp';
  const finalUrl = `${appDeepLink}`;
  console.log('Redirecting to app:', finalUrl);
  return Response.redirect(finalUrl, 302);
}
