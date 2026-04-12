import { describe, it, expect } from 'vitest';
import { templates } from '../templates';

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
    trackOrderUrl: 'https://www.modifybr.com.br/minha-conta/pedidos',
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
    reviewUrl: 'https://www.modifybr.com.br/minha-conta/pedidos/123/review',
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
    salesUrl: 'https://www.modifybr.com.br/vendedor/pedidos',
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
    trackOrderUrl: 'https://www.modifybr.com.br/minha-conta/pedidos',
  },
  buyer_review_reminder: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-002',
    nome_marca: 'Loja Demo',
    reviewUrl: 'https://www.modifybr.com.br/minha-conta/pedidos/123',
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
    exploreUrl: 'https://www.modifybr.com.br/moda-feminina?sort=newest',
  },
  buyer_pix_pending: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-003',
    valor_total: '149,90',
    pix_qr_code: '00020126580014br.gov.bcb.pix0136exemplo',
    pix_ticket_url: 'https://www.mercadopago.com.br/payments/123/ticket',
    pix_expires_at: new Date(Date.now() + 1800000).toISOString(),
    pix_page_url: 'https://www.modifybr.com.br/pedido/123/pix?token=abc',
  },
  buyer_pix_expired: {
    nome_cliente: 'João',
    numero_pedido: 'ORD-2024-003',
    valor_total: '149,90',
    pix_page_url: 'https://www.modifybr.com.br/pedido/123/pix?token=abc',
  },
  buyer_abandoned_cart: {
    nome_cliente: 'Maria',
    items: [
      { product_name: 'Camiseta Básica', product_image: 'https://exemplo.com/img.jpg', price: 89.9, seller_name: 'Loja Demo', color_name: 'Branco', size: 'M', quantity: 1 },
      { product_name: 'Calça Jeans', product_image: 'https://exemplo.com/img2.jpg', price: 159.9, seller_name: 'Loja Demo', quantity: 2 },
    ],
    coupons: [
      { seller_name: 'Loja Demo', code: 'VOLTA10', discount_type: 'percentage', discount_value: 10 },
    ],
    recovery_url: 'https://www.modifybr.com.br/?recover=token-123',
  },
  buyer_segment_coupon: {
    nome_cliente: 'Maria',
    nome_marca: 'Loja Demo',
    codigo_cupom: 'VOLTA15',
    desconto_texto: '15% de desconto',
    condicoes_texto: 'Válido até 30/12/2026. Uso único e pessoal',
    mensagem_tipo: 'reengajamento',
    loja_url: 'https://www.modifybr.com.br/loja/demo',
  },
};

describe('Email templates smoke tests', () => {
  const templateKeys = Object.keys(templates);

  it('has exactly 28 templates', () => {
    expect(templateKeys).toHaveLength(28);
  });

  templateKeys.forEach((key) => {
    describe(key, () => {
      it('returns { subject, html, text } with non-empty values', () => {
        const fn = templates[key as keyof typeof templates];
        const data = MOCK_DATA[key] ?? {};
        const result = fn(data as never);
        expect(result).toHaveProperty('subject');
        expect(result).toHaveProperty('html');
        expect(result).toHaveProperty('text');
        expect(result.subject.length).toBeGreaterThan(0);
        expect(result.html.length).toBeGreaterThan(0);
        expect(result.text.length).toBeGreaterThan(0);
      });

      it('html contains preheader', () => {
        const fn = templates[key as keyof typeof templates];
        const data = MOCK_DATA[key] ?? {};
        const result = fn(data as never);
        expect(result.html).toContain('mso-hide:all');
      });

      it('html contains category tag', () => {
        const fn = templates[key as keyof typeof templates];
        const data = MOCK_DATA[key] ?? {};
        const result = fn(data as never);
        const tags = ['Conta', 'Suporte', 'Pedido', 'Envio', 'Vendas', 'Sua Loja', 'Novidades', 'Pagamento', 'Carrinho'];
        const hasTag = tags.some((tag) => result.html.includes(tag));
        expect(hasTag).toBe(true);
      });

      it('html contains MODIFY wordmark', () => {
        const fn = templates[key as keyof typeof templates];
        const data = MOCK_DATA[key] ?? {};
        const result = fn(data as never);
        expect(result.html).toContain('MODIFY');
      });

      it('html is under 80KB', () => {
        const fn = templates[key as keyof typeof templates];
        const data = MOCK_DATA[key] ?? {};
        const result = fn(data as never);
        const size = new TextEncoder().encode(result.html).length;
        expect(size).toBeLessThan(80 * 1024);
      });
    });
  });
});
