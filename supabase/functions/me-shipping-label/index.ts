// Edge Function: Gerar etiqueta de envio do Melhor Envio (v22)
// v21: print.document=null e api_urls/web_urls=[]; diagnóstico incompleto
// v22: mostra campo print bruto, todas as URLs http, resultado do direct_doc
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function isPDF(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const b = new Uint8Array(buffer, 0, 4);
  return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
}

// Captura TODAS as URLs http da estrutura, independente do conteúdo
function findAllUrls(obj: unknown, depth = 0): string[] {
  const urls: string[] = [];
  if (depth > 8 || obj === null || obj === undefined) return urls;
  if (typeof obj === 'string') {
    if (obj.length > 8 && (obj.startsWith('http://') || obj.startsWith('https://'))) urls.push(obj);
    return urls;
  }
  const items = Array.isArray(obj) ? obj : (typeof obj === 'object' ? Object.values(obj as Record<string, unknown>) : []);
  for (const item of items) urls.push(...findAllUrls(item, depth + 1));
  return urls;
}

// Busca recursiva por URLs de print/pdf em qualquer estrutura JSON
function findPrintUrls(obj: unknown, depth = 0): { apiUrls: string[]; webUrls: string[] } {
  const result: { apiUrls: string[]; webUrls: string[] } = { apiUrls: [], webUrls: [] };
  if (depth > 8 || obj === null || obj === undefined) return result;
  if (typeof obj === 'string') {
    if (obj.length > 10 && obj.startsWith('http')) {
      const lo = obj.toLowerCase();
      if (lo.includes('imprimir') || lo.includes('/print/') || lo.includes('.pdf') || lo.includes('label') || lo.includes('etiqueta') || lo.includes('document')) {
        if (lo.includes('/imprimir/')) result.webUrls.push(obj);
        else result.apiUrls.push(obj);
      }
    }
    return result;
  }
  const items = Array.isArray(obj) ? obj : (typeof obj === 'object' ? Object.values(obj as Record<string, unknown>) : []);
  for (const item of items) {
    const sub = findPrintUrls(item, depth + 1);
    result.apiUrls.push(...sub.apiUrls);
    result.webUrls.push(...sub.webUrls);
  }
  return result;
}

async function tryDownloadPDF(
  url: string,
  headers: Record<string, string>,
  label: string,
  debug: Record<string, unknown>
): Promise<ArrayBuffer | null> {
  try {
    const resp = await fetch(url, {
      headers: { ...headers, 'Accept': 'application/pdf, application/octet-stream, */*' },
      redirect: 'follow',
    });
    const bytes = await resp.arrayBuffer();
    const ct = resp.headers.get('content-type') || '';
    const bodyPreview = !isPDF(bytes) ? new TextDecoder().decode(new Uint8Array(bytes.slice(0, 200))) : '[PDF OK]';
    debug[label] = { status: resp.status, ct, bytes: bytes.byteLength, is_pdf: isPDF(bytes), body_preview: bodyPreview, url };
    console.log(`[v22] ${label}:`, resp.status, ct, bytes.byteLength, 'isPDF:', isPDF(bytes));
    return isPDF(bytes) ? bytes : null;
  } catch (e) {
    debug[`${label}_error`] = String(e);
    return null;
  }
}

