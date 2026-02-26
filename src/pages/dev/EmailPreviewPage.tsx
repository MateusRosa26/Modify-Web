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
    orderUrl: 'https://www.modifybr.com.br/seller/orders',
  },
  order_invoice: {
    email: 'cliente@teste.com',
    orderNumber: 'ORD-2024-001',
    customerName: 'Maria',
    invoiceUrl: 'https://exemplo.com/nfe-001.pdf',
    invoiceFileName: 'NF-e-001.pdf',
  },
};

const TEMPLATE_LABELS: Record<string, string> = {
  verification: 'Verificação de email',
  password_reset: 'Recuperação de senha',
  welcome: 'Boas-vindas',
  support_ticket: 'Ticket de suporte',
  seller_new_sale: 'Nova venda (vendedor)',
  order_invoice: 'NF-e (comprador)',
};

export function EmailPreviewPage() {
  const [selected, setSelected] = useState<string>(TEMPLATE_KEYS[0]);

  const preview = useMemo(() => {
    const fn = templates[selected as keyof typeof templates];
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
          }}
        >
          Visualização (como no cliente de email)
        </div>
        <div style={{ flex: 1, padding: 24, background: '#e5e5e5', overflow: 'auto' }}>
          {preview ? (
            <iframe
              title="Preview do email"
              srcDoc={preview.html}
              style={{
                width: '100%',
                maxWidth: 640,
                height: 720,
                border: '1px solid #ccc',
                borderRadius: 8,
                background: 'white',
                margin: '0 auto',
                display: 'block',
              }}
              sandbox="allow-same-origin"
            />
          ) : (
            <div style={{ padding: 24 }}>Selecione um template.</div>
          )}
        </div>
      </main>
    </div>
  );
}
