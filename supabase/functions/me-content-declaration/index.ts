// Edge Function: Declaração de Conteúdo do Melhor Envio (v2)
// v2: A declaração de conteúdo não tem endpoint próprio na API do ME.
//     Quando o envio é criado com non_commercial:true, o PDF retornado pelo
//     endpoint padrão de etiquetas já contém a declaração de conteúdo bundled.
//     Endpoint: GET /api/v2/me/imprimir/pdf/{me_order_id}
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** Converte ArrayBuffer em base64 sem estourar a pilha em PDFs grandes */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const CHUNK = 0x8000;
  let result = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    result += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(result);
}

/**
 * Extrai URL de PDF de resposta JSON do ME.
 * Suporta: url, pdf_url, link, path, href, download_url, print_url, label_url
 * e estruturas aninhadas (data.*) e arrays.
 */
function extractUrlFromJson(json: unknown): string | null {
  if (typeof json === 'string' && json.startsWith('http')) return json;
  if (!json || typeof json !== 'object') return null;
  const obj = json as Record<string, unknown>;

  const urlFields = ['url', 'pdf_url', 'link', 'path', 'href', 'expirableLink',
    'download_url', 'print_url', 'label_url', 'pdf', 'file'];

  for (const field of urlFields) {
    const val = obj[field];
    if (typeof val === 'string' && val.startsWith('http')) return val;
  }

  if (obj.data && typeof obj.data === 'object') {
    const inner = obj.data as Record<string, unknown>;
    for (const field of urlFields) {
      const val = inner[field];
      if (typeof val === 'string' && val.startsWith('http')) return val;
    }
  }

  if (Array.isArray(json) && json.length > 0) {
    return extractUrlFromJson(json[0]);
  }
  return null;
}

interface FetchResult {
  base64: string | null;
  mimeType: string | null;
  status: number | null;
  contentType: string | null;
  debugBody: string;
}

/** Tenta fazer GET na URL e obter o conteúdo como base64 (PDF binário ou via JSON URL). */
async function tryFetchBinary(
  url: string,
  headers: Record<string, string>
): Promise<FetchResult> {
  const result: FetchResult = { base64: null, mimeType: null, status: null, contentType: null, debugBody: '' };
  try {
    const resp = await fetch(url, { method: 'GET', headers });
    result.status = resp.status;
    result.contentType = resp.headers.get('content-type') ?? '';

    const logUrl = url.includes('access_token') ? url.substring(0, 80) + '...(token omitido)' : url.split('?')[0];
    console.log(`[DACE v2] GET ${logUrl} → status=${resp.status} ct=${result.contentType}`);

    if (!resp.ok) {
      result.debugBody = await resp.text();
      console.warn(`[DACE v2] Resposta não-OK (${resp.status}):`, result.debugBody.substring(0, 400));
      return result;
    }

    const ct = result.contentType;

    // PDF binário direto
    if (ct.includes('pdf') || ct.includes('octet-stream')) {
      const buffer = await resp.arrayBuffer();
      console.log(`[DACE v2] PDF binário recebido! Tamanho: ${buffer.byteLength} bytes`);
      result.base64 = arrayBufferToBase64(buffer);
      result.mimeType = 'application/pdf';
      return result;
    }

    // Imagem (alguns serviços retornam como imagem)
    if (ct.includes('image/')) {
      const buffer = await resp.arrayBuffer();
      result.base64 = arrayBufferToBase64(buffer);
      result.mimeType = ct.split(';')[0].trim();
      return result;
    }

    // Texto / JSON com URL de redirect
    const bodyText = await resp.text();
    result.debugBody = bodyText;
    console.log(`[DACE v2] Resposta texto (${ct}):`, bodyText.substring(0, 600));

    const trimmed = bodyText.trim();
    if (trimmed.startsWith('http')) {
      const r2 = await tryFetchBinary(trimmed, { 'Accept': 'application/pdf, image/*, */*' });
      if (r2.base64) return r2;
      result.debugBody += ` | plain-url: ${r2.status} ${r2.contentType}`;
      return result;
    }

    let bodyJson: unknown = null;
    try { bodyJson = JSON.parse(bodyText); } catch { /* não é JSON */ }

    const pdfUrl = extractUrlFromJson(bodyJson);
    if (pdfUrl) {
      console.log(`[DACE v2] URL extraída do JSON: ${pdfUrl.substring(0, 120)}`);
      const r3 = await tryFetchBinary(pdfUrl, { 'Accept': 'application/pdf, image/*, */*' });
      if (r3.base64) return r3;
      result.debugBody += ` | json-url: ${r3.status} ${r3.contentType} | ${r3.debugBody.substring(0, 200)}`;
    }
  } catch (err) {
    result.debugBody = String(err);
    console.warn(`[DACE v2] Erro no fetch:`, err);
  }
  return result;
}

