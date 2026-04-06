/**
 * Página de preview dos templates de email (apenas desenvolvimento).
 * Acesse em: /dev/email-preview (com npm run dev).
 */

import { useState, useMemo } from 'react';
import { templates } from '@utils/email';

const TEMPLATE_KEYS = [
  'verification',
  'password_reset',
  'welcome',
  'support_ticket',
  'seller_new_sale',
  'order_invoice',
  'seller_welcome',
  'buyer_order_confirmation',
  'buyer_order_shipped',
  'buyer_order_delivered',
  'seller_shipping_label_reminder',
  'seller_post_reminder',
  'seller_post_reminder_urgent',
  'seller_shipment_confirmed',
  'seller_order_delivered',
  'seller_order_cancellation',
  'buyer_order_update_cancellation',
  'buyer_review_reminder',
  'seller_activation_nudge',
  'seller_first_product',
  'seller_reengagement',
  'seller_ticket_resolved',
  'buyer_ticket_resolved',
  'buyer_reengagement',
  'buyer_pix_pending',
  'buyer_pix_expired',
  'buyer_abandoned_cart',
  'buyer_segment_coupon_reengajamento',
  'buyer_segment_coupon_boas_vindas',
  'buyer_segment_coupon_fidelidade',
  'buyer_segment_coupon_geral',
] as const;

