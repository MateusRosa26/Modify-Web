// Deno script para enviar emails de teste (S6 + B4) renderizados com os
// templates polidos. Util para validar layout em producao sem precisar
// criar um pedido real.
//
// Uso (na raiz do projeto):
//   set -a; source .env; set +a; \
//   deno run --allow-net --allow-env scripts/send-test-emails.ts <email-destino>

import { sellerNewSaleTemplate } from '../supabase/functions/_shared/email/templates/seller-new-sale.ts';
import { buyerOrderConfirmationTemplate } from '../supabase/functions/_shared/email/templates/buyer-order-confirmation.ts';

const TO = Deno.args[0];
if (!TO) {
  console.error('Uso: deno run --allow-net --allow-env scripts/send-test-emails.ts <email>');
  Deno.exit(1);
}

const ANON_KEY = Deno.env.get('VITE_SUPABASE_ANON_KEY');
if (!ANON_KEY) {
  console.error('VITE_SUPABASE_ANON_KEY nao definida no env');
  Deno.exit(2);
}

const SEND_URL = 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/send-email';

const s6 = sellerNewSaleTemplate({
  orderNumber: 'TEST-001',
  sellerName: 'Loja Demo',
  customerName: 'Mateus',
  totalAmount: 199.9,
  subtotal: 179.9,
  shippingCost: 20,
  discountAmount: 0,
  orderDate: new Date().toISOString(),
  paymentMethod: 'PIX',
  paymentStatus: 'Pago',
  items: [
    { productName: 'Camiseta Basica', quantity: 2, price: 89.95 },
    { productName: 'Calca Jeans', quantity: 1, price: 159.9 },
  ],
  customerNotes: 'Entregar pela manha.',
  orderUrl: 'https://www.modifybr.com.br/vendedor/pedidos?orderId=TEST-001',
});

const b4 = buyerOrderConfirmationTemplate({
  nome_cliente: 'Mateus',
  numero_pedido: 'TEST-001',
  nome_marca: 'Loja Demo',
  valor_total: '199,90',
  endereco_entrega: 'Rua Exemplo, 123\nCentro\nSao Paulo - SP\n01234-567',
  trackOrderUrl: 'https://www.modifybr.com.br/minha-conta/pedidos/TEST-001',
  items: [
    { productName: 'Camiseta Basica', quantity: 2, size: 'M', color: 'Branco' },
    { productName: 'Calca Jeans', quantity: 1, size: '38', color: 'Azul' },
  ],
});

async function send(label: string, t: { subject: string; html: string; text: string }) {
  const subject = `[TESTE] ${t.subject}`;
  const res = await fetch(SEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ANON_KEY}`,
      'apikey': ANON_KEY!,
    },
    body: JSON.stringify({ to: TO, subject, html: t.html, text: t.text }),
  });
  const body = await res.text();
  console.log(`[${label}] status=${res.status} body=${body.slice(0, 300)}`);
}

await send('S6', s6);
await send('B4', b4);
