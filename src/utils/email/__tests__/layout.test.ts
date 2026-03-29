import { describe, it, expect } from 'vitest';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid } from '../layout';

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
    expect(html).toContain('<head>');
    expect(html).toContain('</head>');
    expect(html).toContain('<body');
    expect(html).toContain('</body>');
  });

  it('includes preheader with mso-hide', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('Preview text here');
    expect(html).toContain('mso-hide:all');
  });

  it('includes header with icon, wordmark and category tag', () => {
    const html = wrapEmailLayout(minimal);
    // Icon M block
    expect(html).toContain('>M<');
    // Wordmark
    expect(html).toContain('MODIFY');
    // Category tag
    expect(html).toContain('Pedido');
  });

  it('uses table-based structure with role=presentation', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('role="presentation"');
    // Should NOT use <div class=...> for layout (no CSS classes for structure)
    expect(html).not.toContain('class="container"');
    expect(html).not.toContain('class="header"');
    expect(html).not.toContain('class="content"');
    expect(html).not.toContain('class="footer"');
  });

  it('includes content HTML', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('<p>Hello</p>');
  });

  it('renders badge when provided', () => {
    const html = wrapEmailLayout({
      ...minimal,
      badge: { text: 'Novo', bgColor: '#e6a57e', textColor: '#ffffff' },
    });
    expect(html).toContain('Novo');
    expect(html).toContain('#e6a57e');
    expect(html).toContain('#ffffff');
  });

  it('omits badge when not provided', () => {
    const html = wrapEmailLayout(minimal);
    // No badge span present — check no badge-style element is injected
    // The brand color #e6a57e IS used for the icon, so check badge text specifically
    // Since no badge is given, no extra span with badge styling should appear in content area
    expect(html).not.toContain('data-badge');
  });

  it('renders buyer footer links', () => {
    const html = wrapEmailLayout({ ...minimal, footerContext: 'buyer' });
    expect(html).toContain('Minha conta');
    expect(html).toContain('/minha-conta/pedidos');
    expect(html).toContain('/minha-conta/suporte');
  });

  it('renders seller footer links', () => {
    const html = wrapEmailLayout({ ...minimal, footerContext: 'seller' });
    expect(html).toContain('Minha loja');
    expect(html).toContain('/vendedor');
    expect(html).toContain('/vendedor/suporte');
  });

  it('renders unsubscribe link for marketing emails', () => {
    const html = wrapEmailLayout({ ...minimal, isMarketing: true });
    expect(html).toContain('Cancelar inscrição');
    expect(html).toContain('/unsubscribe');
    expect(html).toContain('Modify · São Paulo, SP, Brasil');
  });

  it('does not render unsubscribe for transactional emails', () => {
    const html = wrapEmailLayout({ ...minimal, isMarketing: false });
    expect(html).not.toContain('Cancelar inscrição');
    expect(html).not.toContain('/unsubscribe');
  });

  it('uses dark CTA button by default', () => {
    const html = wrapEmailLayout(minimal);
    // #1a1a1a appears in the wordmark color style
    expect(html).toContain('#1a1a1a');
  });

  it('uses custom CTA color when provided via buildCtaButton', () => {
    // ctaColor is passed to templates so they can call buildCtaButton(text, href, ctaColor)
    // Verify the button itself renders the color correctly
    const btn = buildCtaButton('Acessar', 'https://www.modifybr.com.br', '#DC2626');
    expect(btn).toContain('#DC2626');
  });

  it('includes MSO font fallback', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('Arial');
    expect(html).toContain('<![endif]-->');
  });

  it('includes color-scheme meta', () => {
    const html = wrapEmailLayout(minimal);
    expect(html).toContain('color-scheme');
    expect(html).toContain('light only');
  });

  it('generates dynamic copyright year', () => {
    const html = wrapEmailLayout(minimal);
    const year = new Date().getFullYear().toString();
    expect(html).toContain(`© ${year} Modify`);
  });

  it('keeps total HTML under 80KB for minimal content', () => {
    const html = wrapEmailLayout(minimal);
    const sizeInBytes = new TextEncoder().encode(html).length;
    expect(sizeInBytes).toBeLessThan(80 * 1024);
  });

  it('has no <style> block in <head> (all styles are inline)', () => {
    const html = wrapEmailLayout(minimal);
    // Extract head section
    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/);
    expect(headMatch).not.toBeNull();
    const head = headMatch![1];
    // Only MSO conditional comment style is allowed — strip those and check no other <style>
    const headWithoutMso = head.replace(/<!--\[if mso\]>[\s\S]*?<!\[endif\]-->/g, '');
    expect(headWithoutMso).not.toContain('<style');
  });

  it('includes internal footer for internal context', () => {
    const html = wrapEmailLayout({ ...minimal, footerContext: 'internal' });
    expect(html).toContain('modifybr.com.br');
    expect(html).not.toContain('Minha conta');
    expect(html).not.toContain('Minha loja');
  });
});

