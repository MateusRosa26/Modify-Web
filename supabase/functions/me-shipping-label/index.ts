// Edge Function: Gerar etiqueta de envio do Melhor Envio (v27)
// v27: chama POST /shipment/print (endpoint correto da doc ME) para obter a URL de impressão
//      /generate apenas gera a etiqueta; a URL vem do /print separado
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('TOKENS_ENCRYPTION_KEY')!;
    const env = Deno.env.get('ME_ENV') || 'sandbox';
    const baseUrl = env === 'production'
      ? 'https://melhorenvio.com.br'
      : 'https://sandbox.melhorenvio.com.br';

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'order_id é obrigatório' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    const { data: shipmentData, error: shipmentError } = await supabase
      .from('order_shipments')
      .select('me_order_id, me_label_url, me_label_id, status')
      .eq('order_id', order_id)
      .single();

    if (shipmentError || !shipmentData?.me_order_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'not_purchased', message: 'Etiqueta não foi comprada ainda.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const meOrderId = shipmentData.me_order_id;
    const cachedUrl = shipmentData.me_label_url;

    // ─── Cache hit ────────────────────────────────────────────────────────────
    if (cachedUrl) {
      console.log('[v27] Cache hit:', cachedUrl.substring(0, 80));
      return new Response(
        JSON.stringify({ success: true, data: { print_url: cachedUrl, source: 'cache' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ─── Sem cache: obter token ───────────────────────────────────────────────
    console.log('[v27] Cache miss — chamando /print para', meOrderId);

    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });
    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      return new Response(
        JSON.stringify({ success: false, error: 'token_missing', message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    // ─── POST /shipment/print → retorna {"url": "https://...imprimir/[code]"} ─
    // mode "public" = URL acessível diretamente no iframe sem login no ME
    const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printText = await printResp.text();
    let printData: Record<string, unknown> | null = null;
    try { printData = JSON.parse(printText); } catch { printData = null; }
    console.log('[v27] /print status:', printResp.status, JSON.stringify(printData).substring(0, 300));

    const printUrl = printData?.url as string | undefined;
    if (printUrl && typeof printUrl === 'string') {
      await supabase.from('order_shipments')
        .update({ me_label_url: printUrl, updated_at: new Date().toISOString() })
        .eq('order_id', order_id);
      console.log('[v27] URL obtida do /print e salva:', printUrl);
      return new Response(
        JSON.stringify({ success: true, data: { print_url: printUrl, source: 'print' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // /print falhou — etiqueta pode não ter sido gerada ainda
    console.warn('[v27] /print não retornou URL. Resposta:', JSON.stringify(printData).substring(0, 300));
    return new Response(
      JSON.stringify({
        success: false,
        error: 'print_failed',
        message: 'Não foi possível obter a URL de impressão. Verifique se a etiqueta foi gerada no Melhor Envio.',
        debug: printData,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (e) {
    console.error('[v27] ERRO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
