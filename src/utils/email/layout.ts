/**
 * Layout base para emails - Modify
 * Estrutura e estilos compartilhados por todos os templates.
 * Use wrapEmailLayout() para envolver o conteúdo específico de cada email.
 *
 * Logo: mesma do header (LOGO_MODIFAY_FINAL.png).
 * Header: fundo claro (branco) para a logo ficar legível; faixa fina na cor da marca abaixo.
 *
 * - Em dev: origem atual + /src/assets/Logos/LOGO_MODIFAY_FINAL.png (Vite serve o asset).
 * - Em produção: VITE_APP_URL/logo-email.png (arquivo em public/logo-email.png no deploy).
 */

export interface EmailLayoutOptions {
  /** Título da página (tag <title>) */
  title: string;
  /** Título exibido no header do email (ex: "Verificação de Email") */
  headerTitle: string;
  /** Subtítulo opcional no header (ex: "Verifique seu email") */
  headerSubtitle?: string;
  /** Conteúdo HTML principal (corpo do email) */
  contentHtml: string;
  /** Cor dos botões no conteúdo (hex). Default: brand (#e6a57e) */
  accentColor?: string;
  /** Texto do rodapé. Default: mensagem padrão Modify */
  footerDisclaimer?: string;
  /** URL absoluta da logo. Se não informado, usa mesma do header (dev: asset; prod: /logo-email.png) */
  logoUrl?: string;
  /** Estilos CSS adicionais (ex: classes específicas do template) */
  customStyles?: string;
}

/** Header: fundo claro para a logo (Tailwind neutral-50) */
const HEADER_BG = '#FAFAFA';
/** Cor chart (Tailwind): botões */
const CHART_COLOR = '#7EBFE6';
/** Cor brand: linha do topo do card do corpo */
const BRAND_LINE = '#e6a57e';
const DEFAULT_ACCENT = '#e6a57e';
const DEFAULT_FOOTER = '© 2024 Modify. Todos os direitos reservados.\nEste é um email automático, não responda.';

/** Caminho do asset da logo no app (header). Em dev o Vite serve em /src/assets/Logos/LOGO_MODIFAY_FINAL.png */
const LOGO_ASSET_PATH = '/src/assets/Logos/LOGO_MODIFAY_FINAL.png';

function getDefaultLogoUrl(): string {
  const env = typeof import.meta !== 'undefined' ? (import.meta as { env?: { DEV?: boolean; VITE_APP_URL?: string } }).env : undefined;
  const isDev = env?.DEV === true;
  const baseUrl = env?.VITE_APP_URL || 'https://www.modifybr.com.br';

  if (isDev && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin + LOGO_ASSET_PATH;
  }
  return `${baseUrl}/logo-email.png`;
}

/**
 * Gera o HTML completo do email usando o layout base.
 * Inclui: DOCTYPE, head (meta, estilos), header com logo, área de conteúdo e footer.
 */
export function wrapEmailLayout(options: EmailLayoutOptions): string {
  const {
    title,
    headerTitle,
    headerSubtitle = '',
    contentHtml,
    accentColor = DEFAULT_ACCENT,
    footerDisclaimer = DEFAULT_FOOTER,
    logoUrl,
    customStyles = '',
  } = options;

  const footerParagraphs = footerDisclaimer.split('\n').filter(Boolean);
  const logoSrc = logoUrl ?? getDefaultLogoUrl();
  const headerBrand = `<img src="${escapeHtml(logoSrc)}" alt="MODIFY" width="140" style="max-width:140px;height:auto;display:block;margin:0 auto;border:0;" />`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: ${HEADER_BG}; padding: 24px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header img { max-width: 140px; height: auto; display: block; margin: 0 auto; border: 0; }
    .header p { margin: 12px 0 0 0; font-size: 14px; color: #404040; }
    .content { padding: 30px; background: #f9f9f9; border: 1px solid #eee; border-top: 4px solid ${BRAND_LINE}; }
    .content h2 { margin-top: 0; color: #333; }
    .button {
      display: inline-block;
      background: ${CHART_COLOR};
      color: white !important;
      padding: 12px 24px;
      text-decoration: none;
      border-radius: 6px;
      margin: 16px 0;
      font-weight: 600;
    }
    .code {
      background: #e5e7eb;
      padding: 15px;
      border-radius: 6px;
      font-family: monospace;
      font-size: 18px;
      text-align: center;
      margin: 16px 0;
    }
    .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; border-radius: 0 0 8px 8px; }
    .footer p { margin: 4px 0; }
    ${customStyles}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      ${headerBrand}
      <p>${escapeHtml(headerSubtitle || headerTitle)}</p>
    </div>
    <div class="content">
      ${contentHtml}
    </div>
    <div class="footer">
      ${footerParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ')}
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (ch) => map[ch] ?? ch);
}
