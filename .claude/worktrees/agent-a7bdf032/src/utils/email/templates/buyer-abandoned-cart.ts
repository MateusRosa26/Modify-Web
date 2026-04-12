/**
 * Template: Carrinho Abandonado para o comprador
 * Gatilho: Cron check-abandoned-carts (carrinho inativo >6h, cooldown 7 dias).
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface AbandonedCartItem {
  product_name: string;
  product_image: string;
  price: number;
  seller_name: string;
  color_name?: string;
  size?: string;
  quantity: number;
}

export interface AbandonedCartCoupon {
  seller_name: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  valid_until?: string;
  min_purchase_amount?: number;
}

export interface BuyerAbandonedCartEmailData {
  nome_cliente: string;
  items: AbandonedCartItem[];
  coupons: AbandonedCartCoupon[];
  recovery_url: string;
}

function formatPrice(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function buildItemsHtml(items: AbandonedCartItem[]): string {
  return items.map((item) => {
    const details: string[] = [];
    if (item.color_name) details.push(`Cor: ${escapeHtml(item.color_name)}`);
    if (item.size) details.push(`Tam: ${escapeHtml(item.size)}`);
    details.push(`Qtd: ${item.quantity}`);

    return `<tr>
      <td style="padding:12px;border-bottom:1px solid #f0f0f0;" width="60">
        <img src="${escapeHtml(item.product_image || '')}" alt="${escapeHtml(item.product_name)}" width="60" height="60" style="border-radius:6px;object-fit:cover;display:block;" />
      </td>
      <td style="padding:12px;border-bottom:1px solid #f0f0f0;vertical-align:middle;">
        <p style="margin:0 0 2px;font-weight:600;color:#1a1a1a;font-size:14px;">${escapeHtml(item.product_name)}</p>
        <p style="margin:0 0 2px;color:#a3a3a3;font-size:11px;">${escapeHtml(item.seller_name)}</p>
        <p style="margin:0;color:#737373;font-size:12px;">${details.join(' · ')}</p>
      </td>
      <td style="padding:12px;border-bottom:1px solid #f0f0f0;vertical-align:middle;text-align:right;white-space:nowrap;">
        <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:14px;">R$ ${formatPrice(item.price)}</p>
      </td>
    </tr>`;
  }).join('');
}

function buildCouponsHtml(coupons: AbandonedCartCoupon[]): string {
  if (coupons.length === 0) return '';

  return coupons.map((c) => {
    const discount = c.discount_type === 'percentage'
      ? `${c.discount_value}% de desconto`
      : `R$ ${formatPrice(c.discount_value)} de desconto`;

    const rules: string[] = [];
    if (c.valid_until) {
      rules.push(`Válido até ${new Date(c.valid_until).toLocaleDateString('pt-BR')}`);
    }
    if (c.min_purchase_amount) {
      rules.push(`Compra mínima: R$ ${formatPrice(c.min_purchase_amount)}`);
    }

    return `
      <div style="background:#fff8f0;border:1px solid #e6a57e;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:0 0 6px;color:#525252;font-size:13px;">
          A loja <strong style="color:#1a1a1a;">${escapeHtml(c.seller_name)}</strong> tem um presente pra você!
        </p>
        <p style="margin:0 0 6px;font-size:16px;font-weight:700;color:#e6a57e;">
          Use o cupom <span style="background:#1a1a1a;color:#ffffff;padding:2px 8px;border-radius:4px;font-size:13px;">${escapeHtml(c.code)}</span> e ganhe ${discount}!
        </p>
        ${rules.length > 0 ? `<p style="margin:0;color:#a3a3a3;font-size:11px;">${rules.join(' · ')}</p>` : ''}
      </div>`;
  }).join('');
}

export function buyerAbandonedCartTemplate(data: BuyerAbandonedCartEmailData): EmailTemplate {
  const { nome_cliente, items, coupons, recovery_url } = data;

  const contentHtml = `
    <h2 style="color:#1a1a1a;font-size:20px;margin:0 0 8px;">Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p style="color:#525252;margin:0 0 20px;">Você deixou alguns itens no seu carrinho. Eles ainda estão esperando por você!</p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
      ${buildItemsHtml(items)}
    </table>

    ${buildCouponsHtml(coupons)}

    <div style="text-align:center;margin:28px 0;">
      ${buildCtaButton('Voltar ao meu carrinho', recovery_url, '#e6a57e')}
    </div>
  `;

  const html = wrapEmailLayout({
    title: 'Seu carrinho está esperando',
    preheader: `${nome_cliente}, você deixou itens no carrinho! Volte e finalize sua compra.`,
    categoryTag: 'Carrinho',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: true,
  });

  let text = `Olá, ${nome_cliente}!\n\nVocê deixou itens no seu carrinho:\n\n`;
  text += items.map((i) => `- ${i.product_name} (${i.seller_name}) — ${i.quantity}x — R$ ${formatPrice(i.price)}`).join('\n');
  if (coupons.length > 0) {
    text += '\n\n';
    text += coupons.map((c) => {
      const discount = c.discount_type === 'percentage' ? `${c.discount_value}%` : `R$ ${formatPrice(c.discount_value)}`;
      return `Cupom da loja ${c.seller_name}: ${c.code} (${discount})`;
    }).join('\n');
  }
  text += `\n\nVolte ao seu carrinho: ${recovery_url}\n\nEquipe Modify`;

  return { subject: 'Seu carrinho está esperando por você!', html, text };
}
