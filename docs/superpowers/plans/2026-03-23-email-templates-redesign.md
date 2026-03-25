# Email Templates Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite all 25 email templates with a new Modern Card design system, fix XSS vulnerabilities, add preheaders, improve plain text versions, and ensure email client compatibility.

**Architecture:** New table-based `layout.ts` generates the HTML wrapper (header with icon+category tag, badge support, bulletproof CTA buttons, contextual footer). All templates import centralized `escapeHtml`/`sanitizeUrl` from `escape-html.ts`. Templates are migrated in 3 waves after the foundation is built.

**Tech Stack:** TypeScript, Vitest, HTML email (table-based, inline styles), Supabase Edge Functions (unchanged)

**Spec:** `docs/superpowers/specs/2026-03-23-email-templates-redesign.md`

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/utils/email/escape-html.ts` | CREATE | `escapeHtml()` + `sanitizeUrl()` |
| `src/utils/email/layout.ts` | REWRITE | Modern Card layout (table-based, inline styles) |
| `src/utils/email/templates.ts` | REWRITE | Import map only, zero inline templates |
| `src/utils/email/EmailService.ts` | MODIFY | Remove emoji from logs |
| `src/utils/email/index.ts` | MODIFY | Update exports |
| `src/pages/dev/EmailPreviewPage.tsx` | MODIFY | Add desktop/mobile toggle, update labels |
| `src/utils/email/templates/verification.ts` | CREATE | Extracted from templates.ts |
| `src/utils/email/templates/password-reset.ts` | CREATE | Extracted from templates.ts |
| `src/utils/email/templates/welcome.ts` | CREATE | Extracted from templates.ts |
| `src/utils/email/templates/support-ticket.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-ticket-resolved.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-ticket-resolved.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-order-confirmation.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-order-shipped.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-order-delivered.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-order-update-cancellation.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/order-invoice.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-shipping-label-reminder.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-post-reminder.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-post-reminder-urgent.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-shipment-confirmed.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-new-sale.ts` | REWRITE | Migrate + remove emojis |
| `src/utils/email/templates/seller-welcome.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-activation-nudge.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-first-product.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-order-delivered.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-order-cancellation.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-payment-failed.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/seller-reengagement.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-reengagement.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/templates/buyer-review-reminder.ts` | REWRITE | Migrate to new layout |
| `src/utils/email/__tests__/escape-html.test.ts` | CREATE | Tests for escapeHtml + sanitizeUrl |
| `src/utils/email/__tests__/layout.test.ts` | CREATE | Tests for wrapEmailLayout + buildCtaButton + buildInfoGrid |
| `src/utils/email/__tests__/templates-smoke.test.ts` | CREATE | Smoke tests: all 25 templates return valid {subject, html, text} |
| `src/utils/email/__tests__/layout.test.ts` | CREATE | Tests for wrapEmailLayout |

---

## Task 1: Create `escape-html.ts` with tests

**Files:**
- Create: `src/utils/email/escape-html.ts`
- Create: `src/utils/email/__tests__/escape-html.test.ts`

- [ ] **Step 1: Write tests**

```typescript
// src/utils/email/__tests__/escape-html.test.ts
import { describe, it, expect } from 'vitest';
import { escapeHtml, sanitizeUrl } from '../escape-html';

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml('Hello <b>World</b>')).toBe('Hello &lt;b&gt;World&lt;/b&gt;');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('A & B')).toBe('A &amp; B');
  });

  it('escapes quotes', () => {
    expect(escapeHtml('"test" & \'value\'')).toBe('&quot;test&quot; &amp; &#039;value&#039;');
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });

  it('passes through safe strings unchanged', () => {
    expect(escapeHtml('Hello World 123')).toBe('Hello World 123');
  });

  it('handles null/undefined gracefully', () => {
    expect(escapeHtml(null as unknown as string)).toBe('');
    expect(escapeHtml(undefined as unknown as string)).toBe('');
  });
});