const MOCK_DATA: Record<string, Record<string, unknown>> = {
  verification: {
    email: 'teste@modifybr.com.br',
    token: 'token-exemplo-123',
    fallbackCode: '123456',
  },
  password_reset: {
    email: 'teste@modifybr.com.br',
    code: '654321',
  },
  welcome: {
    email: 'teste@modifybr.com.br',
    name: 'Maria',
  },
  support_ticket: {
    email: 'cliente@teste.com',
    ticketNumber: '42',
    subject: 'Dúvida sobre pedido',
    category: 'Pedido',
    userName: 'João Silva',
    userEmail: 'cliente@teste.com',
    userType: 'Cliente',
    description: 'Gostaria de saber quando meu pedido será enviado. Obrigado!',
    orderId: 'ORD-001',
  },
  seller_new_sale: {
    email: 'vendedor@modifybr.com.br',
    orderNumber: 'ORD-2024-001',
    sellerName: 'Loja Demo',
    customerName: 'Maria',
    totalAmount: 199.9,
    subtotal: 179.9,
    shippingCost: 20,
    discountAmount: 0,
    orderDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'PIX',
    paymentStatus: 'Pago',
    items: [
      { productName: 'Camiseta Básica', quantity: 2, price: 89.95 },
      { productName: 'Calça Jeans', quantity: 1, price: 159.9 },
    ],
    customerNotes: 'Entregar de manhã.',
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  order_invoice: {
    email: 'cliente@teste.com',
    orderNumber: 'ORD-2024-001',
    customerName: 'Maria',
    invoiceUrl: 'https://exemplo.com/nfe-001.pdf',
    invoiceFileName: 'NF-e-001.pdf',
  },
  seller_welcome: {
    nome_seller: 'Maria',
    dashboardUrl: 'https://www.modifybr.com.br/vendedor',
  },
  buyer_order_confirmation: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-001',
    nome_marca: 'Loja Demo',
    valor_total: '199,90',
    endereco_entrega: 'Rua Exemplo, 123\nBairro Centro\nSão Paulo - SP\n01234-567',
    trackOrderUrl: 'https://www.modifybr.com.br/user/orders',
    items: [
      { productName: 'Camiseta Básica', quantity: 2, size: 'M', color: 'Branco' },
      { productName: 'Calça Jeans', quantity: 1, size: '38', color: 'Azul' },
    ],
  },
  buyer_order_shipped: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-001',
    nome_marca: 'Loja Demo',
    transportadora: 'Correios PAC',
    codigo_rastreio: 'AB123456789BR',
    previsao_entrega: '5 dias úteis',
    trackUrl: 'https://www.melhorenvio.com.br/rastreio/AB123456789BR',
  },
  buyer_order_delivered: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-001',
    nome_marca: 'Loja Demo',
    reviewUrl: 'https://www.modifybr.com.br/user/orders/123/review',
  },
  seller_shipping_label_reminder: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  seller_post_reminder: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    status_etiqueta: 'Gerada' as const,
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  seller_post_reminder_urgent: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  seller_shipment_confirmed: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    codigo_rastreio: 'AB123456789BR',
    previsao_entrega: '5 dias úteis',
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  seller_order_delivered: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    nome_cliente: 'João Silva',
    data_entrega: '26/02/2025',
    salesUrl: 'https://www.modifybr.com.br/vendedor',
  },
  seller_order_cancellation: {
    nome_seller: 'Maria',
    numero_pedido: 'ORD-2024-002',
    tipo_evento: 'Cancelado' as const,
    motivo: 'Solicitação do cliente',
    orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
  },
  buyer_order_update_cancellation: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-002',
    tipo_evento: 'Devolução em andamento' as const,
    trackOrderUrl: 'https://www.modifybr.com.br/user/orders',
  },
  buyer_review_reminder: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-002',
    nome_marca: 'Loja Demo',
    reviewUrl: 'https://www.modifybr.com.br/user/orders/123',
  },
  seller_activation_nudge: {
    nome_seller: 'Maria',
    addProductUrl: 'https://www.modifybr.com.br/vendedor/produtos/novo',
  },
  seller_first_product: {
    nome_seller: 'Maria',
    addProductUrl: 'https://www.modifybr.com.br/vendedor/produtos/novo',
  },
  seller_reengagement: {
    nome_seller: 'Maria',
    dashboardUrl: 'https://www.modifybr.com.br/vendedor',
  },
  seller_ticket_resolved: {
    nome_seller: 'Maria',
    numero_ticket: '42',
    assunto_ticket: 'Dúvida sobre envio',
  },
  buyer_ticket_resolved: {
    nome_cliente: 'João',
    numero_ticket: '43',
    assunto_ticket: 'Rastreio do pedido',
  },
  buyer_reengagement: {
    nome_cliente: 'João',
    exploreUrl: 'https://www.modifybr.com.br/novidades',
  },
  buyer_pix_pending: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-003',
    valor_total: '149,90',
    pix_qr_code: '00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890520400005303986540514990055802BR5925MODIFY COMERCIO LTDA6009SAO PAULO62070503***6304ABCD',
    pix_ticket_url: 'https://www.mercadopago.com.br/payments/123456/ticket',
    pix_expires_at: new Date(Date.now() + 1800000).toISOString(),
    pix_page_url: 'https://www.modifybr.com.br/pedido/abc-123/pix?token=token-exemplo',
  },
  buyer_pix_expired: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-003',
    valor_total: '149,90',
    pix_page_url: 'https://www.modifybr.com.br/pedido/abc-123/pix?token=token-exemplo',
  },
  buyer_abandoned_cart: {
    nome_cliente: 'Maria',
    items: [
      { product_name: 'Vestido Floral Midi', product_image: 'https://placehold.co/120x120/e6a57e/fff?text=Vestido', price: 189.9, seller_name: 'Loja Florescer', color_name: 'Rosa', size: 'M', quantity: 1 },
      { product_name: 'Calça Wide Leg Jeans', product_image: 'https://placehold.co/120x120/1a1a1a/fff?text=Calca', price: 159.9, seller_name: 'Jeans & Co', size: '38', quantity: 1 },
      { product_name: 'Blusa Cropped Canelada', product_image: 'https://placehold.co/120x120/525252/fff?text=Blusa', price: 69.9, seller_name: 'Loja Florescer', color_name: 'Branco', size: 'P', quantity: 2 },
    ],
    coupons: [
      { seller_name: 'Loja Florescer', code: 'VOLTA10', discount_type: 'percentage', discount_value: 10 },
      { seller_name: 'Jeans & Co', code: 'FRETE20', discount_type: 'fixed', discount_value: 20, min_purchase_amount: 150 },
    ],
    recovery_url: 'https://www.modifybr.com.br/?recover=token-exemplo-123',
  },
  buyer_segment_coupon_reengajamento: {
    nome_cliente: 'Juliana',
    nome_marca: 'Atelier Rosa',
    codigo_cupom: 'VOLTA-K8P2',
    desconto_texto: '15% de desconto',
    condicoes_texto: 'Válido até 15/05/2026. Uso único e pessoal',
    mensagem_tipo: 'reengajamento',
    loja_url: 'https://www.modifybr.com.br/loja/atelier-rosa',
  },
  buyer_segment_coupon_boas_vindas: {
    nome_cliente: 'Carolina',
    nome_marca: 'Florescer Store',
    codigo_cupom: 'BEM-V4N9',
    desconto_texto: 'R$ 20,00 de desconto',
    condicoes_texto: 'Válido até 30/04/2026. Compra mínima: R$ 100,00. Uso único e pessoal',
    mensagem_tipo: 'boas_vindas',
    loja_url: 'https://www.modifybr.com.br/loja/florescer-store',
  },
  buyer_segment_coupon_fidelidade: {
    nome_cliente: 'Fernanda',
    nome_marca: 'Maré Alta',
    codigo_cupom: 'VIP-R7M3',
    desconto_texto: 'Frete grátis',
    condicoes_texto: 'Válido até 10/05/2026. Uso único e pessoal',
    mensagem_tipo: 'fidelidade',
    loja_url: 'https://www.modifybr.com.br/loja/mare-alta',
  },
  buyer_segment_coupon_geral: {
    nome_cliente: 'Amanda',
    nome_marca: 'Costura Fina',
    codigo_cupom: 'PROMO-A5B8',
    desconto_texto: '10% de desconto',
    condicoes_texto: 'Válido até 20/05/2026. Compra mínima: R$ 80,00. Uso único e pessoal',
    mensagem_tipo: 'geral',
    loja_url: 'https://www.modifybr.com.br/loja/costura-fina',
  },
};

