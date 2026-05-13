import { useCallback } from "react"
import { supabase } from "@/lib/supabase"

interface PurchaseShippingLabelResponse {
    me_order_id: string
    me_label_id: string
    shipment_ids: string[]
    order_id: string
    status: string
}




const useMelhorEnvio = () => {




    /**
     * Cotação de frete via Edge Function me-shipping-quote (Melhor Envio).
     * Itens: product_id + quantity; a função busca peso/dimensões no banco.
     * Para funcionar para visitantes (detalhe do produto / carrinho), a Edge Function
     * deve estar com verify_jwt: false no Supabase (Dashboard > Edge Functions > me-shipping-quote).
     */
    const getShippingQuotes = useCallback(async (
        cep: string,
        items: { product_id: string; quantity: number }[]
    ) => {
        const productIds = items.flatMap((i) => Array(i.quantity).fill(i.product_id));
        const { data, error } = await supabase.functions.invoke('me-shipping-quote', {
            body: {
                cep_destination: cep.replace(/\D/g, ''),
                product_ids: productIds,
                items,
            },
        });

        if (error) {
            // Preferir mensagem da Edge Function (ex.: "Products missing required shipping data", "Seller address not found")
            const backendMessage =
                data &&
                typeof data === 'object' &&
                data !== null &&
                'message' in data &&
                typeof (data as { message?: string }).message === 'string'
                    ? (data as { message: string }).message
                    : null;
            const message = backendMessage || error.message;
            const status = typeof (error as { context?: { status?: number }; status?: number }).context?.status === 'number'
                ? (error as { context: { status: number } }).context.status
                : typeof (error as { status?: number }).status === 'number'
                    ? (error as { status: number }).status
                    : undefined;
            console.error('getShippingQuotes error:', error, backendMessage ? { backendMessage } : null, status != null ? { status } : null);
            return { success: false, data: message, status };
        }

        const payload = data && typeof data === 'object' && 'data' in data ? (data as { data: unknown }).data : data;
        return { success: true, data: payload ?? null };
    }, [])

    const getShippingLabelPDF = async (orderId: string): Promise<{ url: string | null; isBlobUrl: boolean; mimeType: string | null; message: string | null; isEmbeddable: boolean }> => {
        console.log('[ME-LABEL] getShippingLabelPDF chamado para:', orderId)
        const { data, error } = await supabase.functions.invoke('me-shipping-label', {
            body: {
                order_id: orderId
            }
        })

        if (error) {
            console.error('[ME-LABEL] Erro da invocação:', error)
            throw new Error(`Erro ao gerar etiqueta: ${error.message}`)
        }

        // Qualquer resposta com success: false retorna mensagem sem lançar erro
        if (!data?.success) {
            console.warn('[ME-LABEL] success=false. error:', data?.error, '| message:', data?.message)
            if (data?.debug) console.warn('[ME-LABEL] Debug tentativas (all_failed):', JSON.stringify(data.debug, null, 2))
            return { url: null, isBlobUrl: false, mimeType: null, message: data?.message || 'Não foi possível obter a etiqueta.', isEmbeddable: false }
        }

        // Prioridade 1: storage_url — URL pública do Supabase Storage, pode ser embutida no modal
        if (data?.data?.storage_url) {
            console.log('[ME-LABEL] storage_url recebida | Fonte:', data?.data?.source)
            return { url: data.data.storage_url as string, isBlobUrl: false, mimeType: 'application/pdf', message: null, isEmbeddable: true }
        }

        // Prioridade 2: pdf_base64 (fallback v32 — upload falhou)
        if (data?.data?.pdf_base64) {
            try {
                const mimeType: string = data.data.mime_type || 'application/pdf'
                const byteString = atob(data.data.pdf_base64)
                const byteArray = new Uint8Array(byteString.length)
                for (let i = 0; i < byteString.length; i++) {
                    byteArray[i] = byteString.charCodeAt(i)
                }
                const blob = new Blob([byteArray], { type: mimeType })
                const blobUrl = URL.createObjectURL(blob)
                console.log('[ME-LABEL] blob: URL criada (fallback) | mimeType:', mimeType, '| Fonte:', data?.data?.source)
                return { url: blobUrl, isBlobUrl: true, mimeType, message: null, isEmbeddable: false }
            } catch (err) {
                console.warn('[ME-LABEL] Falha ao criar blob URL, usando print_url:', err)
            }
        }

        // Prioridade 3: print_url — URL externa do ME (não embeddable)
        if (!data?.data?.print_url) {
            throw new Error('URL da etiqueta não retornada pelo Melhor Envio')
        }

        if (data?.data?.debug) {
            console.warn('[ME-LABEL] PDF nao obtido. Debug tentativas:', JSON.stringify(data.data.debug, null, 2))
        }
        console.log('[ME-LABEL] print_url (fallback externo):', data.data.print_url, '| Fonte:', data?.data?.source)
        return { url: data.data.print_url as string, isBlobUrl: false, mimeType: null, message: null, isEmbeddable: false }
    }

    const downloadShippingLabelPDF = async (orderId: string, _fileName?: string): Promise<{ url: string | null; isBlobUrl: boolean; mimeType: string | null; message: string | null; isEmbeddable: boolean }> => {
        return await getShippingLabelPDF(orderId)
    }

    const downloadContentDeclarationPDF = async (orderId: string): Promise<{ url: string | null; isBlobUrl: boolean; mimeType: string | null; message: string | null; isEmbeddable: boolean }> => {
        console.log('[DACE] downloadContentDeclarationPDF chamado para:', orderId);
        const { data, error } = await supabase.functions.invoke('me-content-declaration', {
            body: { order_id: orderId }
        });

        if (error) {
            console.error('[DACE] Erro da invocação:', error);
            throw new Error(`Erro ao gerar declaração de conteúdo: ${error.message}`);
        }

        if (!data?.success) {
            console.warn('[DACE] success=false:', data?.error, data?.message);
            return { url: null, isBlobUrl: false, mimeType: null, message: data?.message || 'Não foi possível gerar a declaração de conteúdo.', isEmbeddable: false };
        }

        // Prioridade 1: storage_url — embeddable no modal
        if (data?.data?.storage_url) {
            console.log('[DACE] storage_url recebida | Fonte:', data?.data?.source);
            return { url: data.data.storage_url as string, isBlobUrl: false, mimeType: 'application/pdf', message: null, isEmbeddable: true };
        }

        // Prioridade 2: pdf_base64 (fallback se upload falhou)
        if (data?.data?.pdf_base64) {
            try {
                const mimeType = 'application/pdf';
                const byteString = atob(data.data.pdf_base64);
                const byteArray = new Uint8Array(byteString.length);
                for (let i = 0; i < byteString.length; i++) byteArray[i] = byteString.charCodeAt(i);
                const blob = new Blob([byteArray], { type: mimeType });
                const blobUrl = URL.createObjectURL(blob);
                console.log('[DACE] blob URL criada (fallback base64)');
                return { url: blobUrl, isBlobUrl: true, mimeType, message: null, isEmbeddable: false };
            } catch (err) {
                console.warn('[DACE] Falha ao criar blob URL:', err);
            }
        }

        return { url: null, isBlobUrl: false, mimeType: null, message: 'Declaração não retornada pelo servidor.', isEmbeddable: false };
    }

    const purchaseShippingLabel = async (orderId: string): Promise<PurchaseShippingLabelResponse> => {
        // Debug: Verificar se orderId está sendo passado corretamente
        console.log('🚀 purchaseShippingLabel chamado com:', { orderId, tipo: typeof orderId });
        
        if (!orderId) {
            console.error('❌ orderId está vazio ou undefined!');
            throw new Error('Order ID é obrigatório para comprar etiqueta');
        }

        const payload = {
            order_id: orderId
        };
        
        console.log('📤 Enviando para me-shipping-purchase:', payload);

        const { data, error } = await supabase.functions.invoke('me-shipping-purchase', {
            body: payload
        });

        console.log('📥 Resposta recebida:', { data, error });

        if (error) {
            // Extrair mensagem real do corpo da resposta (erro 4xx/5xx da Edge Function)
            let detail = error.message;
            try {
                const body = await (error as any).context?.json?.();
                if (typeof body?.message === 'string') detail = body.message;
                else if (typeof body?.details === 'string') detail = body.details;
                else if (typeof body?.error === 'string') detail = body.error;
                else if (body?.message || body?.details || body?.error) detail = JSON.stringify(body?.message || body?.details || body?.error);
                console.error('❌ Detalhe do erro da Edge Function:', body);
            } catch { /* corpo não é JSON, usar mensagem padrão */ }
            console.error('❌ Erro na chamada:', error);
            throw new Error(`Erro ao comprar etiqueta: ${detail}`);
        }

        if (!data?.success) {
            console.error('❌ Erro no processamento:', data);
            throw new Error(data?.message || 'Erro ao processar compra da etiqueta');
        }

        console.log('✅ Etiqueta comprada com sucesso:', data.data);
        return data.data;
    }

    /**
     * Busca o ponto de coleta mais próximo do vendedor para o método de envio do pedido.
     */
    const getPickupPoints = useCallback(async (orderId: string) => {
        const { data, error } = await supabase.functions.invoke('me-pickup-points', {
            body: { order_id: orderId },
        });
        if (error) {
            console.error('[PICKUP] Erro ao buscar pontos de coleta:', error);
            throw new Error(error.message);
        }
        return data as {
            success: boolean;
            data: {
                carrier_name: string;
                service_name: string | null;
                origin_cep: string;
                agencies: Array<{
                    name: string;
                    address: string;
                    city: string;
                    state: string;
                    postal_code: string;
                    phone?: string;
                }>;
                fallback_url: string;
                fallback_label: string;
                maps_search_url: string;
            } | null;
            message?: string;
        };
    }, []);

    return {
        getShippingLabelPDF,
        downloadShippingLabelPDF,
        downloadContentDeclarationPDF,
        purchaseShippingLabel,
        getShippingQuotes,
        getPickupPoints,
    }
}

    export default useMelhorEnvio