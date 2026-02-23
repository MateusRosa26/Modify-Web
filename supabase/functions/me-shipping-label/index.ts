// Edge Function: Gerar etiqueta de envio do Melhor Envio (v31)
// v31: chama /generate antes do download para garantir que a etiqueta existe/está atualizada
//      trata JSON aninhado (data.url, array[0].url, etc.)
//      retorna debug completo (status + content-type + body) para diagnóstico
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
 * Extrai a URL de PDF a partir de uma resposta JSON do ME
 * Trata estruturas: { url }, { data: { url } }, [{ url }]
 */
function extractUrlFromJson(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const obj = json as Record<string, unknown>;
  if (typeof obj.url === 'string' && obj.url.length > 0) return obj.url;
  if (typeof obj.pdf_url === 'string' && obj.pdf_url.length > 0) return obj.pdf_url;
  // aninhado em data
  if (obj.data && typeof obj.data === 'object') {
    const inner = obj.data as Record<string, unknown>;
    if (typeof inner.url === 'string' && inner.url.length > 0) return inner.url;
    if (typeof inner.pdf_url === 'string' && inner.pdf_url.length > 0) return inner.pdf_url;
  }
  // array
  if (Array.isArray(json) && json.length > 0) {
    return extractUrlFromJson(json[0]);
  }
  return null;
}

interface TryFetchResult {
  base64: string | null;
  status: number | null;
  contentType: string | null;
  debugBody: string;
}

/**
 * GET /api/v2/me/imprimir/pdf/{id}
 * Tenta obter o PDF binário ou uma URL S3/CDN que sirva o PDF.
 */
