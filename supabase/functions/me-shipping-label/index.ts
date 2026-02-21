// Edge Function: Gerar etiqueta de envio do Melhor Envio (v17)
// Fluxo: POST /generate → GET /print (bytes via API com Bearer) → upload Storage → retorna URL Storage
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Verifica magic bytes do PDF (%PDF)
function isPDF(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const b = new Uint8Array(buffer, 0, 4);
  return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
}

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
    const debug: Record<string, unknown> = { env, baseUrl };

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'order_id é obrigatório' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Buscar dados do envio no banco
    const { data: shipmentData, error: shipmentError } = await supabase
      .from('order_shipments')
      .select('me_order_id, me_label_url, status')
      .eq('order_id', order_id)
      .single();

    if (shipmentError || !shipmentData?.me_order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'Etiqueta não foi comprada ainda.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    const meOrderId = shipmentData.me_order_id;
    debug.meOrderId = meOrderId;

    // Cache: retorna se já tiver URL do Storage salva
    const cachedUrl = shipmentData.me_label_url;
    if (cachedUrl && cachedUrl.includes('supabase')) {
      console.log('[v17] Cache hit:', cachedUrl);
      return new Response(
        JSON.stringify({ success: true, data: { print_url: cachedUrl, source: 'cache' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Buscar token do Melhor Envio
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      return new Response(
        JSON.stringify({ success: false, message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Passo 1: POST /generate — processa o label no ME
    // ─────────────────────────────────────────────────────────────────────────
    try {
      const genResp = await fetch(`${baseUrl}/api/v2/me/shipment/generate`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const genText = await genResp.text();
      console.log('[v17] generate status:', genResp.status, 'body:', genText.substring(0, 500));
      let genData: unknown = null;
      try { genData = JSON.parse(genText); } catch { /* ok */ }
      debug.generate = { status: genResp.status, body: genData ?? genText.substring(0, 500) };
    } catch (e) {
      console.error('[v17] Erro em generate:', e);
      debug.generate_error = String(e);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Passo 2: GET /print — baixa o PDF via API (Bearer token, server-side)
    // Não depende de login do usuário no ME.
    // ─────────────────────────────────────────────────────────────────────────
    let pdfBytes: ArrayBuffer | null = null;
    let printFinalUrl: string | null = null;

    try {
      const printResp = await fetch(
        `${baseUrl}/api/v2/me/shipment/print?orders[]=${meOrderId}`,
        { headers: { ...meHeaders, 'Accept': 'application/pdf, application/octet-stream, */*' }, redirect: 'follow' }
      );

      const ct = printResp.headers.get('Content-Type') || '';
      const bodyBytes = await printResp.arrayBuffer();
      printFinalUrl = printResp.url;

      console.log('[v17] print status:', printResp.status, 'ct:', ct, 'url:', printResp.url, 'bytes:', bodyBytes.byteLength, 'isPDF:', isPDF(bodyBytes));
      debug.print = {
        status: printResp.status,
        content_type: ct,
        final_url: printResp.url,
        bytes: bodyBytes.byteLength,
        is_pdf: isPDF(bodyBytes),
        first_bytes: Array.from(new Uint8Array(bodyBytes.slice(0, 8))).map(b => b.toString(16)).join(' '),
      };

      if (isPDF(bodyBytes)) {
        pdfBytes = bodyBytes;
      }
    } catch (e) {
      console.error('[v17] Erro em print:', e);
      debug.print_error = String(e);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Passo 3: Se temos PDF real → upload para Storage → URL para iframe
    // ─────────────────────────────────────────────────────────────────────────
    if (pdfBytes) {
      const fileName = `etiqueta-${order_id}-${Date.now()}.pdf`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('Etiquetas-ME')
        .upload(fileName, pdfBytes, { contentType: 'application/pdf', upsert: true });

      debug.storage = { fileName, error: uploadError?.message ?? null };
      console.log('[v17] storage upload:', uploadError ? 'ERRO: ' + uploadError.message : 'OK → ' + fileName);

      if (!uploadError && uploadData) {
        const { data: { publicUrl } } = supabase.storage.from('Etiquetas-ME').getPublicUrl(fileName);
        // Salvar no banco para cache
        await supabase.from('order_shipments')
          .update({ me_label_url: publicUrl, updated_at: new Date().toISOString() })
          .eq('order_id', order_id);
        console.log('[v17] Sucesso via Storage:', publicUrl);
        return new Response(
          JSON.stringify({ success: true, data: { print_url: publicUrl }, debug }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Fallback: tenta redirect manual para capturar URL direta do /print
    // ─────────────────────────────────────────────────────────────────────────
    let fallbackUrl: string | null = null;
    try {
      const printManual = await fetch(
        `${baseUrl}/api/v2/me/shipment/print?orders[]=${meOrderId}`,
        { headers: { ...meHeaders, 'Accept': 'application/pdf' }, redirect: 'manual' }
      );
      const location = printManual.headers.get('Location') || printManual.headers.get('location');
      const bodyPreview = await printManual.text().catch(() => '');
      console.log('[v17] print manual status:', printManual.status, 'Location:', location, 'body:', bodyPreview.substring(0, 200));
      debug.print_manual = { status: printManual.status, location, body_preview: bodyPreview.substring(0, 200) };

      if (location && location.startsWith('http')) {
        fallbackUrl = location;
      }
    } catch (e) {
      debug.print_manual_error = String(e);
    }

    if (fallbackUrl) {
      await supabase.from('order_shipments')
        .update({ me_label_url: fallbackUrl, updated_at: new Date().toISOString() })
        .eq('order_id', order_id);
      console.log('[v17] Fallback URL:', fallbackUrl);
      return new Response(
        JSON.stringify({ success: true, data: { print_url: fallbackUrl }, debug }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Sem resultado
    console.log('[v17] Nenhuma URL encontrada. Debug:', JSON.stringify(debug));
    return new Response(
      JSON.stringify({
        success: false,
        error: 'label_url_not_found',
        message: 'Não foi possível obter a etiqueta via API. Acesse o Melhor Envio para baixar manualmente.',
        debug,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (e) {
    console.error('[v17] ERRO CRÍTICO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