describe('sanitizeUrl', () => {
  it('allows https URLs', () => {
    expect(sanitizeUrl('https://www.modifybr.com.br')).toBe('https://www.modifybr.com.br');
  });

  it('allows http URLs', () => {
    expect(sanitizeUrl('http://localhost:8080')).toBe('http://localhost:8080');
  });

  it('allows mailto URLs', () => {
    expect(sanitizeUrl('mailto:test@modifybr.com')).toBe('mailto:test@modifybr.com');
  });

  it('rejects javascript: URLs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('#');
  });

  it('rejects data: URLs', () => {
    expect(sanitizeUrl('data:text/html,<h1>hi</h1>')).toBe('#');
  });

  it('rejects relative URLs', () => {
    expect(sanitizeUrl('/user/orders')).toBe('#');
  });

  it('rejects empty strings', () => {
    expect(sanitizeUrl('')).toBe('#');
  });

  it('rejects malformed URLs', () => {
    expect(sanitizeUrl('not a url at all')).toBe('#');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/utils/email/__tests__/escape-html.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement escape-html.ts**

```typescript
// src/utils/email/escape-html.ts
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
};

/**
 * Escapa caracteres especiais HTML para prevenir XSS.
 * Seguro para usar em conteúdo de texto dentro de tags HTML.
 */
export function escapeHtml(text: string): string {
  if (text == null) return '';
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Valida URL para uso em href. Aceita http, https e mailto.
 * Retorna '#' se inválida. URLs devem ser sempre absolutas.
 */
export function sanitizeUrl(url: string): string {
  if (!url) return '#';
  try {
    const parsed = new URL(url);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return url;
    return '#';
  } catch {
    return '#';
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/email/__tests__/escape-html.test.ts`
Expected: All 14 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/email/escape-html.ts src/utils/email/__tests__/escape-html.test.ts
git commit -m "feat(email): add centralized escapeHtml and sanitizeUrl utilities"
```

---

## Task 2: Rewrite `layout.ts` with new Modern Card design

**Files:**
- Rewrite: `src/utils/email/layout.ts`
- Create: `src/utils/email/__tests__/layout.test.ts`

- [ ] **Step 1: Write layout tests**

```typescript
// src/utils/email/__tests__/layout.test.ts
import { describe, it, expect } from 'vitest';
import { wrapEmailLayout } from '../layout';

describe('wrapEmailLayout', () => {
  const minimal = {
    title: 'Test Email',
    preheader: 'Preview text here',
    categoryTag: 'Pedido',
    contentHtml: '<p>Hello</p>',
    footerContext: 'buyer' as const,
  };

  it('returns valid HTML document', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toContain('</html>');
  });

  it('includes preheader with mso-hide', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('mso-hide:all');
    expect(html).toContain('Preview text here');
  });

  it('includes header with icon, wordmark and category tag', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('>M<');
    expect(html).toContain('MODIFY');
    expect(html).toContain('Pedido');
  });

  it('uses table-based structure with role=presentation', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('role="presentation"');
    expect(html).toContain('width="600"');
  });

  it('includes content HTML', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('<p>Hello</p>');
  });

  it('renders badge when provided', () => {
    const html = wrapEmailLayout({
      ...minimal,
      badge: { text: 'ENVIADO', bgColor: '#E3F2FD', textColor: '#1565C0' },
    });
    expect(html).toContain('ENVIADO');
    expect(html).toContain('#E3F2FD');
  });

  it('omits badge when not provided', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).not.toContain('ENVIADO');
  });

  it('renders buyer footer links', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('/user/orders');
    expect(html).toContain('/user/support');
    expect(html).toContain('modifybr.com.br');
  });

  it('renders seller footer links', () => {
    const html = wrapEmailLayout({ ...minimal, footerContext: 'seller' });
    expect(html).toContain('/area-do-vendedor');
    expect(html).toContain('/seller/support');
  });

  it('renders unsubscribe link for marketing emails', () => {
    const html = wrapEmailLayout({ ...minimal, isMarketing: true });
    expect(html).toContain('Cancelar');
  });

  it('does not render unsubscribe for transactional emails', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).not.toContain('Cancelar');
  });

  it('uses dark CTA button by default', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('bgcolor="#1a1a1a"');
  });

  it('uses custom CTA color when provided', () => {
    const html = wrapEmailLayout({ ...minimal, ctaColor: '#DC2626' });
    expect(html).toContain('bgcolor="#DC2626"');
  });
});

describe('buildCtaButton', () => {
  it('generates table-based bulletproof button', () => {
    const { buildCtaButton } = require('../layout');
    const html = buildCtaButton('Ver pedido', 'https://modifybr.com.br/orders');
    expect(html).toContain('role="presentation"');
    expect(html).toContain('bgcolor="#1a1a1a"');
    expect(html).toContain('Ver pedido');
    expect(html).toContain('text-decoration:none');
  });

  it('applies custom color', () => {
    const { buildCtaButton } = require('../layout');
    const html = buildCtaButton('Urgente', 'https://modifybr.com.br', '#DC2626');
    expect(html).toContain('bgcolor="#DC2626"');
  });
});

describe('buildInfoGrid', () => {
  it('generates 2-column table grid', () => {
    const { buildInfoGrid } = require('../layout');
    const html = buildInfoGrid([
      { label: 'Rastreio', value: 'AB123' },
      { label: 'Previsão', value: '5 dias' },
    ]);
    expect(html).toContain('width="50%"');
    expect(html).toContain('Rastreio');
    expect(html).toContain('AB123');
  });

  it('generates single-item grid', () => {
    const { buildInfoGrid } = require('../layout');
    const html = buildInfoGrid([{ label: 'Código', value: '123456' }]);
    expect(html).toContain('width="100%"');
    expect(html).toContain('123456');
  });
});

