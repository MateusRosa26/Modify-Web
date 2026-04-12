# Templates PIX + Carrinho Abandonado — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrar os emails de PIX (pendente/expirado) e carrinho abandonado do HTML inline para o sistema padronizado de templates, e melhorar o gatilho de carrinho abandonado (6h + cooldown 7 dias).

**Architecture:** Criar templates usando `wrapEmailLayout`/`buildCtaButton` em `src/utils/email/templates/` (frontend) e duplicar em `supabase/functions/_shared/email/templates/` (edge functions, imports relativos com `.ts`). Refatorar as edge functions para importar os templates em vez de gerar HTML inline.

**Tech Stack:** TypeScript, Supabase Edge Functions (Deno), sistema de email Modify (`wrapEmailLayout`, `buildCtaButton`, `escapeHtml`), PostgreSQL (migration para RPC).

**Spec:** `docs/superpowers/specs/2026-03-27-pix-abandoned-cart-templates-design.md`

---

### Task 1: Melhorar template PIX Pendente (src)

**Files:**
- Modify: `src/utils/email/templates/buyer-pix-pending.ts`

- [ ] **Step 1: Adicionar link secundario "Acompanhar pagamento PIX"**

O template atual so tem o CTA primario e um link inline. Adicionar um link secundario estilizado abaixo do CTA, similar ao que o inline do `mp-process-payment` tem.

Em `src/utils/email/templates/buyer-pix-pending.ts`, substituir o bloco de CTA + link (linhas 50-54) por:

```ts
    <div style="text-align:center;margin:24px 0;">
      ${buildCtaButton('Ver QR Code no Mercado Pago', pix_ticket_url, '#e6a57e')}
    </div>

    <div style="text-align:center;margin:12px 0 24px 0;">
      ${buildCtaButton('Acompanhar pagamento PIX', pix_page_url, '#ffffff')}
    </div>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento, aguarde a confirmação automática.</p>
```

Nota: o segundo `buildCtaButton` com cor `#ffffff` nao vai funcionar bem pois o texto tambem e branco. Melhor usar um link estilizado inline:

```ts
    <div style="text-align:center;margin:24px 0;">
      ${buildCtaButton('Ver QR Code no Mercado Pago', pix_ticket_url, '#e6a57e')}
    </div>

    <p style="text-align:center;margin:12px 0 24px 0;">
      <a href="${escapeHtml(pix_page_url)}" style="color:#e6a57e;font-weight:600;font-size:14px;text-decoration:none;border:2px solid #e6a57e;border-radius:8px;padding:10px 24px;display:inline-block;">Acompanhar pagamento PIX</a>
    </p>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento, aguarde a confirmação automática.</p>
```

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: PASS sem erros

- [ ] **Step 3: Commit**

```bash
git add src/utils/email/templates/buyer-pix-pending.ts
git commit -m "feat(email): add secondary CTA to buyer-pix-pending template"
```

---

### Task 2: Criar template PIX Pendente para edge functions (_shared)

**Files:**
- Create: `supabase/functions/_shared/email/templates/buyer-pix-pending.ts`
- Modify: `supabase/functions/_shared/email/index.ts`

- [ ] **Step 1: Criar o template _shared**

Criar `supabase/functions/_shared/email/templates/buyer-pix-pending.ts` — mesmo conteudo do `src/` mas com imports relativos Deno:

```ts
/**
 * Template: PIX Pendente para o comprador
 * Gatilho: Pagamento PIX gerado (status pending) em mp-process-payment.
 */

import { escapeHtml } from '../escape-html.ts';
import { wrapEmailLayout, buildCtaButton } from '../layout.ts';
import type { EmailTemplate } from '../layout.ts';

export interface BuyerPixPendingEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_qr_code: string;
  pix_ticket_url: string;
  pix_expires_at: string;
  pix_page_url: string;
}

function formatExpiry(isoDate: string): string {
  const d = new Date(isoDate);
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).replace(',', ' de');
}

export function buyerPixPendingTemplate(data: BuyerPixPendingEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, valor_total, pix_qr_code, pix_ticket_url, pix_expires_at, pix_page_url } = data;
  const expiry = formatExpiry(pix_expires_at);

  const contentHtml = `
    <h2 style="color:#1a1a1a;font-size:20px;margin:0 0 8px;">Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p style="color:#525252;margin:0 0 16px;">Seu pedido <strong>#${escapeHtml(numero_pedido)}</strong> foi criado com sucesso. Para finalizar, realize o pagamento via PIX.</p>

    <div style="background:#fff8f0;border:2px solid #e6a57e;border-radius:8px;padding:20px;margin:20px 0;">
      <p style="margin:0 0 8px 0;font-weight:600;color:#1a1a1a;">Valor: R$ ${escapeHtml(valor_total)}</p>
      <p style="margin:0;font-weight:600;color:#c0392b;">Pague até ${expiry}</p>
    </div>

    <p style="font-weight:600;color:#1a1a1a;">Código PIX (copia e cola):</p>
    <div style="background:#f5f5f5;border:1px solid #d4d4d4;border-radius:6px;padding:12px;word-break:break-all;font-family:monospace;font-size:13px;margin:8px 0 20px 0;color:#525252;">
      ${escapeHtml(pix_qr_code)}
    </div>

    <div style="text-align:center;margin:24px 0;">
      ${buildCtaButton('Ver QR Code no Mercado Pago', pix_ticket_url, '#e6a57e')}
    </div>

    <p style="text-align:center;margin:12px 0 24px 0;">
      <a href="${escapeHtml(pix_page_url)}" style="color:#e6a57e;font-weight:600;font-size:14px;text-decoration:none;border:2px solid #e6a57e;border-radius:8px;padding:10px 24px;display:inline-block;">Acompanhar pagamento PIX</a>
    </p>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento, aguarde a confirmação automática.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Pendente — Pedido #${numero_pedido}`,
    preheader: `Finalize seu pagamento PIX de R$ ${valor_total} para o pedido #${numero_pedido}.`,
    categoryTag: 'Pagamento',
    badge: { text: 'PIX PENDENTE', bgColor: '#FFF3E0', textColor: '#E65100' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!\n\nSeu pedido #${numero_pedido} foi criado. Finalize o pagamento via PIX.\n\nValor: R$ ${valor_total}\nPague até: ${expiry}\n\nCódigo PIX (copia e cola):\n${pix_qr_code}\n\nVer QR Code: ${pix_ticket_url}\nAcompanhar pagamento: ${pix_page_url}\n\nEquipe Modify`;

  return { subject: `PIX Pendente — Pedido #${numero_pedido}`, html, text };
}
```

- [ ] **Step 2: Registrar no index _shared**

Adicionar ao final de `supabase/functions/_shared/email/index.ts`:

```ts
export { buyerPixPendingTemplate } from './templates/buyer-pix-pending.ts';
export type { BuyerPixPendingEmailData } from './templates/buyer-pix-pending.ts';
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/_shared/email/templates/buyer-pix-pending.ts supabase/functions/_shared/email/index.ts
git commit -m "feat(email): add buyer-pix-pending template to _shared for edge functions"
```

---

### Task 3: Criar template PIX Expirado para edge functions (_shared)

**Files:**
- Create: `supabase/functions/_shared/email/templates/buyer-pix-expired.ts`
- Modify: `supabase/functions/_shared/email/index.ts`

- [ ] **Step 1: Criar o template _shared**

Criar `supabase/functions/_shared/email/templates/buyer-pix-expired.ts`:

```ts
/**
 * Template: PIX Expirado para o comprador
 * Gatilho: Webhook MP detecta pagamento cancelled/expired.
 */

import { escapeHtml } from '../escape-html.ts';
import { wrapEmailLayout, buildCtaButton } from '../layout.ts';
import type { EmailTemplate } from '../layout.ts';

export interface BuyerPixExpiredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_page_url: string;
}

