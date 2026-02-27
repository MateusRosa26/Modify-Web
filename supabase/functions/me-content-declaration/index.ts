// Edge Function: Gerar DACE (Declaração de Conteúdo) do Melhor Envio
// Endpoint ME: GET /api/v2/me/imprimir/dace/pdf/{me_order_id}
// Espelha a lógica de me-shipping-label, mas para a declaração de conteúdo.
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

/** Faz upload do PDF para Etiquetas-ME/orders/{orderId}/dace.pdf e retorna URL pública */
async function uploadDaceToStorage(
  supabase: ReturnType<typeof createClient>,
  orderId: string,
  buffer: ArrayBuffer
): Promise<string | null> {
  try {
    const path = `orders/${orderId}/dace.pdf`;
    const byteArray = new Uint8Array(buffer);

    const { error: uploadErr } = await supabase.storage
      .from('Etiquetas-ME')
      .upload(path, byteArray, { contentType: 'application/pdf', upsert: true });

    if (uploadErr) {
      console.warn('[DACE] Erro no upload para Storage:', uploadErr.message);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('Etiquetas-ME')
      .getPublicUrl(path);

    console.log('[DACE] Upload para Storage bem-sucedido:', publicUrl);
    return publicUrl;
  } catch (err) {
    console.warn('[DACE] Exceção no upload para Storage:', String(err));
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

    console.log(`[DACE] Ambiente: ${env} | baseUrl: ${baseUrl}`);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(
        JSON.stringify({ success: false, message: 'order_id é obrigatório' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // 1. Buscar me_order_id do order_shipments
    const { data: shipmentData, error: shipmentError } = await supabase
      .from('order_shipments')
      .select('me_order_id, status')
      .eq('order_id', order_id)
      .single();

    if (shipmentError || !shipmentData?.me_order_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'not_purchased', message: 'Etiqueta não foi comprada ainda. A declaração de conteúdo só está disponível após a compra da etiqueta.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const meOrderId = shipmentData.me_order_id;
    console.log(`[DACE] me_order_id: ${meOrderId}`);

    // 2. Verificar cache no Storage (sem precisar de coluna extra no banco)
    const storagePath = `orders/${order_id}/dace.pdf`;
    const { data: cachedFiles } = await supabase.storage
      .from('Etiquetas-ME')
      .list(`orders/${order_id}`, { search: 'dace.pdf' });

    if (cachedFiles && cachedFiles.length > 0) {
      const { data: { publicUrl } } = supabase.storage
        .from('Etiquetas-ME')
        .getPublicUrl(storagePath);
      console.log('[DACE] Cache hit no Storage:', publicUrl);
      return Response.json({
        success: true,
        data: { storage_url: publicUrl, source: 'storage_cache' }
      }, { headers: corsHeaders });
    }

    // 3. Buscar token do Melhor Envio
    const { data: tokens, error: tokenError } = await supabase
      .rpc('get_decrypted_me_tokens', { p_key: encryptionKey });

    if (tokenError || !tokens?.length || !tokens[0]?.access_token) {
      return new Response(
        JSON.stringify({ success: false, error: 'token_missing', message: 'Token do Melhor Envio não encontrado. Reconecte o Melhor Envio.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const accessToken = tokens[0].access_token;
    const meHeaders: Record<string, string> = {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)',
    };

    // 4. Chamar endpoint DACE do ME
    // GET /api/v2/me/imprimir/dace/pdf/{me_order_id}
    const daceEndpoint = `${baseUrl}/api/v2/me/imprimir/dace/pdf/${meOrderId}`;
    console.log(`[DACE] Chamando endpoint: ${daceEndpoint}`);

    const daceResp = await fetch(daceEndpoint, { method: 'GET', headers: meHeaders });
    const daceRawText = await daceResp.text();

    console.log(`[DACE] Status: ${daceResp.status} | Body: ${daceRawText.substring(0, 300)}`);

    if (!daceResp.ok) {
      const msg = daceResp.status === 404
        ? 'Declaração de conteúdo não disponível. Verifique se o envio foi configurado como não-comercial no Melhor Envio.'
        : `Erro ao buscar declaração de conteúdo (${daceResp.status}).`;
      return new Response(
        JSON.stringify({ success: false, error: 'dace_error', message: msg, debug: daceRawText.substring(0, 300) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // 5. Extrair URL do PDF da resposta JSON
    // Resposta esperada: { "pdf": "https://s3.amazonaws.com/..." }
    let pdfUrl: string | null = null;

    // Caso 1: resposta já é uma URL direta (string)
    const trimmed = daceRawText.trim();
    if (trimmed.startsWith('http')) {
      pdfUrl = trimmed;
    } else {
      // Caso 2: JSON com campo pdf, url, link, etc.
      try {
        const daceJson = JSON.parse(daceRawText);
        pdfUrl =
          daceJson.pdf ||
          daceJson.url ||
          daceJson.link ||
          daceJson.path ||
          (daceJson.data && (daceJson.data.pdf || daceJson.data.url)) ||
          null;
        // Se for string direta (array com URL)
        if (!pdfUrl && typeof daceJson === 'string' && daceJson.startsWith('http')) {
          pdfUrl = daceJson;
        }
      } catch {
        console.warn('[DACE] Resposta não é JSON válido:', daceRawText.substring(0, 200));
      }
    }

    if (!pdfUrl) {
      return new Response(
        JSON.stringify({ success: false, error: 'no_url', message: 'URL da declaração de conteúdo não retornada pelo Melhor Envio.', debug: daceRawText.substring(0, 300) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    console.log(`[DACE] URL obtida: ${pdfUrl.substring(0, 120)}`);

    // 6. Fazer download do PDF e upload para Storage
    const pdfResp = await fetch(pdfUrl, { method: 'GET', headers: { 'Accept': 'application/pdf, */*' } });

    if (pdfResp.ok) {
      const ct = pdfResp.headers.get('content-type') ?? '';
      if (ct.includes('pdf') || ct.includes('octet-stream')) {
        const buffer = await pdfResp.arrayBuffer();
        const storageUrl = await uploadDaceToStorage(supabase, order_id, buffer);
        if (storageUrl) {
          return Response.json({
            success: true,
            data: { storage_url: storageUrl, source: 'storage_upload' }
          }, { headers: corsHeaders });
        }
        // Upload falhou: fallback base64
        const base64 = arrayBufferToBase64(buffer);
        return Response.json({
          success: true,
          data: { pdf_base64: base64, mime_type: 'application/pdf', print_url: pdfUrl, source: 'base64_fallback' }
        }, { headers: corsHeaders });
      }
    }

    // 7. Fallback final: retornar URL do S3 diretamente (pode ser pré-assinada com expiração)
    console.warn('[DACE] Não foi possível fazer download do PDF — retornando URL direta');
    return Response.json({
      success: true,
      data: { print_url: pdfUrl, source: 'direct_url' }
    }, { headers: corsHeaders });

  } catch (err) {
    console.error('[DACE] Erro inesperado:', err);
    return new Response(
      JSON.stringify({ success: false, error: 'internal_error', message: String(err) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