describe('wrapEmailLayout (continued)', () => {
  const minimal = {
    title: 'Test',
    preheader: 'Preview',
    categoryTag: 'Conta',
    contentHtml: '<p>Hi</p>',
    footerContext: 'buyer' as const,
  };

  it('includes MSO font fallback', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('Arial');
  });

  it('includes color-scheme meta', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('color-scheme');
    expect(html).toContain('light only');
  });

  it('generates dynamic copyright year', () => {
    const html = wrapEmailLayout(minimal);
    const year = new Date().getFullYear();
    expect(html).toContain(`© ${year} Modify`);
  });

  it('keeps total HTML under 80KB for minimal content', () => {
    const html = wrapEmailLayout(minimal);
    expect(new Blob([html]).size).toBeLessThan(80 * 1024);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/utils/email/__tests__/layout.test.ts`
Expected: FAIL — old layout interface doesn't match

- [ ] **Step 3: Rewrite layout.ts**

Replace `src/utils/email/layout.ts` entirely. The new implementation must:

1. Export `EmailTemplate` interface (`{ subject: string; html: string; text: string }`) — **canonical location**, replaces the duplicate in `EmailService.ts`
2. Export `EmailLayoutOptions` interface (as defined in spec: `title`, `preheader`, `categoryTag`, `contentHtml`, `badge?`, `ctaColor?`, `footerContext`, `isMarketing?`)
3. Export `wrapEmailLayout(options: EmailLayoutOptions): string`
4. Export helper `buildCtaButton(text: string, href: string, color?: string): string` — bulletproof button
5. Export helper `buildInfoGrid(items: Array<{label: string; value: string}>): string` — table-based grid
6. Export `APP_URL` constant: `import.meta.env.VITE_APP_URL || 'https://www.modifybr.com.br'` — shared by all templates for link construction

Implementation requirements from spec:
- `<!DOCTYPE html>` with `<html lang="pt-BR">`
- `<meta name="color-scheme" content="light only">`
- `<!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->`
- Preheader div with `mso-hide:all` + padding with `&#847;&zwnj;&nbsp;` x100
- Double table wrapper: 100% outer + 600px inner card
- All `bgcolor` attributes duplicated as HTML attributes for Outlook
- All tables: `role="presentation" cellpadding="0" cellspacing="0" border="0"`
- Header: table row with icon (td 32x32, bgcolor=#e6a57e), wordmark td, category tag td
- Content area: single td with padding
- Footer: conditional on `footerContext` (buyer/seller/internal links), optional unsubscribe+address for `isMarketing`
- Font stack: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif`
- All colors from spec color table (#737373 for labels, not #999)
- Dynamic year: `new Date().getFullYear()`
- `APP_URL` from `import.meta.env.VITE_APP_URL || 'https://www.modifybr.com.br'`

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/email/__tests__/layout.test.ts`
Expected: All 18 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/email/layout.ts src/utils/email/__tests__/layout.test.ts
git commit -m "feat(email): rewrite layout.ts with Modern Card design system"
```

---

## Task 3: Update `templates.ts` — remove inline templates, update imports

**Files:**
- Rewrite: `src/utils/email/templates.ts`
- Modify: `src/utils/email/index.ts`

- [ ] **Step 1: Rewrite templates.ts**

The file should contain ONLY:
1. Re-export of `EmailTemplate` type from layout
2. Import of all 25 template functions from `./templates/` folder
3. The `templates` map object

Remove the 3 inline template functions (`verificationTemplate`, `passwordResetTemplate`, `welcomeTemplate`), the `APP_URL` constant, and the `TemplateData` interface. Each template now defines its own typed data interface. `TemplateData` was only used by the 3 inline templates — no external consumers depend on it (verified: only `EmailService.sendEmail()` uses `templateFn(data)` with `any` cast).

```typescript
// src/utils/email/templates.ts
export type { EmailTemplate } from './layout';

import { verificationTemplate } from './templates/verification';
import { passwordResetTemplate } from './templates/password-reset';
import { welcomeTemplate } from './templates/welcome';
import { supportTicketTemplate } from './templates/support-ticket';
import { sellerNewSaleTemplate } from './templates/seller-new-sale';
import { orderInvoiceTemplate } from './templates/order-invoice';
import { sellerWelcomeTemplate } from './templates/seller-welcome';
import { buyerOrderConfirmationTemplate } from './templates/buyer-order-confirmation';
import { buyerOrderShippedTemplate } from './templates/buyer-order-shipped';
import { buyerOrderDeliveredTemplate } from './templates/buyer-order-delivered';
import { sellerShippingLabelReminderTemplate } from './templates/seller-shipping-label-reminder';
import { sellerPostReminderTemplate } from './templates/seller-post-reminder';
import { sellerPostReminderUrgentTemplate } from './templates/seller-post-reminder-urgent';
import { sellerShipmentConfirmedTemplate } from './templates/seller-shipment-confirmed';
import { sellerOrderDeliveredTemplate } from './templates/seller-order-delivered';
import { sellerOrderCancellationTemplate } from './templates/seller-order-cancellation';
import { buyerOrderUpdateCancellationTemplate } from './templates/buyer-order-update-cancellation';
import { buyerReviewReminderTemplate } from './templates/buyer-review-reminder';
import { sellerActivationNudgeTemplate } from './templates/seller-activation-nudge';
import { sellerFirstProductTemplate } from './templates/seller-first-product';
import { sellerPaymentFailedTemplate } from './templates/seller-payment-failed';
import { sellerReengagementTemplate } from './templates/seller-reengagement';
import { sellerTicketResolvedTemplate } from './templates/seller-ticket-resolved';
import { buyerTicketResolvedTemplate } from './templates/buyer-ticket-resolved';
import { buyerReengagementTemplate } from './templates/buyer-reengagement';

export const templates = {
  verification: verificationTemplate,
  password_reset: passwordResetTemplate,
  welcome: welcomeTemplate,
  support_ticket: supportTicketTemplate,
  seller_new_sale: sellerNewSaleTemplate,
  order_invoice: orderInvoiceTemplate,
  seller_welcome: sellerWelcomeTemplate,
  buyer_order_confirmation: buyerOrderConfirmationTemplate,
  buyer_order_shipped: buyerOrderShippedTemplate,
  buyer_order_delivered: buyerOrderDeliveredTemplate,
  seller_shipping_label_reminder: sellerShippingLabelReminderTemplate,
  seller_post_reminder: sellerPostReminderTemplate,
  seller_post_reminder_urgent: sellerPostReminderUrgentTemplate,
  seller_shipment_confirmed: sellerShipmentConfirmedTemplate,
  seller_order_delivered: sellerOrderDeliveredTemplate,
  seller_order_cancellation: sellerOrderCancellationTemplate,
  buyer_order_update_cancellation: buyerOrderUpdateCancellationTemplate,
  buyer_review_reminder: buyerReviewReminderTemplate,
  seller_activation_nudge: sellerActivationNudgeTemplate,
  seller_first_product: sellerFirstProductTemplate,
  seller_payment_failed: sellerPaymentFailedTemplate,
  seller_reengagement: sellerReengagementTemplate,
  seller_ticket_resolved: sellerTicketResolvedTemplate,
  buyer_ticket_resolved: buyerTicketResolvedTemplate,
  buyer_reengagement: buyerReengagementTemplate,
};
```

**Note:** This will break imports until the 3 new template files are created in Task 6. That's expected — the build won't pass until Wave 1 is complete.

- [ ] **Step 2: Update index.ts**

The old `index.ts` exports `verificationTemplate`, `passwordResetTemplate`, `welcomeTemplate` as named exports. Search the codebase for direct imports of these: `grep -r "verificationTemplate\|passwordResetTemplate\|welcomeTemplate" src/ --include="*.ts" --include="*.tsx"`. If found outside `templates.ts`, add re-exports for backward compatibility. Otherwise, remove them.

```typescript
// src/utils/email/index.ts
export { EmailService } from './EmailService';
export { templates } from './templates';
export { escapeHtml, sanitizeUrl } from './escape-html';
export type { EmailTemplate, EmailLayoutOptions } from './layout';
export type { EmailData } from './EmailService';
```

Note: `EmailTemplate` now comes from `layout.ts` (canonical location). The duplicate `EmailTemplate` in `EmailService.ts` will be updated in Task 4 to import from `layout.ts` instead of defining its own.

- [ ] **Step 3: Commit**

```bash
git add src/utils/email/templates.ts src/utils/email/index.ts
git commit -m "refactor(email): update templates.ts to import-only, update index exports"
```

---

## Task 4: Clean up `EmailService.ts`

**Files:**
- Modify: `src/utils/email/EmailService.ts`

- [ ] **Step 1: Remove duplicate `EmailTemplate` interface**

Replace the local `EmailTemplate` interface in `EmailService.ts` (line 17-21) with an import from `layout.ts`:
```typescript
import type { EmailTemplate } from './layout';
```
Remove the `export interface EmailTemplate { ... }` block.

- [ ] **Step 2: Remove emojis from console logs**

Replace all emoji-prefixed log messages:
- `📧 [EmailService]` → `[EmailService]`
- `❌ [EmailService]` → `[EmailService] ERROR:`
- `⚠️ [EmailService]` → `[EmailService] WARN:`

- [ ] **Step 3: Verify build compiles**

Run: `npx tsc --noEmit` (may have errors from templates.ts — that's expected until Wave 1)

- [ ] **Step 3: Commit**

```bash
git add src/utils/email/EmailService.ts
git commit -m "refactor(email): remove emojis from EmailService logs"
```

---

## Task 5: Update `EmailPreviewPage.tsx`

**Files:**
- Modify: `src/pages/dev/EmailPreviewPage.tsx`

- [ ] **Step 1: Add desktop/mobile toggle and update labels**

Add state `viewMode: 'desktop' | 'mobile'` with toggle buttons above the iframe. Desktop = 600px width (matches email card `width="600"`), Mobile = 375px width.

`seller_plan_change` was removed from the project — do NOT add it. The TEMPLATE_KEYS list should have exactly 25 entries matching the `templates` map.

Update TEMPLATE_LABELS to include category tags:
```typescript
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
  seller_payment_failed: '[Pagamento] Pagamento pendente',
  seller_reengagement: '[Sua Loja] Reengajamento (30d)',
  seller_ticket_resolved: '[Suporte] Ticket resolvido seller',
  buyer_ticket_resolved: '[Suporte] Ticket resolvido buyer',
  buyer_reengagement: '[Novidades] Reengajamento (45d)',
};
```

Add preheader display under the subject in the sidebar info section.

- [ ] **Step 2: Verify page renders**

Run: `npm run dev` and access `http://localhost:8080/dev/email-preview`
Expected: Page loads with toggle and updated labels. Templates will show old layout until migrated.

- [ ] **Step 3: Commit**

```bash
git add src/pages/dev/EmailPreviewPage.tsx
git commit -m "feat(email): add desktop/mobile toggle and category labels to EmailPreviewPage"
```

---

## Task 6: Wave 1 — Conta e Suporte (6 templates)

### Pattern — every template migration follows these steps:

1. **Rewrite** the template file using:
   - Import `escapeHtml`, `sanitizeUrl` from `@utils/email/escape-html`
   - Import `wrapEmailLayout`, `buildCtaButton`, `buildInfoGrid` from `@utils/email/layout`
   - Import type `EmailTemplate` from `@utils/email/layout`
   - Keep the same export function name and interface (backward compatible)
   - All user data → `escapeHtml()`
   - All dynamic URLs → `sanitizeUrl()`
   - Use `wrapEmailLayout` with new options: `preheader`, `categoryTag`, `badge`, `footerContext`, `isMarketing`
   - Use `buildCtaButton` for CTA
   - Use `buildInfoGrid` for data grids
   - Write proper multi-line plain text version
2. **Test visually** via EmailPreviewPage
3. **Commit** the batch

### 6a: `verification.ts` (extracted from templates.ts)

```
categoryTag: 'Conta'
badge: none
footerContext: 'buyer'
isMarketing: false
preheader: `Seu código: ${fallbackCode}. Expira em 10 minutos.`
subject: 'Verifique seu email — Modify'
ctaColor: default (#1a1a1a)
```

Content: greeting → explanation → CTA button "Verificar Email" (link to verify URL) → verification code in large info card → expiration warning → safety disclaimer.

### 6b: `password-reset.ts` (extracted from templates.ts)

```
categoryTag: 'Conta'
badge: none
footerContext: 'buyer'
isMarketing: false
preheader: `Código de recuperação: ${code}. Não compartilhe.`
subject: 'Recuperação de senha — Modify'
ctaColor: default
```

Content: title → explanation → code in info card → expiration (15 min) → safety disclaimer.

### 6c: `welcome.ts` (extracted from templates.ts)

```
categoryTag: 'Conta'
badge: none
footerContext: 'buyer'
isMarketing: false
preheader: 'Explore moda autoral de marcas independentes.'
subject: `Bem-vindo à Modify, ${name}!`
ctaColor: default
```

Content: greeting with name → welcome message → 3 bullet actions (explore, create store, discover brands) → CTA "Começar a explorar".

### 6d: `support-ticket.ts`

```
categoryTag: 'Suporte'
badge: none
footerContext: 'internal'
isMarketing: false
preheader: `Ticket #${ticketNumber}: ${subject}`
subject: `Ticket #${ticketNumber} — ${subject}` (shortened)
ctaColor: default (#1a1a1a) — internal notification, not urgency
```

Content: title → info grid (ticket number, category, user name, user type) → description block (highlighted) → optional order ID → next steps → CTA "Ver ticket".

### 6e: `seller-ticket-resolved.ts`

```
categoryTag: 'Suporte'
badge: { text: 'RESOLVIDO', bgColor: '#E8F5E9', textColor: '#2E7D32' }
footerContext: 'seller'
isMarketing: false
preheader: `Seu ticket #${numero_ticket} foi resolvido.`
subject: `Ticket #${numero_ticket} resolvido`
ctaColor: default
```

### 6f: `buyer-ticket-resolved.ts`

Same pattern as 6e but with `footerContext: 'buyer'` and buyer-specific greeting/data fields.

- [ ] **Step 1: Create all 6 template files** following the pattern above
- [ ] **Step 2: Verify build compiles** — `npx tsc --noEmit`
- [ ] **Step 3: Verify all 6 render correctly in EmailPreviewPage** — check desktop and mobile views
- [ ] **Step 4: Commit**

```bash
git add src/utils/email/templates/verification.ts src/utils/email/templates/password-reset.ts src/utils/email/templates/welcome.ts src/utils/email/templates/support-ticket.ts src/utils/email/templates/seller-ticket-resolved.ts src/utils/email/templates/buyer-ticket-resolved.ts
git commit -m "feat(email): migrate Wave 1 — Conta and Suporte templates (6)"
```

---

## Task 7: Wave 2 — Pedido e Envio (10 templates)

### Template specs:

**buyer-order-confirmation.ts**
```
categoryTag: 'Pedido' | badge: CONFIRMADO (#E8F5E9/#2E7D32)
footerContext: 'buyer' | isMarketing: false
preheader: `Pedido #${numero_pedido} confirmado. A marca já está preparando.`
subject: `Pedido #${numero_pedido} confirmado!`
```
Content: greeting → badge → info grid (pedido, marca, valor, endereço) → items table (if available, max 5) → numbered next steps → CTA "Acompanhar pedido".

**buyer-order-shipped.ts**
```
categoryTag: 'Envio' | badge: ENVIADO (#E3F2FD/#1565C0)
footerContext: 'buyer' | isMarketing: false
preheader: `Código de rastreio: ${codigo_rastreio}. Previsão: ${previsao_entrega}.`
subject: `Pedido #${numero_pedido} enviado!`
```
Content: greeting → badge → info grid (rastreio, transportadora, previsão) → CTA "Rastrear pedido" (direct Melhor Envio link).

**buyer-order-delivered.ts**
```
categoryTag: 'Pedido' | badge: ENTREGUE (#E8F5E9/#2E7D32)
footerContext: 'buyer' | isMarketing: false
preheader: 'Conta pra gente como foi sua experiência.'
subject: `Seu pedido chegou, ${nome_cliente}!`
```

**buyer-order-update-cancellation.ts**
```
categoryTag: 'Pedido' | badge: CANCELADO (#FFEBEE/#C62828)
footerContext: 'buyer' | isMarketing: false
preheader: `Atualização sobre seu pedido #${numero_pedido}.`
subject: `Pedido #${numero_pedido} — atualização`
```

**order-invoice.ts**
```
categoryTag: 'Pedido' | badge: none
footerContext: 'buyer' | isMarketing: false
preheader: `NF-e do pedido #${orderNumber} disponível.`
subject: `NF-e do pedido #${orderNumber}`
ctaColor: '#059669' (green)
```
IMPORTANT: `invoiceUrl` must use `sanitizeUrl()` — security critical.

**seller-shipping-label-reminder.ts**
```
categoryTag: 'Envio' | badge: LEMBRETE (#FFF8E1/#F57F17)
footerContext: 'seller' | isMarketing: false
preheader: `Pedido #${numero_pedido}: gere a etiqueta de envio.`
subject: `Pedido #${numero_pedido}: gere a etiqueta`
```

**seller-post-reminder.ts**
```
categoryTag: 'Envio' | badge: LEMBRETE (#FFF8E1/#F57F17)
footerContext: 'seller' | isMarketing: false
preheader: `O prazo de envio do pedido #${numero_pedido} está se aproximando.`
subject: `Pedido #${numero_pedido} — prazo de envio`
```

**seller-post-reminder-urgent.ts**
```
categoryTag: 'Envio' | badge: URGENTE (#FFF3E0/#E65100)
footerContext: 'seller' | isMarketing: false
preheader: 'Prazo de envio se esgotando. Acesse agora.'
subject: `Pedido #${numero_pedido} — urgente`
ctaColor: '#DC2626'
```

**seller-shipment-confirmed.ts**
```
categoryTag: 'Envio' | badge: CONFIRMADO (#E8F5E9/#2E7D32)
footerContext: 'seller' | isMarketing: false
preheader: `Envio do pedido #${numero_pedido} confirmado.`
subject: `Envio confirmado — pedido #${numero_pedido}`
```

**seller-new-sale.ts**
```
categoryTag: 'Vendas' | badge: NOVA VENDA (#E8F5E9/#2E7D32)
footerContext: 'seller' | isMarketing: false
preheader: `Pedido #${orderNumber} — ${formattedTotal}. Prepare o envio.`
subject: `Nova venda! Pedido #${orderNumber}` (NO emojis)
ctaColor: default (#1a1a1a) — green is reserved for order_invoice only per spec
```
CRITICAL: Remove ALL emojis (🎉📝📦💚) from subject, HTML and text. Items table limited to 5 with "ver todos" link.

- [ ] **Step 1: Rewrite all 10 template files**
- [ ] **Step 2: Verify build compiles** — `npx tsc --noEmit`
- [ ] **Step 3: Verify all 10 render correctly in EmailPreviewPage**
- [ ] **Step 4: Commit**

```bash
git add src/utils/email/templates/buyer-order-confirmation.ts src/utils/email/templates/buyer-order-shipped.ts src/utils/email/templates/buyer-order-delivered.ts src/utils/email/templates/buyer-order-update-cancellation.ts src/utils/email/templates/order-invoice.ts src/utils/email/templates/seller-shipping-label-reminder.ts src/utils/email/templates/seller-post-reminder.ts src/utils/email/templates/seller-post-reminder-urgent.ts src/utils/email/templates/seller-shipment-confirmed.ts src/utils/email/templates/seller-new-sale.ts
git commit -m "feat(email): migrate Wave 2 — Pedido and Envio templates (10)"
```

---

## Task 8: Wave 3 — Seller e Engajamento (9 templates)

### Template specs:

**seller-welcome.ts**
```
categoryTag: 'Sua Loja' | badge: none
footerContext: 'seller' | isMarketing: false (transactional)
preheader: '3 passos para colocar sua loja no ar.'
subject: `Bem-vindo à Modify, ${nome_seller}!`
```

**seller-activation-nudge.ts**
```
categoryTag: 'Sua Loja' | badge: none
footerContext: 'seller' | isMarketing: true
preheader: 'Seu primeiro produto leva menos de 10 minutos.'
subject: `${nome_seller}, sua loja está quase pronta`
```

**seller-first-product.ts**
```
categoryTag: 'Sua Loja' | badge: none
footerContext: 'seller' | isMarketing: true
preheader: 'Dicas para aumentar suas vendas na Modify.'
subject: `Sua loja está no ar, ${nome_seller}!`
```

**seller-order-delivered.ts**
```
categoryTag: 'Vendas' | badge: ENTREGUE (#E8F5E9/#2E7D32)
footerContext: 'seller' | isMarketing: false
preheader: `Pedido #${numero_pedido} entregue ao cliente.`
subject: `Pedido #${numero_pedido} entregue!`
```

**seller-order-cancellation.ts**
```
categoryTag: 'Vendas' | badge: CANCELADO (#FFEBEE/#C62828)
footerContext: 'seller' | isMarketing: false
preheader: `Atualização sobre o pedido #${numero_pedido}.`
subject: `Pedido #${numero_pedido} — atualização`
```

**seller-payment-failed.ts**
```
categoryTag: 'Pagamento' | badge: URGENTE (#FFF3E0/#E65100)
footerContext: 'seller' | isMarketing: false
preheader: 'Atualize seu pagamento para manter seu plano.'
subject: 'Pagamento pendente do seu plano Modify'
ctaColor: '#DC2626'
```

**seller-reengagement.ts**
```
categoryTag: 'Sua Loja' | badge: none
footerContext: 'seller' | isMarketing: true
preheader: 'Sua loja na Modify está esperando por você.'
subject: `${nome_seller}, sua loja te espera`
```

**buyer-reengagement.ts**
```
categoryTag: 'Novidades' | badge: none
footerContext: 'buyer' | isMarketing: true
preheader: 'Novas marcas e produtos esperando por você.'
subject: `${nome_cliente}, tem novidades na Modify`
```

**buyer-review-reminder.ts**
```
categoryTag: 'Novidades' | badge: LEMBRETE (#FFF8E1/#F57F17)
footerContext: 'buyer' | isMarketing: true
preheader: `Como foi sua experiência com a ${nome_marca}?`
subject: `${nome_cliente}, avalie sua compra`
```

- [ ] **Step 1: Rewrite all 9 template files**
- [ ] **Step 2: Verify build compiles** — `npx tsc --noEmit`
- [ ] **Step 3: Verify all 9 render correctly in EmailPreviewPage**
- [ ] **Step 4: Run full test suite** — `npx vitest run`
- [ ] **Step 5: Commit**

```bash
git add src/utils/email/templates/seller-welcome.ts src/utils/email/templates/seller-activation-nudge.ts src/utils/email/templates/seller-first-product.ts src/utils/email/templates/seller-order-delivered.ts src/utils/email/templates/seller-order-cancellation.ts src/utils/email/templates/seller-payment-failed.ts src/utils/email/templates/seller-reengagement.ts src/utils/email/templates/buyer-reengagement.ts src/utils/email/templates/buyer-review-reminder.ts
git commit -m "feat(email): migrate Wave 3 — Seller and Engajamento templates (9)"
```

---

## Task 9: Smoke tests for all 25 templates

**Files:**
- Create: `src/utils/email/__tests__/templates-smoke.test.ts`

- [ ] **Step 1: Write smoke tests**

```typescript
// src/utils/email/__tests__/templates-smoke.test.ts
import { describe, it, expect } from 'vitest';
import { templates } from '../templates';

// Mock data for each template (same as EmailPreviewPage MOCK_DATA)
const MOCK_DATA: Record<string, Record<string, unknown>> = {
  verification: { email: 'test@test.com', token: 'tok-123', fallbackCode: '123456' },
  password_reset: { email: 'test@test.com', code: '654321' },
  welcome: { email: 'test@test.com', name: 'Maria' },
  support_ticket: { ticketNumber: '42', subject: 'Test', category: 'Pedido', userName: 'João', userEmail: 'j@t.com', userType: 'Cliente', description: 'Test desc' },
  seller_new_sale: { orderNumber: 'ORD-001', totalAmount: 100, subtotal: 90, orderDate: '2026-01-01', paymentMethod: 'PIX', paymentStatus: 'Pago' },
  order_invoice: { orderNumber: 'ORD-001', customerName: 'Maria', invoiceUrl: 'https://example.com/nfe.pdf' },
  seller_welcome: { nome_seller: 'Maria' },
  buyer_order_confirmation: { nome_cliente: 'João', numero_pedido: 'ORD-001', nome_marca: 'Loja', valor_total: '100,00', endereco_entrega: 'Rua X' },
  buyer_order_shipped: { nome_cliente: 'João', numero_pedido: 'ORD-001', nome_marca: 'Loja', transportadora: 'PAC', codigo_rastreio: 'AB123', previsao_entrega: '5 dias' },
  buyer_order_delivered: { nome_cliente: 'João', numero_pedido: 'ORD-001', nome_marca: 'Loja' },
  seller_shipping_label_reminder: { nome_seller: 'Maria', numero_pedido: 'ORD-001' },
  seller_post_reminder: { nome_seller: 'Maria', numero_pedido: 'ORD-001', status_etiqueta: 'Gerada' },
  seller_post_reminder_urgent: { nome_seller: 'Maria', numero_pedido: 'ORD-001' },
  seller_shipment_confirmed: { nome_seller: 'Maria', numero_pedido: 'ORD-001', codigo_rastreio: 'AB123', previsao_entrega: '5 dias' },
  seller_order_delivered: { nome_seller: 'Maria', numero_pedido: 'ORD-001', nome_cliente: 'João', data_entrega: '01/01/2026' },
  seller_order_cancellation: { nome_seller: 'Maria', numero_pedido: 'ORD-001', tipo_evento: 'Cancelado' },
  buyer_order_update_cancellation: { nome_cliente: 'João', numero_pedido: 'ORD-001', tipo_evento: 'Cancelado' },
  buyer_review_reminder: { nome_cliente: 'João', numero_pedido: 'ORD-001', nome_marca: 'Loja' },
  seller_activation_nudge: { nome_seller: 'Maria' },
  seller_first_product: { nome_seller: 'Maria' },
  seller_payment_failed: { nome_seller: 'Maria', nome_plano: 'Plus', mes_referencia: 'jan/2026', comissao_atual: '12%' },
  seller_reengagement: { nome_seller: 'Maria' },
  seller_ticket_resolved: { nome_seller: 'Maria', numero_ticket: '42', assunto_ticket: 'Envio' },
  buyer_ticket_resolved: { nome_cliente: 'João', numero_ticket: '43', assunto_ticket: 'Rastreio' },
  buyer_reengagement: { nome_cliente: 'João' },
};

describe('Email templates smoke tests', () => {
  const templateKeys = Object.keys(templates);

  it('has exactly 25 templates', () => {
    expect(templateKeys).toHaveLength(25);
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
        // Should contain one of the category tags
        const tags = ['Conta', 'Suporte', 'Pedido', 'Envio', 'Vendas', 'Pagamento', 'Sua Loja', 'Novidades'];
        const hasTag = tags.some(tag => result.html.includes(tag));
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
        expect(new Blob([result.html]).size).toBeLessThan(80 * 1024);
      });
    });
  });
});
```

- [ ] **Step 2: Run smoke tests**

Run: `npx vitest run src/utils/email/__tests__/templates-smoke.test.ts`
Expected: All tests PASS (125+ tests — 5 per template + 1 count)

- [ ] **Step 3: Commit**

```bash
git add src/utils/email/__tests__/templates-smoke.test.ts
git commit -m "test(email): add smoke tests for all 25 email templates"
```

---

## Task 10: Final validation

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 2: Run linter**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 4: Visual review of ALL 25 templates** in EmailPreviewPage (desktop + mobile)

- [ ] **Step 5: Final commit if any fixes needed**