export function buyerPixExpiredTemplate(data: BuyerPixExpiredEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, valor_total, pix_page_url } = data;

  const contentHtml = `
    <h2 style="color:#1a1a1a;font-size:20px;margin:0 0 8px;">Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p style="color:#525252;margin:0 0 16px;">O prazo do PIX para o pedido <strong>#${escapeHtml(numero_pedido)}</strong> no valor de <strong>R$ ${escapeHtml(valor_total)}</strong> expirou.</p>
    <p style="color:#525252;margin:0 0 24px;">Mas não se preocupe! Você pode gerar um novo código PIX e finalizar sua compra.</p>

    <div style="text-align:center;margin:28px 0;">
      ${buildCtaButton('Gerar novo PIX', pix_page_url, '#e6a57e')}
    </div>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento por outro meio, desconsidere este email.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Expirado — Pedido #${numero_pedido}`,
    preheader: `O PIX do pedido #${numero_pedido} expirou. Gere um novo código.`,
    categoryTag: 'Pagamento',
    badge: { text: 'PIX EXPIRADO', bgColor: '#FBE9E7', textColor: '#BF360C' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!\n\nO prazo do PIX para o pedido #${numero_pedido} (R$ ${valor_total}) expirou.\n\nGere um novo PIX: ${pix_page_url}\n\nSe já pagou por outro meio, desconsidere este email.\n\nEquipe Modify`;

  return { subject: `PIX Expirado — Pedido #${numero_pedido}`, html, text };
}
```

- [ ] **Step 2: Registrar no index _shared**

Adicionar ao final de `supabase/functions/_shared/email/index.ts`:

```ts
export { buyerPixExpiredTemplate } from './templates/buyer-pix-expired.ts';
export type { BuyerPixExpiredEmailData } from './templates/buyer-pix-expired.ts';
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/_shared/email/templates/buyer-pix-expired.ts supabase/functions/_shared/email/index.ts
git commit -m "feat(email): add buyer-pix-expired template to _shared for edge functions"
```

---

### Task 4: Criar template Carrinho Abandonado (src + _shared)

**Files:**
- Create: `src/utils/email/templates/buyer-abandoned-cart.ts`
- Create: `supabase/functions/_shared/email/templates/buyer-abandoned-cart.ts`
- Modify: `src/utils/email/templates.ts`
- Modify: `supabase/functions/_shared/email/index.ts`

- [ ] **Step 1: Criar o template src**

Criar `src/utils/email/templates/buyer-abandoned-cart.ts`:

```ts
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
        <p style="margin:0 0 4px;font-weight:600;color:#1a1a1a;font-size:14px;">${escapeHtml(item.product_name)}</p>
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
  text += items.map((i) => `- ${i.product_name} (${i.quantity}x) - R$ ${formatPrice(i.price)}`).join('\n');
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
```

- [ ] **Step 2: Registrar no templates.ts (src)**

Em `src/utils/email/templates.ts`, adicionar o import e o registro:

Adicionar import apos a linha do `buyerPixExpiredTemplate`:
```ts
import { buyerAbandonedCartTemplate } from './templates/buyer-abandoned-cart';
```

Adicionar ao objeto `templates` apos `buyer_pix_expired`:
```ts
  buyer_abandoned_cart: buyerAbandonedCartTemplate,
```

- [ ] **Step 3: Criar o template _shared**

Criar `supabase/functions/_shared/email/templates/buyer-abandoned-cart.ts` — mesmo conteudo do src mas com imports Deno:

Substituir os 3 imports no topo por:
```ts
import { escapeHtml } from '../escape-html.ts';
import { wrapEmailLayout, buildCtaButton } from '../layout.ts';
import type { EmailTemplate } from '../layout.ts';
```

O resto do arquivo e identico.

- [ ] **Step 4: Registrar no index _shared**

Adicionar ao final de `supabase/functions/_shared/email/index.ts`:

```ts
export { buyerAbandonedCartTemplate } from './templates/buyer-abandoned-cart.ts';
export type { BuyerAbandonedCartEmailData, AbandonedCartItem, AbandonedCartCoupon } from './templates/buyer-abandoned-cart.ts';
```

- [ ] **Step 5: Verificar build**

Run: `npm run build`
Expected: PASS sem erros

- [ ] **Step 6: Commit**

```bash
git add src/utils/email/templates/buyer-abandoned-cart.ts src/utils/email/templates.ts supabase/functions/_shared/email/templates/buyer-abandoned-cart.ts supabase/functions/_shared/email/index.ts
git commit -m "feat(email): create buyer-abandoned-cart template (src + _shared)"
```

---

### Task 5: Refatorar mp-process-payment para usar template PIX Pendente

**Files:**
- Modify: `supabase/functions/mp-process-payment/index.ts`

- [ ] **Step 1: Adicionar import do template**

No topo do arquivo, apos os imports existentes, adicionar:

```ts
import { buyerPixPendingTemplate } from '../_shared/email/templates/buyer-pix-pending.ts';
import { APP_URL } from '../_shared/email/layout.ts';
```

- [ ] **Step 2: Substituir bloco de email inline (linhas 330-414)**

Substituir todo o bloco `// 7c. Enviar e-mail de PIX pendente ao comprador` por:

```ts
      // 7c. Enviar e-mail de PIX pendente ao comprador
      try {
        const [buyerResult, orderDataResult] = await Promise.all([
          supabaseAdmin.from("users").select("first_name, last_name").eq("id", user.id).single(),
          supabaseAdmin.from("orders").select("order_number, total_amount, pix_access_token").eq("id", order_id).single(),
        ]);

        const buyerName = [buyerResult.data?.first_name, buyerResult.data?.last_name].filter(Boolean).join(" ") || "Cliente";
        const orderNumber = orderDataResult.data?.order_number || order_id.substring(0, 8);
        const orderTotal = Number(orderDataResult.data?.total_amount || totalAmount);
        const pixAccessToken = orderDataResult.data?.pix_access_token || "";

        const { subject, html, text } = buyerPixPendingTemplate({
          nome_cliente: buyerName,
          numero_pedido: orderNumber,
          valor_total: orderTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          pix_qr_code: txData.qr_code || "",
          pix_ticket_url: txData.ticket_url || "",
          pix_expires_at: pixExpiresAt,
          pix_page_url: `${APP_URL}/pedido/${order_id}/pix?token=${pixAccessToken}`,
        });

        await supabaseAdmin.functions.invoke("send-email", {
          body: { to: payer_email, subject, html, text },
        });

        console.log("E-mail PIX pendente enviado para:", payer_email);
      } catch (emailError) {
        console.error("Erro ao enviar e-mail PIX pendente (não-bloqueante):", emailError);
      }
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/mp-process-payment/index.ts
git commit -m "refactor(email): use buyer-pix-pending template in mp-process-payment"
```

---

### Task 6: Refatorar mp-webhook para usar template PIX Expirado

**Files:**
- Modify: `supabase/functions/mp-webhook/index.ts`

- [ ] **Step 1: Adicionar import do template**

No topo do arquivo, apos os imports existentes, adicionar:

```ts
import { buyerPixExpiredTemplate } from '../_shared/email/templates/buyer-pix-expired.ts';
```

- [ ] **Step 2: Substituir bloco de email inline (linhas 226-250)**

Substituir todo o bloco `// Send PIX expired email` por:

```ts
      // Send PIX expired email
      try {
        const { data: buyer } = await supabaseAdmin
          .from("users")
          .select("first_name, last_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const nome = [buyer.first_name, buyer.last_name].filter(Boolean).join(" ") || "Cliente";
          const valor = Number(order.total_amount).toFixed(2).replace(".", ",");
          const pixPageUrl = `${appUrl}/pedido/${order.id}/pix?token=${order.pix_access_token}`;

          const { subject, html, text } = buyerPixExpiredTemplate({
            nome_cliente: nome,
            numero_pedido: order.order_number,
            valor_total: valor,
            pix_page_url: pixPageUrl,
          });

          await supabaseAdmin.functions.invoke("send-email", {
            body: { to: buyer.email, subject, html, text },
          });
        }
      } catch (e) {
        console.error("Erro ao enviar email PIX expirado:", e);
      }
```

- [ ] **Step 3: Remover funcao `esc` inline se nao for mais usada**

Verificar se a funcao `esc` local (linha 235 do arquivo original) ainda e usada em outro lugar do arquivo. Se nao for, remover.

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/mp-webhook/index.ts
git commit -m "refactor(email): use buyer-pix-expired template in mp-webhook"
```

---

### Task 7: Refatorar check-abandoned-carts para usar template

**Files:**
- Modify: `supabase/functions/check-abandoned-carts/index.ts`

- [ ] **Step 1: Adicionar import e remover funcoes inline**

Substituir os imports e funcoes inline do arquivo. No topo, apos os imports de `serve` e `createClient`:

```ts
import { buyerAbandonedCartTemplate } from '../_shared/email/templates/buyer-abandoned-cart.ts';
import type { AbandonedCartItem, AbandonedCartCoupon } from '../_shared/email/templates/buyer-abandoned-cart.ts';
```

Remover todas as funcoes inline: `esc`, `formatPrice`, `buildItemsHtml`, `buildCouponsHtml`, `buildEmailHtml`, `buildEmailText` (linhas 15-107 do arquivo original).

- [ ] **Step 2: Substituir construcao do email no loop**

Substituir o bloco que monta e envia o email (comecando em `// 5. Build email HTML inline`) por:

