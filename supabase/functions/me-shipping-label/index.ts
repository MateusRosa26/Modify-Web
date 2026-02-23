// Edge Function: Gerar etiqueta de envio do Melhor Envio (v29)
// v29: usa GET /api/v2/me/imprimir/pdf/{me_order_id} para obter o PDF binário
//      diretamente da API (com auth), sem depender da URL pública que retorna HTML
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** Converte ArrayBuffer em base64 sem estourar a pilha em PDFs grandes */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const CHUNK = 0x8000; // 32KB por vez
  let result = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    result += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(result);
}

/**
 * GET /api/v2/me/imprimir/pdf/{me_order_id}
 * Retorna o binário do PDF diretamente, ou JSON com URL do S3.
 * Ambos os casos são tratados.
 */
async function fetchLabelPdfAsBase64(
  baseUrl: string,
  meOrderId: string,
  meHeaders: Record<string, string>
): Promise<string | null> {
  try {
    const resp = await fetch(`${baseUrl}/api/v2/me/imprimir/pdf/${meOrderId}`, {
      method: 'GET',
      headers: meHeaders,
    });

    console.log('[v29] GET /imprimir/pdf status:', resp.status, 'content-type:', resp.headers.get('content-type'));

    if (!resp.ok) {
      console.warn('[v29] /imprimir/pdf retornou erro:', resp.status);
      return null;
    }

    const contentType = resp.headers.get('content-type') ?? '';

    // Caso 1: resposta é o PDF binário diretamente
    if (contentType.includes('application/pdf') || contentType.includes('octet-stream')) {
      const buffer = await resp.arrayBuffer();
      console.log('[v29] PDF binário obtido diretamente. Tamanho:', buffer.byteLength, 'bytes');
      return arrayBufferToBase64(buffer);
    }

    // Caso 2: resposta é JSON com URL do S3 (comportamento documentado)
    const bodyText = await resp.text();
    let bodyJson: Record<string, unknown> | null = null;
    try { bodyJson = JSON.parse(bodyText); } catch { /* não é JSON */ }

    const s3Url = bodyJson?.url as string | undefined;
    if (s3Url && typeof s3Url === 'string') {
      console.log('[v29] URL S3 recebida, buscando binário:', s3Url.substring(0, 80));
      const s3Resp = await fetch(s3Url);
      if (s3Resp.ok) {
        const buffer = await s3Resp.arrayBuffer();
        console.log('[v29] PDF binário obtido do S3. Tamanho:', buffer.byteLength, 'bytes');
        return arrayBufferToBase64(buffer);
      }
      console.warn('[v29] Fetch S3 falhou:', s3Resp.status);
    }

    console.warn('[v29] /imprimir/pdf resposta inesperada:', bodyText.substring(0, 200));
    return null;
  } catch (err) {
    console.warn('[v29] Erro ao buscar PDF:', err);
    return null;
  }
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

    // ─── Token (necessário para o GET /imprimir/pdf em todos os casos) ────────
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      // Sem token: se tiver URL em cache, retorna ela como fallback
      if (cachedUrl) {
        console.warn('[v29] Token ausente — retornando URL cached como fallback');
        return new Response(
          JSON.stringify({ success: true, data: { print_url: cachedUrl, source: 'cache_no_token' } }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: false, error: 'token_missing', message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders: Record<string, string> = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json, application/pdf, */*',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    // ─── Tentativa 1: GET /imprimir/pdf/{me_order_id} → binário do PDF ────────
    console.log('[v29] Buscando PDF binário para meOrderId:', meOrderId);
    const pdfBase64 = await fetchLabelPdfAsBase64(baseUrl, meOrderId, meHeaders);

    if (pdfBase64) {
      // Se ainda não temos a URL pública em cache, obtê-la em paralelo para fallback futuro
      if (!cachedUrl) {
        try {
          const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
            method: 'POST',
            headers: meHeaders,
            body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
          });
          const printText = await printResp.text();
          let printData: Record<string, unknown> | null = null;
          try { printData = JSON.parse(printText); } catch { printData = null; }
          const printUrl = printData?.url as string | undefined;
          if (printUrl) {
            await supabase.from('order_shipments')
              .update({ me_label_url: printUrl, updated_at: new Date().toISOString() })
              .eq('order_id', order_id);
            console.log('[v29] URL pública salva no cache:', printUrl);
          }
        } catch { /* ignorar falha no cache da URL */ }
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            pdf_base64: pdfBase64,
            print_url: cachedUrl || null,
            source: 'imprimir_pdf',
          },
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ─── Tentativa 2: fallback para URL cached ou /print mode:public ──────────
    console.warn('[v29] /imprimir/pdf falhou — tentando mode:public como fallback');

    if (cachedUrl) {
      console.log('[v29] Retornando URL cached como fallback:', cachedUrl.substring(0, 80));
      return new Response(
        JSON.stringify({ success: true, data: { print_url: cachedUrl, source: 'cache_fallback' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printText = await printResp.text();
    let printData: Record<string, unknown> | null = null;
    try { printData = JSON.parse(printText); } catch { printData = null; }
    console.log('[v29] /print fallback status:', printResp.status, JSON.stringify(printData).substring(0, 200));

    const printUrl = printData?.url as string | undefined;
    if (printUrl) {
      await supabase.from('order_shipments')
        .update({ me_label_url: printUrl, updated_at: new Date().toISOString() })
        .eq('order_id', order_id);
      return new Response(
        JSON.stringify({ success: true, data: { print_url: printUrl, source: 'print_fallback' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: 'all_methods_failed',
        message: 'Não foi possível obter a etiqueta. Verifique o painel do Melhor Envio.',
        debug: printData,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (e) {
    console.error('[v29] ERRO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