const TEMPLATE_LABELS: Record<string, string> = {
  verification: '[Conta] Verificação de email',
  password_reset: '[Conta] Recuperação de senha',
  welcome: '[Conta] Boas-vindas',
  support_ticket: '[Suporte] Ticket de suporte',
  seller_new_sale: '[Vendas] Nova venda',
  order_invoice: '[Pedido] NF-e',
  seller_welcome: '[Sua Loja] Welcome Seller',
  buyer_order_confirmation: '[Pedido] Confirmação pedido',
  buyer_order_shipped: '[Envio] Pedido enviado + rastreio',
  buyer_order_delivered: '[Pedido] Pedido entregue',
  seller_shipping_label_reminder: '[Envio] Lembrete etiqueta (12h)',
  seller_post_reminder: '[Envio] Falta postar (30h)',
  seller_post_reminder_urgent: '[Envio] Último aviso (44h)',
  seller_shipment_confirmed: '[Envio] Envio confirmado',
  seller_order_delivered: '[Vendas] Pedido entregue seller',
  seller_order_cancellation: '[Vendas] Cancelamento seller',
  buyer_order_update_cancellation: '[Pedido] Cancelamento buyer',
  buyer_review_reminder: '[Novidades] Lembrete avaliar',
  seller_activation_nudge: '[Sua Loja] Nudge ativação (3d)',
  seller_first_product: '[Sua Loja] Primeiro produto',
  seller_reengagement: '[Sua Loja] Reengajamento (30d)',
  seller_ticket_resolved: '[Suporte] Ticket resolvido seller',
  buyer_ticket_resolved: '[Suporte] Ticket resolvido buyer',
  buyer_reengagement: '[Novidades] Reengajamento (45d)',
  buyer_pix_pending: '[Pagamento] PIX Pendente',
  buyer_pix_expired: '[Pagamento] PIX Expirado',
  buyer_abandoned_cart: '[Carrinho] Carrinho Abandonado',
  buyer_segment_coupon_reengajamento: '[Campanha] Cupom Reengajamento',
  buyer_segment_coupon_boas_vindas: '[Campanha] Cupom Boas-vindas',
  buyer_segment_coupon_fidelidade: '[Campanha] Cupom Fidelidade',
  buyer_segment_coupon_geral: '[Campanha] Cupom Geral',
};