async function tryFetchPdf(
  url: string,
  headers: Record<string, string>
): Promise<TryFetchResult> {
  const result: TryFetchResult = { base64: null, status: null, contentType: null, debugBody: '' };
  try {
    const resp = await fetch(url, { method: 'GET', headers });
    result.status = resp.status;
    result.contentType = resp.headers.get('content-type') ?? '';

    console.log(`[v31] GET ${url.split('?')[0]} → status=${resp.status} content-type=${result.contentType}`);

    if (!resp.ok) {
      const bodyText = await resp.text();
      result.debugBody = bodyText.substring(0, 300);
      console.warn(`[v31] Resposta não-OK: ${result.debugBody}`);
      return result;
    }

    const ct = result.contentType;

    // Caso 1: PDF binário direto
    if (ct.includes('application/pdf') || ct.includes('octet-stream')) {
      const buffer = await resp.arrayBuffer();
      console.log(`[v31] PDF binário obtido! Tamanho: ${buffer.byteLength} bytes`);
      result.base64 = arrayBufferToBase64(buffer);
      return result;
    }

    // Caso 2: JSON (pode conter URL do S3/CDN apontando para PDF)
    const bodyText = await resp.text();
    result.debugBody = bodyText.substring(0, 400);
    console.log(`[v31] Resposta texto (${ct}): ${result.debugBody}`);

    let bodyJson: unknown = null;
    try { bodyJson = JSON.parse(bodyText); } catch { /* não é JSON */ }

    const pdfUrl = extractUrlFromJson(bodyJson);
    if (pdfUrl) {
      console.log(`[v31] URL extraída do JSON: ${pdfUrl.substring(0, 100)}`);
      const pdfResp = await fetch(pdfUrl);
      if (pdfResp.ok) {
        const pdfCt = pdfResp.headers.get('content-type') ?? '';
        if (pdfCt.includes('application/pdf') || pdfCt.includes('octet-stream')) {
          const buffer = await pdfResp.arrayBuffer();
          console.log(`[v31] PDF obtido da URL JSON! Tamanho: ${buffer.byteLength} bytes`);
          result.base64 = arrayBufferToBase64(buffer);
          return result;
        }
        // URL existe mas não é PDF — logar e continuar
        const fallbackCt = pdfCt;
        const fallbackText = (await pdfResp.text()).substring(0, 200);
        console.warn(`[v31] URL JSON não retornou PDF: ${fallbackCt} | ${fallbackText}`);
        result.debugBody += ` | url-fetch: ${fallbackCt} | ${fallbackText}`;
      } else {
        console.warn(`[v31] Fetch da URL JSON falhou: ${pdfResp.status}`);
      }
    }
  } catch (err) {
    result.debugBody = String(err);
    console.warn(`[v31] Erro no fetch:`, err);
  }
  return result;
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

    console.log(`[v31] Ambiente: ${env} | baseUrl: ${baseUrl}`);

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

    // Extrair short code do cachedUrl: https://melhorenvio.com.br/imprimir/FikqeG5NSAA2 → FikqeG5NSAA2
    const shortCode = cachedUrl ? cachedUrl.split('/imprimir/').pop()?.split('?')[0] ?? null : null;

    console.log(`[v31] meOrderId=${meOrderId} | shortCode=${shortCode} | cachedUrl=${cachedUrl?.substring(0, 80)}`);

    // ─── Token ────────────────────────────────────────────────────────────────
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      if (cachedUrl) {
        console.warn('[v31] Token ausente — retornando URL cached como fallback');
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

    // ─── Passo 1: /generate (garante que a etiqueta está gerada/renovada) ────
    try {
      const genResp = await fetch(`${baseUrl}/api/v2/me/shipment/generate`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const genText = await genResp.text();
      console.log(`[v31] /generate → status=${genResp.status} body=${genText.substring(0, 200)}`);

      // Se /generate retornou uma URL de impressão atualizada, capturar e salvar
      try {
        const genJson = JSON.parse(genText);
        const freshUrl = extractUrlFromJson(genJson);
        if (freshUrl && freshUrl !== cachedUrl) {
          console.log(`[v31] /generate retornou nova URL: ${freshUrl.substring(0, 80)}`);
          await supabase.from('order_shipments')
            .update({ me_label_url: freshUrl, updated_at: new Date().toISOString() })
            .eq('order_id', order_id);
        }
      } catch { /* ignorar */ }
    } catch (e) {
      console.warn('[v31] /generate erro (não crítico):', String(e));
    }

    // ─── Passo 2: GET /imprimir/pdf/{meOrderId} ───────────────────────────────
    const debugResults: Array<{ id: string; status: number | null; ct: string | null; body: string }> = [];

    console.log(`[v31] Tentando /imprimir/pdf/${meOrderId}`);
    const r1 = await tryFetchPdf(`${baseUrl}/api/v2/me/imprimir/pdf/${meOrderId}`, meHeaders);
    debugResults.push({ id: meOrderId, status: r1.status, ct: r1.contentType, body: r1.debugBody });

    if (r1.base64) {
      await cacheNewPrintUrl(supabase, baseUrl, meHeaders, meOrderId, order_id, cachedUrl);
      return Response.json({ success: true, data: { pdf_base64: r1.base64, print_url: cachedUrl || null, source: 'imprimir_pdf_uuid' } }, { headers: corsHeaders });
    }

    // ─── Passo 3: GET /imprimir/pdf/{shortCode} (se diferente do UUID) ────────
    if (shortCode && shortCode !== meOrderId) {
      console.log(`[v31] Tentando /imprimir/pdf/${shortCode}`);
      const r2 = await tryFetchPdf(`${baseUrl}/api/v2/me/imprimir/pdf/${shortCode}`, meHeaders);
      debugResults.push({ id: shortCode, status: r2.status, ct: r2.contentType, body: r2.debugBody });

      if (r2.base64) {
        return Response.json({ success: true, data: { pdf_base64: r2.base64, print_url: cachedUrl || null, source: 'imprimir_pdf_shortcode' } }, { headers: corsHeaders });
      }
    }

    // ─── Passo 4: POST /shipment/print sem mode (retorna URL diferente da pública) ──
    try {
      console.log('[v31] Tentando /shipment/print sem mode...');
      const printPrivResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const printPrivText = await printPrivResp.text();
      console.log(`[v31] /print (sem mode) → status=${printPrivResp.status} body=${printPrivText.substring(0, 200)}`);

      let printPrivJson: unknown = null;
      try { printPrivJson = JSON.parse(printPrivText); } catch { /* não é JSON */ }

      const privateUrl = extractUrlFromJson(printPrivJson);
      if (privateUrl) {
        // Tentar baixar o PDF a partir dessa URL
        const privPdfResp = await fetch(privateUrl, { headers: { 'Accept': 'application/pdf, */*' } });
        const privCt = privPdfResp.headers.get('content-type') ?? '';
        console.log(`[v31] /print sem mode URL fetch → status=${privPdfResp.status} ct=${privCt}`);
        if (privPdfResp.ok && (privCt.includes('application/pdf') || privCt.includes('octet-stream'))) {
          const buffer = await privPdfResp.arrayBuffer();
          console.log(`[v31] PDF obtido via /print sem mode! Tamanho: ${buffer.byteLength} bytes`);
          const b64 = arrayBufferToBase64(buffer);
          return Response.json({ success: true, data: { pdf_base64: b64, print_url: cachedUrl || privateUrl, source: 'print_no_mode' } }, { headers: corsHeaders });
        }
        debugResults.push({ id: 'print_no_mode_url', status: privPdfResp.status, ct: privCt, body: '' });
      }
    } catch (e) {
      console.warn('[v31] /print sem mode erro:', String(e));
    }

    // ─── Passo 5: POST /shipment/print mode:public → atualizar cache ──────────
    console.warn('[v31] Todos os métodos PDF falharam — tentando /print mode:public como fallback');
    const printPublicResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printPublicText = await printPublicResp.text();
    let printPublicJson: unknown = null;
    try { printPublicJson = JSON.parse(printPublicText); } catch { /* não é JSON */ }
    console.log(`[v31] /print mode:public → status=${printPublicResp.status} body=${printPublicText.substring(0, 200)}`);

    const publicUrl = extractUrlFromJson(printPublicJson);
    if (publicUrl) {
      // Atualizar cache
      await supabase.from('order_shipments')
        .update({ me_label_url: publicUrl, updated_at: new Date().toISOString() })
        .eq('order_id', order_id);

      return Response.json({
        success: true,
        data: { print_url: publicUrl, source: 'print_public_fallback', debug: debugResults },
      }, { headers: corsHeaders });
    }

    if (cachedUrl) {
      return Response.json({
        success: true,
        data: { print_url: cachedUrl, source: 'cache_fallback', debug: debugResults },
      }, { headers: corsHeaders });
    }

    return Response.json({
      success: false,
      error: 'all_methods_failed',
      message: 'Não foi possível obter a etiqueta. Verifique o painel do Melhor Envio.',
      debug: debugResults,
    }, { headers: corsHeaders });

  } catch (e) {
    console.error('[v31] ERRO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});

/** Captura a URL pública de impressão em background e salva no cache se ainda não existe */
async function cacheNewPrintUrl(
  supabase: ReturnType<typeof createClient>,
  baseUrl: string,
  meHeaders: Record<string, string>,
  meOrderId: string,
  orderId: string,
  cachedUrl: string | null
) {
  if (cachedUrl) return; // já temos URL em cache
  try {
    const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printText = await printResp.text();
    let printData: unknown = null;
    try { printData = JSON.parse(printText); } catch { printData = null; }
    const printUrl = extractUrlFromJson(printData);
    if (printUrl) {
      await supabase.from('order_shipments')
        .update({ me_label_url: printUrl, updated_at: new Date().toISOString() })
        .eq('order_id', orderId);
      console.log('[v31] URL pública salva no cache:', printUrl);
    }
  } catch { /* ignorar falha no cache */ }
}
