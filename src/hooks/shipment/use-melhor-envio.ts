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
        console.log('[ME-QUOTE] Chamada: enviando', items.length, 'itens, product_ids:', productIds.length, items);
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

        // Edge Function retorna body { success: true, data: { cheapest, fastest }, _debug? }; unwrap para o consumidor
        const debug = data && typeof data === 'object' && '_debug' in data ? (data as { _debug?: unknown })._debug : null;
        const debugMsg = debug != null ? JSON.stringify(debug) : '(_debug ausente)';
        console.log('[ME-QUOTE] Cotação OK. Itens enviados ao backend:', debugMsg);
        const payload = data && typeof data === 'object' && 'data' in data ? (data as { data: unknown }).data : data;
        return { success: true, data: payload ?? null };
    }, [])

    const getShippingLabelPDF = async (orderId: string): Promise<{ url: string | null; message: string | null }> => {
        const { data, error } = await supabase.functions.invoke('me-shipping-label', {
            body: {
                order_id: orderId
            }
        })

        if (error) {
            throw new Error(`Erro ao gerar etiqueta: ${error.message}`)
        }

        // Caso específico: etiqueta não encontrada via API — retorna mensagem sem lançar erro
        if (!data?.success && data?.error === 'label_url_not_found') {
            return { url: null, message: data.message || 'Não foi possível obter a etiqueta via API.' }
        }

        if (!data?.success || !data?.data?.print_url) {
            throw new Error(data?.message || 'URL da etiqueta não retornada pelo Melhor Envio')
        }

        return { url: data.data.print_url as string, message: null }
    }

    const downloadShippingLabelPDF = async (orderId: string, _fileName?: string): Promise<{ url: string | null; message: string | null }> => {
        return await getShippingLabelPDF(orderId)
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

    return {
        getShippingLabelPDF,
        downloadShippingLabelPDF,
        purchaseShippingLabel,
        getShippingQuotes
    }
}

    export default useMelhorEnvio