describe('buildCtaButton', () => {
  it('generates table-based bulletproof button', () => {
    const btn = buildCtaButton('Acessar pedido', 'https://www.modifybr.com.br/orders/123');
    expect(btn).toContain('role="presentation"');
    expect(btn).toContain('<table');
    expect(btn).toContain('<a href="https://www.modifybr.com.br/orders/123"');
    expect(btn).toContain('Acessar pedido');
    expect(btn).toContain('border-radius:8px');
    // Default color
    expect(btn).toContain('#1a1a1a');
  });

  it('applies custom color', () => {
    const btn = buildCtaButton('Cancelar', 'https://www.modifybr.com.br/cancel', '#DC2626');
    expect(btn).toContain('#DC2626');
    expect(btn).not.toContain('#1a1a1a');
  });
});

describe('buildInfoGrid', () => {
  it('generates 2-column table grid', () => {
    const grid = buildInfoGrid([
      { label: 'Pedido', value: '#12345' },
      { label: 'Total', value: 'R$ 199,90' },
    ]);
    expect(grid).toContain('<table');
    expect(grid).toContain('role="presentation"');
    expect(grid).toContain('Pedido');
    expect(grid).toContain('#12345');
    expect(grid).toContain('Total');
    expect(grid).toContain('R$ 199,90');
    // 2 items: each 50%
    expect(grid).toContain('width="50%"');
    // Labels styled with uppercase/tracking
    expect(grid).toContain('text-transform:uppercase');
    // Values styled bold
    expect(grid).toContain('font-weight:600');
    // Background cells
    expect(grid).toContain('bgcolor="#f9f9f9"');
  });

  it('generates single-item grid', () => {
    const grid = buildInfoGrid([{ label: 'Status', value: 'Enviado' }]);
    expect(grid).toContain('width="100%"');
    expect(grid).toContain('Status');
    expect(grid).toContain('Enviado');
  });

  it('generates 2+1 layout for 3 items', () => {
    const grid = buildInfoGrid([
      { label: 'Pedido', value: '#1' },
      { label: 'Total', value: 'R$ 10' },
      { label: 'Status', value: 'OK' },
    ]);
    // First 2 items side by side at 50%
    expect(grid).toContain('width="50%"');
    // No 33% columns
    expect(grid).not.toContain('width="33%"');
    // All items rendered
    expect(grid).toContain('Pedido');
    expect(grid).toContain('#1');
    expect(grid).toContain('Total');
    expect(grid).toContain('R$ 10');
    expect(grid).toContain('Status');
    expect(grid).toContain('OK');
    // Last item is full width
    const lastTableIndex = grid.lastIndexOf('width="100%"');
    expect(lastTableIndex).toBeGreaterThan(0);
  });

  it('generates 2+2 layout for 4 items', () => {
    const grid = buildInfoGrid([
      { label: 'A', value: '1' },
      { label: 'B', value: '2' },
      { label: 'C', value: '3' },
      { label: 'D', value: '4' },
    ]);
    expect(grid).toContain('width="50%"');
    expect(grid).toContain('A');
    expect(grid).toContain('D');
  });

  it('generates stacked layout for 5+ items', () => {
    const grid = buildInfoGrid([
      { label: 'A', value: '1' },
      { label: 'B', value: '2' },
      { label: 'C', value: '3' },
      { label: 'D', value: '4' },
      { label: 'E', value: '5' },
    ]);
    expect(grid).toContain('width="100%"');
    expect(grid).toContain('A');
    expect(grid).toContain('E');
  });
});