```ts
        // 5. Build email via template
        const recoveryUrl = `${APP_URL}/?recover=${cart.cart_recovery_token}`;
        const userName = cart.user_name || 'Cliente';

        const templateItems: AbandonedCartItem[] = items.map((item: any) => ({
          product_name: item.product_name,
          product_image: item.product_image || '',
          price: Number(item.price),
          color_name: item.color_name || undefined,
          size: item.size || undefined,
          quantity: item.quantity,
        }));

        const templateCoupons: AbandonedCartCoupon[] = coupons.map((c: any) => ({
          seller_name: c.seller_name,
          code: c.code,
          discount_type: c.discount_type,
          discount_value: c.discount_value,
          valid_until: c.valid_until || undefined,
          min_purchase_amount: c.min_purchase_amount || undefined,
        }));

        const { subject, html, text } = buyerAbandonedCartTemplate({
          nome_cliente: userName,
          items: templateItems,
          coupons: templateCoupons,
          recovery_url: recoveryUrl,
        });

        // 6. Send via send-email edge function
        const { error: emailError } = await supabase.functions.invoke('send-email', {
          body: { to: cart.user_email, subject, html, text },
        });
```

- [ ] **Step 3: Atualizar constante APP_URL**

Substituir a constante `APP_URL` no topo do arquivo:

De:
```ts
const APP_URL = Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';
```

Para (importar do layout):
```ts
import { APP_URL } from '../_shared/email/layout.ts';
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/check-abandoned-carts/index.ts
git commit -m "refactor(email): use buyer-abandoned-cart template in check-abandoned-carts"
```

---

### Task 8: Migration — alterar RPC find_abandoned_carts (6h + cooldown 7 dias)

**Files:**
- Create: `supabase/migrations/20260327100000_abandoned_cart_6h_cooldown.sql`

- [ ] **Step 1: Criar migration**

Criar `supabase/migrations/20260327100000_abandoned_cart_6h_cooldown.sql`:

```sql
-- Alterar RPC find_abandoned_carts:
-- 1. Tempo de abandono: 24h -> 6h
-- 2. Cooldown: max 1 email por usuario a cada 7 dias
CREATE OR REPLACE FUNCTION find_abandoned_carts()
RETURNS TABLE (
  cart_id         UUID,
  cart_user_id    UUID,
  cart_recovery_token UUID,
  cart_updated_at TIMESTAMPTZ,
  user_email      TEXT,
  user_name       TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id AS cart_id,
    sc.user_id AS cart_user_id,
    sc.recovery_token AS cart_recovery_token,
    sc.updated_at AS cart_updated_at,
    u.email::TEXT AS user_email,
    COALESCE(u.first_name || ' ' || u.last_name, u.first_name, u.username, '')::TEXT AS user_name
  FROM shopping_carts sc
  JOIN users u ON u.id = sc.user_id
  WHERE sc.updated_at < now() - interval '6 hours'
    AND EXISTS (SELECT 1 FROM shopping_cart_items sci WHERE sci.cart_id = sc.id)
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails ace
      WHERE ace.cart_id = sc.id AND ace.cart_updated_at = sc.updated_at
    )
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails ace
      WHERE ace.user_id = sc.user_id AND ace.sent_at > now() - interval '7 days'
    )
    AND NOT EXISTS (
      SELECT 1 FROM orders o
      WHERE o.user_id = sc.user_id AND o.created_at > sc.updated_at
    )
    AND COALESCE(u.marketing_emails, true) = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260327100000_abandoned_cart_6h_cooldown.sql
git commit -m "feat(db): update find_abandoned_carts RPC to 6h window + 7-day cooldown"
```

---

### Task 9: Verificacao final

- [ ] **Step 1: Build do projeto**

Run: `npm run build`
Expected: PASS sem erros de TypeScript

- [ ] **Step 2: Rodar testes existentes**

Run: `npm run test`
Expected: Testes existentes passam (os testes de email existentes em `src/utils/email/__tests__/` devem continuar funcionando)

- [ ] **Step 3: Verificar preview de email (manual)**

Iniciar dev server com `npm run dev` e acessar `/dev/email-preview` para verificar visualmente os templates:
- `buyer_pix_pending` — deve mostrar CTA primario + botao secundario outline
- `buyer_pix_expired` — deve mostrar badge vermelho + CTA "Gerar novo PIX"
- `buyer_abandoned_cart` — deve mostrar itens + cupons (se houver) + CTA

- [ ] **Step 4: Commit final se houver ajustes**

```bash
git add -A
git commit -m "chore: final adjustments after verification"
```
