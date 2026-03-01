import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Configurar origens permitidas para CORS
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://localhost:8000',
  'https://app.modifybr.com',
  'https://modifybr.com',
  'https://www.modifybr.com.br',
];

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some((allowed) => origin.startsWith(allowed));
}

function getCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  return headers;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(origin),
    });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Method not allowed',
        }),
        {
          status: 405,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error('Erro ao fazer parse do JSON:', parseError);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid JSON in request body',
        }),
        {
          status: 400,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const { token } = body;

    if (!token) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Missing required field: token',
        }),
        {
          status: 400,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: confirmations, error: fetchError } = await supabase
      .from('email_confirmations')
      .select('id, user_id, email, confirmation_token, expires_at, is_used')
      .eq('confirmation_token', token)
      .eq('is_used', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1);

    if (fetchError) {
      console.error('Erro ao buscar confirmação:', fetchError);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Erro ao verificar token',
        }),
        {
          status: 500,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    if (!confirmations || confirmations.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Token inválido ou expirado',
        }),
        {
          status: 404,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const confirmation = confirmations[0];

    const { error: updateError } = await supabase
      .from('email_confirmations')
      .update({
        is_used: true,
        confirmed_at: new Date().toISOString(),
      })
      .eq('id', confirmation.id);

    if (updateError) {
      console.error('Erro ao atualizar confirmação:', updateError);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Erro ao confirmar token',
        }),
        {
          status: 500,
          headers: {
            ...getCorsHeaders(origin),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    if (confirmation.user_id) {
      const now = new Date().toISOString();
      const { error: userUpdateError } = await supabase
        .from('users')
        .update({
          is_email_verified: true,
          updated_at: now,
          email_verified_at: now,
        })
        .eq('id', confirmation.user_id);

      if (userUpdateError) {
        console.error('Erro ao atualizar user:', userUpdateError);
      }

      try {
        await supabase.auth.admin.updateUserById(confirmation.user_id, {
          email_confirm: true,
        });
      } catch (authError) {
        console.error('Erro ao atualizar auth.users:', authError);
      }

      // S3: Enviar welcome ao seller se for o caso (não bloqueia a resposta)
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-welcome-seller`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ user_id: confirmation.user_id }),
        });
      } catch (welcomeErr) {
        console.warn('Aviso: send-welcome-seller falhou:', welcomeErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Email verificado com sucesso',
      }),
      {
        status: 200,
        headers: {
          ...getCorsHeaders(origin),
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('❌ Erro geral na Edge Function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      }),
      {
        status: 500,
        headers: {
          ...getCorsHeaders(origin),
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
