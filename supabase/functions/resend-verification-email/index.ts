import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://localhost:8000',
  'https://app.modifybr.com',
  'https://modifybr.com',
  'https://www.modifybr.com',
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

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(origin),
    });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ success: false, error: 'Method not allowed' }),
        { status: 405, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON in request body' }),
        { status: 400, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const { email } = body;

    if (!email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required field: email' }),
        { status: 400, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, email, is_email_verified, user_type')
      .eq('email', email)
      .single();

    if (userError || !userData) {
      return new Response(
        JSON.stringify({ success: false, error: 'Usuário não encontrado' }),
        { status: 404, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    if (userData.is_email_verified) {
      return new Response(
        JSON.stringify({ success: false, error: 'Email já está verificado' }),
        { status: 400, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    await supabase
      .from('email_confirmations')
      .update({ is_used: true })
      .eq('email', email)
      .eq('is_used', false);

    const tokenData = `${userData.id}-${Date.now()}`;
    const token = btoa(tokenData).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    const { error: confirmationError } = await supabase.from('email_confirmations').insert({
      user_id: userData.id,
      email: email,
      confirmation_token: token,
      verification_code: verificationCode,
      expires_at: expiresAt.toISOString(),
      is_used: false,
    });

    if (confirmationError) {
      console.error('Erro ao salvar confirmação:', confirmationError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao gerar código de verificação' }),
        { status: 500, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const appUrl = Deno.env.get('APP_URL') || Deno.env.get('VITE_APP_URL') || 'https://www.modifybr.com.br';
    const verifyPath = userData.user_type === 'SELLER' ? '/seller/verify-email' : '/user/verify-email';
    const verifyUrl = `${appUrl}${verifyPath}?token=${token}`;
    const year = new Date().getFullYear();
    const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('');

    const emailSubject = 'Confirme seu email para começar — Modify';
    const emailHtml = `<!DOCTYPE html>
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
    Seu código: ${verificationCode}. Expira em 10 minutos.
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
                  <a href="${verifyUrl}" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">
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
                        <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${verificationCode}</div>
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
          <a href="${appUrl}/minha-conta/pedidos" style="color:#737373;font-size:11px;text-decoration:none;">Minha conta</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}/minha-conta/suporte" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
    const emailText = `Verifique seu email — Modify\n\nOlá!\n\nPara confirmar seu cadastro no Modify, acesse o link abaixo ou use o código de verificação.\n\nLink de verificação:\n${verifyUrl}\n\nCódigo de verificação: ${verificationCode}\n\nEste link e código expiram em 10 minutos.\n\nSe você não criou uma conta no Modify, ignore este email.\n\n---\nModify — modifybr.com.br`;

    const sendEmailRes = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: email,
        subject: emailSubject,
        html: emailHtml,
        text: emailText,
      }),
    });

    if (!sendEmailRes.ok) {
      const errText = await sendEmailRes.text();
      console.error('Erro ao enviar email:', sendEmailRes.status, errText);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email de verificação' }),
        { status: 500, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Email de verificação reenviado com sucesso' }),
      { status: 200, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('❌ Erro geral na Edge Function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      }),
      { status: 500, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
    );
  }
});
