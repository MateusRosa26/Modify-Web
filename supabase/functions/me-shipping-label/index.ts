// Edge Function: Gerar etiqueta de envio do Melhor Envio (v32)
// v32: tenta URL com access_token embutido (GET com auth na query string)
//      detecta plain URL string como resposta, expande campos JSON (link, path, href...)
//      suporta etiqueta como imagem (image/png), logging completo sem truncar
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
 * Extrai URL de PDF de resposta JSON do ME.
 * Suporta: url, pdf_url, link, path, href, expirableLink, download_url, print_url, label_url
 * e estruturas aninhadas (data.*) e arrays.
 */
function extractUrlFromJson(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const obj = json as Record<string, unknown>;

  const urlFields = ['url', 'pdf_url', 'link', 'path', 'href', 'expirableLink',
    'download_url', 'print_url', 'label_url', 'pdf', 'file'];

  for (const field of urlFields) {
    const val = obj[field];
    if (typeof val === 'string' && val.startsWith('http')) return val;
  }

  // aninhado em data
  if (obj.data && typeof obj.data === 'object') {
    const inner = obj.data as Record<string, unknown>;
    for (const field of urlFields) {
      const val = inner[field];
      if (typeof val === 'string' && val.startsWith('http')) return val;
    }
  }

  // array
  if (Array.isArray(json) && json.length > 0) {
    return extractUrlFromJson(json[0]);
  }
  return null;
}

interface TryFetchResult {
  base64: string | null;
  mimeType: string | null;
  status: number | null;
  contentType: string | null;
  debugBody: string;
}

/**
 * Tenta fazer GET na URL e obter o conteúdo como base64.
 * Suporta PDF binário, imagem PNG/JPEG e JSON com URL de redirect.
 */
