/**
 * Layout base para emails - Modify (Modern Card Design)
 *
 * Estrutura table-based com estilos inline para compatibilidade com Outlook.
 * Todos os templates de email dependem deste módulo.
 *
 * Exportações principais:
 *   - wrapEmailLayout(options)  — documento HTML completo
 *   - buildCtaButton(text, href, color?) — botão CTA bulletproof
 *   - buildInfoGrid(items) — grade de informações table-based
 *   - APP_URL — URL base do app
 *   - EmailTemplate — interface canônica { subject, html, text }
 *   - EmailLayoutOptions — interface de opções do layout
 */

import { escapeHtml } from './escape-html';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

export const APP_URL: string =
  (typeof import.meta !== 'undefined'
    ? (import.meta as { env?: { VITE_APP_URL?: string } }).env?.VITE_APP_URL
    : undefined) || 'https://www.modifybr.com.br';

// ---------------------------------------------------------------------------
// Tipos exportados
// ---------------------------------------------------------------------------

/** Estrutura canônica de um email pronto para envio. */
export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

/** Opções para geração do HTML do layout base. */
export interface EmailLayoutOptions {
  /** Título da aba/janela (tag <title>) */
  title: string;
  /** Texto de pré-visualização (preheader) */
  preheader: string;
  /** Tag de categoria exibida no cabeçalho (ex: "Pedido", "Vendas") */
  categoryTag: string;
  /** Conteúdo HTML principal do email */
  contentHtml: string;
  /** Badge opcional exibido acima do conteúdo */
  badge?: { text: string; bgColor: string; textColor: string };
  /** Cor do CTA (hex). Default: #1a1a1a */
  ctaColor?: string;
  /** Contexto do rodapé — define os links exibidos */
  footerContext: 'buyer' | 'seller' | 'internal';
  /** Se true, exibe link de cancelamento de inscrição e endereço */
  isMarketing?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

/** Gera os links do rodapé conforme o contexto. */
function buildFooterLinks(
  context: 'buyer' | 'seller' | 'internal',
  isMarketing: boolean,
): string {
  const linkStyle =
    'color:#737373;font-size:11px;text-decoration:none;';
  const separatorStyle = 'color:#d4d4d4;margin:0 6px;font-size:11px;';

  let links: string;

  if (context === 'buyer') {
    links = [
      `<a href="${APP_URL}/minha-conta/pedidos" style="${linkStyle}">Minha conta</a>`,
      `<span style="${separatorStyle}">·</span>`,
      `<a href="${APP_URL}/minha-conta/suporte" style="${linkStyle}">Suporte</a>`,
      `<span style="${separatorStyle}">·</span>`,
      `<a href="${APP_URL}" style="${linkStyle}">modifybr.com.br</a>`,
    ].join('');
  } else if (context === 'seller') {
    links = [
      `<a href="${APP_URL}/vendedor" style="${linkStyle}">Minha loja</a>`,
      `<span style="${separatorStyle}">·</span>`,
      `<a href="${APP_URL}/vendedor/suporte" style="${linkStyle}">Suporte</a>`,
      `<span style="${separatorStyle}">·</span>`,
      `<a href="${APP_URL}" style="${linkStyle}">modifybr.com.br</a>`,
    ].join('');
  } else {
    links = `<a href="${APP_URL}" style="${linkStyle}">modifybr.com.br</a>`;
  }

  const marketing = isMarketing
    ? `<br><br><a href="${APP_URL}/unsubscribe" style="${linkStyle}">Cancelar inscrição</a><br><span style="color:#a3a3a3;font-size:10px;">Modify · São Paulo, SP, Brasil</span>`
    : '';

  return `${links}${marketing}`;
}

/** Gera o bloco de rodapé completo do email. */
function buildFooterHtml(
  context: 'buyer' | 'seller' | 'internal',
  isMarketing: boolean,
  year: number,
): string {
  const footerLinksHtml = buildFooterLinks(context, isMarketing);

  const marketingExtra = isMarketing
    ? `<p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">
        <a href="${APP_URL}/unsubscribe" style="color:#a3a3a3;text-decoration:underline;">Cancelar inscrição</a>
        &nbsp;·&nbsp; Modify · São Paulo, SP, Brasil
      </p>`
    : '';

  return `<!-- Links de navegação -->
          ${footerLinksHtml}
          <!-- Aviso automático -->
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          ${marketingExtra}
          <!-- Copyright -->
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>`;
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Gera o documento HTML completo do email usando o design Modern Card.
 * Estrutura table-based, estilos 100% inline, compatível com Outlook.
 */
export function wrapEmailLayout(options: EmailLayoutOptions): string {
  const {
    title,
    preheader,
    categoryTag,
    contentHtml,
    badge,
    ctaColor = '#1a1a1a',
    footerContext,
    isMarketing = false,
  } = options;

  const year = new Date().getFullYear();

  // Bloco de badge (acima do contentHtml)
  const badgeHtml = badge
    ? `<span data-badge style="display:inline-block;background:${escapeHtml(badge.bgColor)};color:${escapeHtml(badge.textColor)};font-size:10px;font-weight:600;padding:3px 10px;border-radius:99px;margin-bottom:12px;">${escapeHtml(badge.text)}</span><br>`
    : '';

  // Preheader padding (invisible filler to prevent email client from showing body text)
  const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('');

  const footerBlockHtml = buildFooterHtml(footerContext, isMarketing, year);

  // Suppress unused variable warning — ctaColor is part of the public API for templates
  void ctaColor;

  return `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <title>${escapeHtml(title)}</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <!-- Preheader -->
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${escapeHtml(preheader)}
  </div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
    ${preheaderPadding}
  </div>

  <!-- Wrapper externo 100% -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">

      <!-- Card 600px -->
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">

        <!-- Linha de destaque da marca -->
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>

        <!-- Cabeçalho -->
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <!-- Ícone -->
              <td width="32" style="width:32px;">
                <div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div>
              </td>
              <!-- Espaçamento -->
              <td width="10" style="width:10px;"></td>
              <!-- Marca -->
              <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
              <!-- Tag de categoria (direita) -->
              <td align="right">
                <span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">${escapeHtml(categoryTag)}</span>
              </td>
            </tr>
          </table>
        </td></tr>

        <!-- Conteúdo -->
        <tr><td style="padding:28px 24px;">
          ${badgeHtml}${contentHtml}
          <!-- Sign-off -->
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>

        <!-- Rodapé -->
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          ${footerBlockHtml}
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Gera um botão CTA bulletproof (table-based) compatível com todos os clientes de email.
 *
 * @param text  - Texto do botão
 * @param href  - URL de destino
 * @param color - Cor de fundo (hex). Default: #1a1a1a
 */
export function buildCtaButton(text: string, href: string, color = '#1a1a1a'): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr>
    <td align="center" bgcolor="${escapeHtml(color)}" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
      <a href="${escapeHtml(href)}" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">
        ${escapeHtml(text)}
      </a>
    </td>
  </tr>
</table>`;
}

/**
 * Gera uma grade de informações table-based.
 * Para 1-2 itens: lado a lado. Para 3+: empilhados verticalmente (evita
 * quebra de texto em colunas estreitas em dispositivos móveis).
 *
 * @param items - Array de { label, value }
 */
/**
 * Gera uma grade de informações table-based.
 * Layout responsivo:
 *   1 item  → largura total
 *   2 items → lado a lado (50% / 50%)
 *   3 items → 2 lado a lado + 1 largura total abaixo
 *   4 items → 2 + 2 (duas linhas de 50%)
 *   5+ items → empilhados verticalmente
 */
export function buildInfoGrid(items: Array<{ label: string; value: string }>): string {
  const cell = ({ label, value }: { label: string; value: string }, width: string, padStyle = 'padding:3px;') =>
    `<td width="${width}" style="width:${width};${padStyle}" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
            <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">${escapeHtml(label)}</div>
            <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(value)}</div>
          </td>
        </tr>
      </table>
    </td>`;

  if (items.length === 1) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>${cell(items[0], '100%', 'padding:3px 0;')}</tr>
</table>`;
  }

  if (items.length === 2) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    ${cell(items[0], '50%', 'padding:3px 3px 3px 0;')}
    ${cell(items[1], '50%', 'padding:3px 0 3px 3px;')}
  </tr>
</table>`;
  }

  if (items.length === 3) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    ${cell(items[0], '50%', 'padding:3px 3px 3px 0;')}
    ${cell(items[1], '50%', 'padding:3px 0 3px 3px;')}
  </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
  <tr>${cell(items[2], '100%', 'padding:3px 0;')}</tr>
</table>`;
  }

  if (items.length === 4) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    ${cell(items[0], '50%', 'padding:3px 3px 3px 0;')}
    ${cell(items[1], '50%', 'padding:3px 0 3px 3px;')}
  </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
  <tr>
    ${cell(items[2], '50%', 'padding:3px 3px 3px 0;')}
    ${cell(items[3], '50%', 'padding:3px 0 3px 3px;')}
  </tr>
</table>`;
  }

  // 5+ items: stacked
  const rows = items
    .map((item) => `<tr>${cell(item, '100%', 'padding:3px 0;')}</tr>`)
    .join('\n');

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  ${rows}
</table>`;
}
