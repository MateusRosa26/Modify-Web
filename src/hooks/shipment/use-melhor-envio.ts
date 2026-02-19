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




    /** Itens do carrinho com product_id e quantity para cotação usar peso e dimensões cadastrados do produto. */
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
            console.error('getShippingQuotes error:', error);
            return { success: false, data: error.message };
        }

        // Edge Function retorna body { success: true, data: { cheapest, fastest } }; unwrap para o consumidor
        const payload = data && typeof data === 'object' && 'data' in data ? (data as { data: unknown }).data : data;
        return { success: true, data: payload ?? null };
    }, [])

    const getShippingLabelPDF = async (orderId: string): Promise<string> => {
        const { data, error } = await supabase.functions.invoke('me-shipping-label-pdf', {
            body: {
                order_id: orderId
            }
        })

        if (error) {
            throw new Error(`Erro ao gerar etiqueta: ${error.message}`)
        }

        if (!data) {
            throw new Error('Nenhum dado de PDF foi recebido')
        }

        const blob = new Blob([data], { type: 'application/pdf' })
        const pdfUrl = URL.createObjectURL(blob)

        return pdfUrl
    }

    const downloadShippingLabelPDF = async (orderId: string, fileName?: string): Promise<void> => {
        const pdfUrl = await getShippingLabelPDF(orderId)

        const link = document.createElement('a')
        link.href = pdfUrl
        link.download = fileName || `etiqueta-pedido-${orderId}.pdf`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        // Liberar o objeto URL após o download
        setTimeout(() => {
            URL.revokeObjectURL(pdfUrl)
        }, 100)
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
            console.error('❌ Erro na chamada:', error);
            throw new Error(`Erro ao comprar etiqueta: ${error.message}`);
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