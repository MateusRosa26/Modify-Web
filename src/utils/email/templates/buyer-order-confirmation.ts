/**
 * Template B4: Confirmação de Pedido para o comprador
 * Gatilho: Pagamento aprovado pelo Mercado Pago (mesmo trigger que S6).
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerOrderConfirmationEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_produto: string;
  nome_marca: string;
  valor_total: string;
  endereco_entrega: string;
  trackOrderUrl?: string;
}

export interface BuyerOrderConfirmationEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function buyerOrderConfirmationTemplate(data: BuyerOrderConfirmationEmailData): BuyerOrderConfirmationEmailTemplate {
  const { nome_cliente, numero_pedido, nome_produto, nome_marca, valor_total, endereco_entrega, trackOrderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com.br';
  const url = trackOrderUrl || `${appUrl}/user/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_cliente}!</h2>
    <p>Seu pedido foi confirmado com sucesso. Aqui está o resumo:</p>
    <div class="order-info" style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p><strong>Pedido:</strong> #${numero_pedido}</p>
      <p><strong>Produto(s):</strong> ${nome_produto}</p>
      <p><strong>Marca:</strong> ${nome_marca}</p>
      <p><strong>Valor total:</strong> R$ ${valor_total}</p>
      <p><strong>Endereço de entrega:</strong><br>${endereco_entrega.replace(/\n/g, '<br>')}</p>
    </div>
    <p><strong>O que acontece agora?</strong></p>
    <ol>
      <li>O vendedor vai preparar seu pedido e emitir a nota fiscal</li>
      <li>Você receberá a NF-e por e-mail assim que ela estiver pronta</li>
      <li>Quando o pedido for enviado, você receberá o código de rastreio</li>
    </ol>
    <div style="text-align: center;">
      <a href="${url}" class="button">Acompanhar meu pedido</a>
    </div>
    <p>Obrigado por escolher a Modify e apoiar marcas independentes.</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} confirmado`,
    headerTitle: 'Pedido confirmado!',
    headerSubtitle: `Sua compra na Modify — #${numero_pedido}`,
    contentHtml,
    customStyles: '.order-info p { margin: 8px 0; }',
  });

  return {
    subject: `Pedido confirmado! Sua compra na Modify — #${numero_pedido}`,
    html,
    text: `
Olá, ${nome_cliente}!

Seu pedido foi confirmado com sucesso. Aqui está o resumo:

Pedido: #${numero_pedido}
Produto(s): ${nome_produto}
Marca: ${nome_marca}
Valor total: R$ ${valor_total}
Endereço de entrega: ${endereco_entrega}

O que acontece agora?
1. O vendedor vai preparar seu pedido e emitir a nota fiscal
2. Você receberá a NF-e por e-mail assim que ela estiver pronta
3. Quando o pedido for enviado, você receberá o código de rastreio

Acompanhar pedido: ${url}

Obrigado por escolher a Modify e apoiar marcas independentes.

Equipe Modify
    `.trim(),
  };
}