export function EmailPreviewPage() {
  const [selected, setSelected] = useState<string>(TEMPLATE_KEYS[0]);
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');

  const preview = useMemo(() => {
    // Campaign coupon variants map to the same template
    const templateKey = selected.startsWith('buyer_segment_coupon_')
      ? 'buyer_segment_coupon'
      : selected;
    const fn = templates[templateKey as keyof typeof templates];
    const data = MOCK_DATA[selected] ?? {};
    if (!fn) return null;
    try {
      return fn(data as never);
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [selected]);

  const isDev = import.meta.env.DEV;

  if (!isDev) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h1>Preview de emails</h1>
        <p>Disponível apenas em desenvolvimento.</p>
        <p>Execute <code>npm run dev</code> e acesse <strong>/dev/email-preview</strong>.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'sans-serif' }}>
      <aside
        style={{
          width: 260,
          padding: 16,
          borderRight: '1px solid #e5e5e5',
          background: '#fafafa',
        }}
      >
        <h2 style={{ margin: '0 0 16px 0', fontSize: 18 }}>Templates</h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {TEMPLATE_KEYS.map((key) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => setSelected(key)}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '10px 12px',
                  marginBottom: 4,
                  textAlign: 'left',
                  border: selected === key ? '2px solid #e6a57e' : '1px solid #e5e5e5',
                  borderRadius: 6,
                  background: selected === key ? '#FFF8F4' : 'white',
                  cursor: 'pointer',
                  fontWeight: selected === key ? 600 : 400,
                }}
              >
                {TEMPLATE_LABELS[key] ?? key}
              </button>
            </li>
          ))}
        </ul>
        {preview && (
          <div style={{ marginTop: 16, fontSize: 12, color: '#666' }}>
            <strong>Assunto:</strong>
            <div style={{ wordBreak: 'break-word' }}>{preview.subject}</div>
          </div>
        )}
      </aside>
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #e5e5e5',
            background: '#f5f5f5',
            fontSize: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>Visualização (como no cliente de email)</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => setViewMode('desktop')}
              style={{
                padding: '6px 12px',
                border: viewMode === 'desktop' ? '2px solid #e6a57e' : '1px solid #d0d0d0',
                borderRadius: 4,
                background: viewMode === 'desktop' ? '#FFF8F4' : 'white',
                cursor: 'pointer',
                fontWeight: viewMode === 'desktop' ? 600 : 400,
                fontSize: 13,
              }}
            >
              Desktop (600px)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('mobile')}
              style={{
                padding: '6px 12px',
                border: viewMode === 'mobile' ? '2px solid #e6a57e' : '1px solid #d0d0d0',
                borderRadius: 4,
                background: viewMode === 'mobile' ? '#FFF8F4' : 'white',
                cursor: 'pointer',
                fontWeight: viewMode === 'mobile' ? 600 : 400,
                fontSize: 13,
              }}
            >
              Mobile (375px)
            </button>
          </div>
        </div>
        <div style={{ flex: 1, padding: 24, background: '#e5e5e5', overflow: 'auto' }}>
          {preview ? (
            <iframe
              title="Preview do email"
              srcDoc={preview.html}
              style={{
                width: viewMode === 'desktop' ? 660 : 375,
                height: 720,
                border: '1px solid #ccc',
                borderRadius: 8,
                background: 'white',
                margin: '0 auto',
                display: 'block',
              }}
              sandbox="allow-same-origin allow-scripts"
            />
          ) : (
            <div style={{ padding: 24 }}>Selecione um template.</div>
          )}
        </div>
      </main>
    </div>
  );
}
