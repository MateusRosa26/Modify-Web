import { supabase } from "@/lib/supabase"

interface PurchaseShippingLabelResponse {
    me_order_id: string
    me_label_id: string
    shipment_ids: string[]
    order_id: string
    status: string
}

const useMelhorEnvio = () => {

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
        const { data, error } = await supabase.functions.invoke('me-shipping-purchase', {
            body: {
                order_id: orderId
            }
        })

        if (error) {
            throw new Error(`Erro ao comprar etiqueta: ${error.message}`)
        }

        if (!data?.success) {
            throw new Error(data?.message || 'Erro ao processar compra da etiqueta')
        }

        return data.data
    }

    return {
        getShippingLabelPDF,
        downloadShippingLabelPDF,
        purchaseShippingLabel
    }
}

    export default useMelhorEnvio