/** Faz upload do PDF para Etiquetas-ME/orders/{orderId}/dace.pdf e retorna URL pública. */
async function uploadToStorage(
  supabase: ReturnType<typeof createClient>,
  orderId: string,
  base64: string,
  mimeType: string
): Promise<string | null> {
  try {
    const ext = mimeType.includes('image') ? 'png' : 'pdf';
    const path = `orders/${orderId}/dace.${ext}`;

    const binaryStr = atob(base64);
    const byteArray = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      byteArray[i] = binaryStr.charCodeAt(i);
    }

    const { error: uploadErr } = await supabase.storage
      .from('Etiquetas-ME')
      .upload(path, byteArray, { contentType: mimeType, upsert: true });

    if (uploadErr) {
      console.warn('[DACE v2] Erro no upload para Storage:', uploadErr.message);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('Etiquetas-ME')
      .getPublicUrl(path);

    console.log('[DACE v2] Upload bem-sucedido:', publicUrl);
    return publicUrl;
  } catch (err) {
    console.warn('[DACE v2] Exceção no upload:', String(err));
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

    console.log(`[DACE v2] Ambiente: ${env}`);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ─── Autenticação JWT em função (verify_jwt=false no gateway) ──────────────
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const authHeader = req.headers.get('Authorization');

    if (!anonKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'config_error', message: 'Configuração do servidor incompleta.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'unauthorized', message: 'É necessário estar logado para acessar a declaração de conteúdo.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    if (authError || !user?.id) {
      return new Response(
        JSON.stringify({ success: false, error: 'unauthorized', message: 'Sessão inválida ou expirada. Faça login novamente.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'order_id é obrigatório' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // ─── Autorização: apenas comprador ou vendedor do pedido ──────────────────
    const { data: orderRow, error: orderErr } = await supabase
      .from('orders')
      .select('user_id, seller_id')
      .eq('id', order_id)
      .single();

    if (orderErr || !orderRow) {
      return new Response(
        JSON.stringify({ success: false, error: 'not_found', message: 'Pedido não encontrado.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    const isBuyer = orderRow.user_id === user.id;
    let isSeller = false;
    if (orderRow.seller_id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('user_id')
        .eq('id', orderRow.seller_id)
        .single();
      isSeller = sellerProfile?.user_id === user.id;
    }

    if (!isBuyer && !isSeller) {
      return new Response(
        JSON.stringify({ success: false, error: 'forbidden', message: 'Você não tem permissão para acessar a declaração de conteúdo deste pedido.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // ─── Buscar me_order_id do envio ──────────────────────────────────────────
    const { data: shipmentData, error: shipmentError } = await supabase
      .from('order_shipments')
      .select('me_order_id, me_label_url, status')
      .eq('order_id', order_id)
      .single();

    if (shipmentError || !shipmentData?.me_order_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'not_purchased', message: 'Etiqueta não foi comprada ainda. A declaração de conteúdo só está disponível após a compra da etiqueta.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const meOrderId = shipmentData.me_order_id;
    const cachedPrintUrl = shipmentData.me_label_url;
    console.log(`[DACE v2] me_order_id: ${meOrderId}`);

    // ─── Cache: verificar se dace.pdf já existe no Storage ───────────────────
    const dacePath = `orders/${order_id}/dace.pdf`;
    const { data: cachedFiles } = await supabase.storage
      .from('Etiquetas-ME')
      .list(`orders/${order_id}`, { search: 'dace.pdf' });

    if (cachedFiles && cachedFiles.length > 0) {
      const { data: { publicUrl } } = supabase.storage
        .from('Etiquetas-ME')
        .getPublicUrl(dacePath);
      console.log('[DACE v2] Cache hit no Storage:', publicUrl);
      return Response.json({
        success: true,
        data: { storage_url: publicUrl, source: 'storage_cache' }
      }, { headers: corsHeaders });
    }

    // ─── Buscar token do Melhor Envio ─────────────────────────────────────────
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      return new Response(
        JSON.stringify({ success: false, error: 'token_missing', message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio nas configurações da loja.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders: Record<string, string> = {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/json, application/pdf, */*',
      'Content-Type': 'application/json',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    const debugResults: Array<{ id: string; status: number | null; ct: string | null; body: string }> = [];

    // ─── Helper: upload + retorno ─────────────────────────────────────────────
    const uploadAndReturn = async (fetchResult: FetchResult, source: string) => {
      const storageUrl = await uploadToStorage(supabase, order_id, fetchResult.base64!, fetchResult.mimeType || 'application/pdf');
      if (storageUrl) {
        return Response.json({
          success: true,
          data: { storage_url: storageUrl, source: `storage_upload_${source}` }
        }, { headers: corsHeaders });
      }
      // Upload falhou: fallback base64
      return Response.json({
        success: true,
        data: { pdf_base64: fetchResult.base64, mime_type: fetchResult.mimeType || 'application/pdf', source }
      }, { headers: corsHeaders });
    };

    // ─── Passo 1: GET /imprimir/pdf/{meOrderId} ───────────────────────────────
    // A declaração de conteúdo está bundled no PDF da etiqueta quando non_commercial:true.
    console.log(`[DACE v2] Passo 1: GET /imprimir/pdf/${meOrderId}`);
    const r1 = await tryFetchBinary(`${baseUrl}/api/v2/me/imprimir/pdf/${meOrderId}`, meHeaders);
    debugResults.push({ id: 'imprimir_pdf_uuid', status: r1.status, ct: r1.contentType, body: r1.debugBody.substring(0, 300) });

    if (r1.base64) {
      return await uploadAndReturn(r1, 'imprimir_pdf_uuid');
    }

    // ─── Passo 2: POST /shipment/print (sem mode) para obter URL e depois baixar ──
    try {
      console.log('[DACE v2] Passo 2: POST /shipment/print...');
      const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
        method: 'POST',
        headers: meHeaders,
        body: JSON.stringify({ orders: [meOrderId] }),
      });
      const printText = await printResp.text();
      console.log(`[DACE v2] /shipment/print → status=${printResp.status} body=${printText.substring(0, 300)}`);

      let printJson: unknown = null;
      try { printJson = JSON.parse(printText); } catch { /* não é JSON */ }

      const printUrl = extractUrlFromJson(printJson)
        || (printText.trim().startsWith('http') ? printText.trim() : null);

      if (printUrl) {
        const r2 = await tryFetchBinary(printUrl, { 'Accept': 'application/pdf, image/*, */*' });
        debugResults.push({ id: 'shipment_print_url', status: r2.status, ct: r2.contentType, body: r2.debugBody.substring(0, 300) });
        if (r2.base64) return await uploadAndReturn(r2, 'shipment_print');
      }
      debugResults.push({ id: 'shipment_print', status: printResp.status, ct: printResp.headers.get('content-type'), body: printText.substring(0, 300) });
    } catch (e) {
      console.warn('[DACE v2] Passo 2 erro:', String(e));
    }

    // ─── Passo 3: Usar cachedUrl (print_url da etiqueta) como fallback ─────────
    if (cachedPrintUrl) {
      console.log(`[DACE v2] Passo 3: cachedPrintUrl como fallback`);
      const r3 = await tryFetchBinary(cachedPrintUrl, { 'Accept': 'application/pdf, image/*, */*' });
      debugResults.push({ id: 'cached_print_url', status: r3.status, ct: r3.contentType, body: r3.debugBody.substring(0, 300) });
      if (r3.base64) return await uploadAndReturn(r3, 'cached_url');

      // Retornar URL pública mesmo sem conseguir baixar o binário
      return Response.json({
        success: true,
        data: { print_url: cachedPrintUrl, source: 'cached_url_fallback', debug: debugResults }
      }, { headers: corsHeaders });
    }

    // ─── Falha total ───────────────────────────────────────────────────────────
    return Response.json({
      success: false,
      error: 'all_methods_failed',
      message: 'Não foi possível obter a declaração de conteúdo. A declaração é gerada automaticamente pelo Melhor Envio quando o envio é configurado como não-comercial (non_commercial: true). Verifique se a etiqueta foi gerada corretamente.',
      debug: debugResults,
    }, { headers: corsHeaders });

  } catch (err) {
    console.error('[DACE v2] Erro inesperado:', err);
    return new Response(
      JSON.stringify({ success: false, error: 'internal_error', message: String(err) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