async function uploadAndSave(
  pdfBytes: ArrayBuffer,
  order_id: string,
  supabase: ReturnType<typeof createClient>,
  debug: Record<string, unknown>
): Promise<string | null> {
  const fileName = `etiqueta-${order_id}-${Date.now()}.pdf`;
  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('Etiquetas-ME')
    .upload(fileName, pdfBytes, { contentType: 'application/pdf', upsert: true });
  debug.storage = { fileName, error: uploadError?.message ?? null };
  if (uploadError || !uploadData) return null;
  const { data: { publicUrl } } = supabase.storage.from('Etiquetas-ME').getPublicUrl(fileName);
  await supabase.from('order_shipments')
    .update({ me_label_url: publicUrl, updated_at: new Date().toISOString() })
    .eq('order_id', order_id);
  return publicUrl;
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

    const { data: shipmentData, error: shipmentError } = await supabase
      .from('order_shipments')
      .select('me_order_id, me_label_url, me_label_id, status')
      .eq('order_id', order_id)
      .single();

    if (shipmentError || !shipmentData?.me_order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'Etiqueta não foi comprada ainda.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    const meOrderId = shipmentData.me_order_id;
    const meLabelId = shipmentData.me_label_id ?? null;
    debug.meOrderId = meOrderId;
    debug.meLabelId = meLabelId;

    // Cache
    const cachedUrl = shipmentData.me_label_url;
    if (cachedUrl && cachedUrl.includes('supabase')) {
      return new Response(
        JSON.stringify({ success: true, data: { print_url: cachedUrl, source: 'cache' } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Token ME
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });
    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      return new Response(
        JSON.stringify({ success: false, message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders: Record<string, string> = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    let pdfBytes: ArrayBuffer | null = null;

    // ─────────────────────────────────────────────────────────────────────────
    // PASSO 1: GET /orders — inspeciona campo print e todas as URLs
    // ─────────────────────────────────────────────────────────────────────────
    const idsToSearch = [meOrderId];
    if (meLabelId && meLabelId !== meOrderId) idsToSearch.push(meLabelId);

    for (const searchId of idsToSearch) {
      if (pdfBytes) break;
      try {
        const ordersResp = await fetch(
          `${baseUrl}/api/v2/me/orders?q=${encodeURIComponent(searchId)}&limit=5`,
          { headers: meHeaders }
        );
        const ordersText = await ordersResp.text();
        let ordersData: unknown = null;
        try { ordersData = JSON.parse(ordersText); } catch { ordersData = ordersText; }

        // Acesso direto ao campo print.document
        const orderItem = (ordersData as Record<string, unknown> | null)?.data;
        const firstItem = Array.isArray(orderItem) ? orderItem[0] : null;
        const printObj = firstItem ? (firstItem as Record<string, unknown>)?.print : null;
        const directPrintUrl: string | null =
          (typeof (printObj as Record<string, unknown>)?.document === 'string' ? (printObj as Record<string, unknown>).document as string : null) ??
          (typeof (printObj as Record<string, unknown>)?.url === 'string' ? (printObj as Record<string, unknown>).url as string : null) ??
          (typeof (firstItem as Record<string, unknown>)?.print_url === 'string' ? (firstItem as Record<string, unknown>).print_url as string : null);

        const { apiUrls, webUrls } = findPrintUrls(ordersData);
        const allUrls = findAllUrls(ordersData);

        debug[`orders_${searchId}`] = {
          status: ordersResp.status,
          direct_print_url: directPrintUrl,
          print_field: JSON.stringify(printObj),                 // campo print bruto
          all_http_urls: allUrls,                               // TODAS as URLs http
          found_api_urls: apiUrls,
          found_web_urls: webUrls,
          data_preview: JSON.stringify(ordersData).substring(0, 1500),
        };
        console.log(`[v22] orders/${searchId}:`, ordersResp.status, '| print_field:', JSON.stringify(printObj), '| all_urls:', allUrls);

        // Tenta URL direta do campo print.document
        if (!pdfBytes && directPrintUrl) {
          pdfBytes = await tryDownloadPDF(directPrintUrl, meHeaders, `orders_direct_${searchId}`, debug);
          if (pdfBytes) debug.pdf_source = `orders_direct_${searchId}`;
        }

        // Tenta apiUrls
        if (!pdfBytes && apiUrls.length > 0) {
          pdfBytes = await tryDownloadPDF(apiUrls[0], meHeaders, `orders_api_${searchId}`, debug);
          if (pdfBytes) debug.pdf_source = `orders_api_${searchId}`;
        }

        // Tenta webUrls (/imprimir/)
        if (!pdfBytes && webUrls.length > 0) {
          pdfBytes = await tryDownloadPDF(webUrls[0], meHeaders, `orders_web_${searchId}`, debug);
          if (pdfBytes) debug.pdf_source = `orders_web_${searchId}`;
        }

        // Tenta qualquer URL encontrada na resposta
        if (!pdfBytes) {
          for (const url of allUrls) {
            if (pdfBytes) break;
            pdfBytes = await tryDownloadPDF(url, meHeaders, `orders_any_url`, debug);
            if (pdfBytes) debug.pdf_source = `orders_any_url:${url}`;
          }
        }
      } catch (e) {
        debug[`orders_${searchId}_error`] = String(e);
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PASSO 2: POST /generate
    // ─────────────────────────────────────────────────────────────────────────
    let genData: unknown = null;
    if (!pdfBytes) {
      try {
        const genResp = await fetch(`${baseUrl}/api/v2/me/shipment/generate`, {
          method: 'POST',
          headers: meHeaders,
          body: JSON.stringify({ orders: [meOrderId] }),
        });
        const genText = await genResp.text();
        try { genData = JSON.parse(genText); } catch { genData = genText; }

        const { apiUrls, webUrls } = findPrintUrls(genData);
        debug.generate = {
          status: genResp.status,
          data: genData,
          found_api_urls: apiUrls,
          found_web_urls: webUrls,
        };

        if (apiUrls.length > 0) {
          pdfBytes = await tryDownloadPDF(apiUrls[0], meHeaders, 'gen_api_download', debug);
          if (pdfBytes) debug.pdf_source = 'generate_api_url';
        }
      } catch (e) {
        debug.generate_error = String(e);
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PASSO 3: URL direta + print endpoint com Accept: application/pdf
    // ─────────────────────────────────────────────────────────────────────────
    if (!pdfBytes) {
      for (const id of idsToSearch) {
        if (pdfBytes) break;
        // Tenta /print/document/{id}.pdf
        pdfBytes = await tryDownloadPDF(
          `${baseUrl}/api/v2/me/shipment/print/document/${id}.pdf`,
          meHeaders,
          `direct_doc_${id}`,
          debug
        );
        if (pdfBytes) debug.pdf_source = `direct_doc_${id}`;

        // Tenta /print?orders[]={id}&mode=pdf
        if (!pdfBytes) {
          pdfBytes = await tryDownloadPDF(
            `${baseUrl}/api/v2/me/shipment/print?orders[]=${encodeURIComponent(id)}`,
            meHeaders,
            `print_endpoint_${id}`,
            debug
          );
          if (pdfBytes) debug.pdf_source = `print_endpoint_${id}`;
        }
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PASSO 4: Upload para Storage → URL para iframe
    // ─────────────────────────────────────────────────────────────────────────
    if (pdfBytes) {
      const storageUrl = await uploadAndSave(pdfBytes, order_id, supabase, debug);
      if (storageUrl) {
        console.log('[v22] Sucesso via Storage:', storageUrl);
        return new Response(
          JSON.stringify({ success: true, data: { print_url: storageUrl }, debug }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Erro final — diagnóstico com campo print bruto, todas as URLs e direct_doc
    const ordersDbg = (debug as Record<string, Record<string, unknown>>)[`orders_${meOrderId}`] ?? {};
    const directDocDbg = (debug as Record<string, Record<string, unknown>>)[`direct_doc_${meOrderId}`] ?? {};
    const printEndpointDbg = (debug as Record<string, Record<string, unknown>>)[`print_endpoint_${meOrderId}`] ?? {};
    const diagMsg = [
      `orders_status=${ordersDbg.status ?? '?'}`,
      `print_field=${String(ordersDbg.print_field ?? 'n/a').substring(0, 100)}`,
      `all_urls=${JSON.stringify(ordersDbg.all_http_urls ?? []).substring(0, 200)}`,
      `direct_doc=${directDocDbg.status ?? '?'}b=${directDocDbg.bytes ?? '?'}pdf=${directDocDbg.is_pdf ?? '?'}body=${String(directDocDbg.body_preview ?? '').substring(0, 80)}`,
      `print_ep=${printEndpointDbg.status ?? '?'}pdf=${printEndpointDbg.is_pdf ?? '?'}body=${String(printEndpointDbg.body_preview ?? '').substring(0, 80)}`,
      `gen_data=${JSON.stringify(genData ?? 'não chamado').substring(0, 100)}`,
    ].join(' | ');

    console.log('[v22] Falha. Diagnóstico:', diagMsg);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'label_url_not_found',
        message: `Não foi possível obter a etiqueta. Diagnóstico: ${diagMsg}`,
        debug,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (e) {
    console.error('[v22] ERRO CRÍTICO:', e);
    return new Response(
      JSON.stringify({ success: false, message: String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
