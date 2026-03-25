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