async function tryFetchBinary(
  url: string,
  headers: Record<string, string>
): Promise<TryFetchResult> {
  const result: TryFetchResult = { base64: null, mimeType: null, status: null, contentType: null, debugBody: '' };
  try {
    const resp = await fetch(url, { method: 'GET', headers });
    result.status = resp.status;
    result.contentType = resp.headers.get('content-type') ?? '';

    const logUrl = url.includes('access_token') ? url.substring(0, 80) + '...(token omitido)' : url.split('?')[0];
    console.log(`[v32] GET ${logUrl} → status=${resp.status} ct=${result.contentType}`);

    if (!resp.ok) {
      const bodyText = await resp.text();
      result.debugBody = bodyText; // logging completo
      console.warn(`[v32] Resposta não-OK (${resp.status}):`, bodyText.substring(0, 600));
      return result;
    }

    const ct = result.contentType;

    // Caso 1: PDF binário direto
    if (ct.includes('application/pdf') || ct.includes('octet-stream')) {
      const buffer = await resp.arrayBuffer();
      console.log(`[v32] PDF binário! Tamanho: ${buffer.byteLength} bytes`);
      result.base64 = arrayBufferToBase64(buffer);
      result.mimeType = 'application/pdf';
      return result;
    }

    // Caso 2: Imagem (etiqueta pode ser PNG/JPEG)
    if (ct.includes('image/png') || ct.includes('image/jpeg') || ct.includes('image/jpg')) {
      const buffer = await resp.arrayBuffer();
      console.log(`[v32] Imagem (${ct})! Tamanho: ${buffer.byteLength} bytes`);
      result.base64 = arrayBufferToBase64(buffer);
      result.mimeType = ct.split(';')[0].trim();
      return result;
    }

    // Caso 3: Texto (JSON ou plain URL)
    const bodyText = await resp.text();
    result.debugBody = bodyText;
    console.log(`[v32] Resposta texto (${ct}):`, bodyText.substring(0, 800));

    // Caso 3a: plain URL string
    const trimmed = bodyText.trim();
    if (trimmed.startsWith('http')) {
      console.log(`[v32] Detectada URL plana: ${trimmed.substring(0, 100)}`);
      const r2 = await tryFetchBinary(trimmed, { 'Accept': 'application/pdf, image/*, */*' });
      if (r2.base64) return r2;
      result.debugBody += ` | plain-url-fetch: ${r2.status} ${r2.contentType}`;
      return result;
    }

    // Caso 3b: JSON com campo URL
    let bodyJson: unknown = null;
    try { bodyJson = JSON.parse(bodyText); } catch { /* não é JSON */ }

    const pdfUrl = extractUrlFromJson(bodyJson);
    if (pdfUrl) {
      console.log(`[v32] URL extraída do JSON: ${pdfUrl.substring(0, 120)}`);
      const r3 = await tryFetchBinary(pdfUrl, { 'Accept': 'application/pdf, image/*, */*' });
      if (r3.base64) return r3;
      result.debugBody += ` | json-url-fetch: ${r3.status} ${r3.contentType} | ${r3.debugBody.substring(0, 200)}`;
    }
  } catch (err) {
    result.debugBody = String(err);
    console.warn(`[v32] Erro no fetch:`, err);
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

    console.log(`[v32] Ambiente: ${env} | baseUrl: ${baseUrl}`);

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

    console.log(`[v32] meOrderId=${meOrderId} | shortCode=${shortCode} | cachedUrl=${cachedUrl?.substring(0, 80)}`);

    // ─── Token ────────────────────────────────────────────────────────────────
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      if (cachedUrl) {
        console.warn('[v32] Token ausente — retornando URL cached como fallback');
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

    const debugResults: Array<{ id: string; status: number | null; ct: string | null; body: string }> = [];

    // ─── Passo 1: /generate ──────────────────────────────────────────────────
    try {
      const genResp = await fetch(`${baseUrl}/api/v2/me/shipment/generate`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const genText = await genResp.text();
      console.log(`[v32] /generate → status=${genResp.status} body=${genText.substring(0, 300)}`);

      try {
        const genJson = JSON.parse(genText);
        const freshUrl = extractUrlFromJson(genJson);
        if (freshUrl && freshUrl !== cachedUrl) {
          console.log(`[v32] /generate nova URL: ${freshUrl.substring(0, 80)}`);
          await supabase.from('order_shipments')
            .update({ me_label_url: freshUrl, updated_at: new Date().toISOString() })
            .eq('order_id', order_id);
        }
      } catch { /* ignorar */ }
    } catch (e) {
      console.warn('[v32] /generate erro:', String(e));
    }

    // ─── Passo 2: GET /imprimir/pdf/{meOrderId} com auth header ──────────────
    console.log(`[v32] Passo 2: /imprimir/pdf/${meOrderId}`);
    const r1 = await tryFetchBinary(`${baseUrl}/api/v2/me/imprimir/pdf/${meOrderId}`, meHeaders);
    debugResults.push({ id: 'imprimir_pdf_uuid', status: r1.status, ct: r1.contentType, body: r1.debugBody.substring(0, 500) });

    if (r1.base64) {
      await cacheNewPrintUrl(supabase, baseUrl, meHeaders, meOrderId, order_id, cachedUrl);
      return Response.json({
        success: true,
        data: { pdf_base64: r1.base64, mime_type: r1.mimeType || 'application/pdf', print_url: cachedUrl || null, source: 'imprimir_pdf_uuid' }
      }, { headers: corsHeaders });
    }

    // ─── Passo 2.5: GET com access_token na query string (sem Authorization header) ──
    // Esse padrão foi encontrado em pedidos antigos no banco de dados e pode retornar o PDF diretamente.
    try {
      console.log('[v32] Passo 2.5: URL com token embutido na query string...');
      const tokenUrl = `${baseUrl}/api/v2/me/shipment/print?orders[]=${encodeURIComponent(meOrderId)}&access_token=${encodeURIComponent(accessToken)}`;
      const rt = await tryFetchBinary(tokenUrl, { 'Accept': 'application/pdf, image/*, application/json, */*' });
      debugResults.push({ id: 'token_embedded_url', status: rt.status, ct: rt.contentType, body: rt.debugBody.substring(0, 500) });

      if (rt.base64) {
        return Response.json({
          success: true,
          data: { pdf_base64: rt.base64, mime_type: rt.mimeType || 'application/pdf', print_url: cachedUrl || null, source: 'token_embedded_url' }
        }, { headers: corsHeaders });
      }
    } catch (e) {
      console.warn('[v32] Passo 2.5 erro:', String(e));
    }

    // ─── Passo 3: GET /imprimir/pdf/{shortCode} ───────────────────────────────
    if (shortCode && shortCode !== meOrderId) {
      console.log(`[v32] Passo 3: /imprimir/pdf/${shortCode}`);
      const r2 = await tryFetchBinary(`${baseUrl}/api/v2/me/imprimir/pdf/${shortCode}`, meHeaders);
      debugResults.push({ id: 'imprimir_pdf_shortcode', status: r2.status, ct: r2.contentType, body: r2.debugBody.substring(0, 500) });

      if (r2.base64) {
        return Response.json({
          success: true,
          data: { pdf_base64: r2.base64, mime_type: r2.mimeType || 'application/pdf', print_url: cachedUrl || null, source: 'imprimir_pdf_shortcode' }
        }, { headers: corsHeaders });
      }
    }

    // ─── Passo 3.5: Tentar cachedUrl diretamente com Accept: pdf ──────────────
    if (cachedUrl) {
      console.log(`[v32] Passo 3.5: cachedUrl com Accept:pdf`);
      const rPub = await tryFetchBinary(cachedUrl, { 'Accept': 'application/pdf, image/*, */*' });
      debugResults.push({ id: 'cached_url_pdf', status: rPub.status, ct: rPub.contentType, body: rPub.debugBody.substring(0, 500) });

      if (rPub.base64) {
        return Response.json({
          success: true,
          data: { pdf_base64: rPub.base64, mime_type: rPub.mimeType || 'application/pdf', print_url: cachedUrl, source: 'cached_url_pdf' }
        }, { headers: corsHeaders });
      }
    }

    // ─── Passo 4: POST /shipment/print sem mode ────────────────────────────────
    try {
      console.log('[v32] Passo 4: /shipment/print sem mode...');
      const printPrivResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const printPrivText = await printPrivResp.text();
      console.log(`[v32] /print (sem mode) → status=${printPrivResp.status} body=${printPrivText.substring(0, 400)}`);

      let printPrivJson: unknown = null;
      try { printPrivJson = JSON.parse(printPrivText); } catch { /* não é JSON */ }

      // Detectar URL (JSON ou plain string)
      const privateUrl = extractUrlFromJson(printPrivJson)
        || (printPrivText.trim().startsWith('http') ? printPrivText.trim() : null);

      if (privateUrl) {
        const privR = await tryFetchBinary(privateUrl, { 'Accept': 'application/pdf, image/*, */*' });
        debugResults.push({ id: 'print_no_mode_url', status: privR.status, ct: privR.contentType, body: privR.debugBody.substring(0, 400) });

        if (privR.base64) {
          return Response.json({
            success: true,
            data: { pdf_base64: privR.base64, mime_type: privR.mimeType || 'application/pdf', print_url: cachedUrl || privateUrl, source: 'print_no_mode' }
          }, { headers: corsHeaders });
        }
      }

      debugResults.push({ id: 'print_no_mode', status: printPrivResp.status, ct: printPrivResp.headers.get('content-type'), body: printPrivText.substring(0, 400) });
    } catch (e) {
      console.warn('[v32] Passo 4 erro:', String(e));
    }

    // ─── Passo 5: POST /shipment/print mode:public → fallback URL ─────────────
    console.warn('[v32] Todos os métodos PDF falharam — fallback /print mode:public');
    const printPublicResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printPublicText = await printPublicResp.text();
    let printPublicJson: unknown = null;
    try { printPublicJson = JSON.parse(printPublicText); } catch { /* não é JSON */ }
    console.log(`[v32] /print mode:public → status=${printPublicResp.status} body=${printPublicText.substring(0, 300)}`);

    const publicUrl = extractUrlFromJson(printPublicJson)
      || (printPublicText.trim().startsWith('http') ? printPublicText.trim() : null);

    if (publicUrl) {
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
    console.error('[v32] ERRO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});

/** Captura URL pública de impressão em background e salva no cache se ainda não existe */
async function cacheNewPrintUrl(
  supabase: ReturnType<typeof createClient>,
  baseUrl: string,
  meHeaders: Record<string, string>,
  meOrderId: string,
  orderId: string,
  cachedUrl: string | null
) {
  if (cachedUrl) return;
  try {
    const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
      method: 'POST',
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId], mode: 'public' }),
    });
    const printText = await printResp.text();
    let printData: unknown = null;
    try { printData = JSON.parse(printText); } catch { printData = null; }
    const printUrl = extractUrlFromJson(printData)
      || (printText.trim().startsWith('http') ? printText.trim() : null);
    if (printUrl) {
      await supabase.from('order_shipments')
        .update({ me_label_url: printUrl, updated_at: new Date().toISOString() })
        .eq('order_id', orderId);
      console.log('[v32] URL pública salva no cache:', printUrl);
    }
  } catch { /* ignorar falha no cache */ }
}
