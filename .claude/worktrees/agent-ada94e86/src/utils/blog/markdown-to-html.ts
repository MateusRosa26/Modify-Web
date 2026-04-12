/**
 * Utilitário para converter Markdown para HTML
 * Usa marked para conversão e DOMPurify para sanitização
 */

import { marked } from 'marked';
import DOMPurify from 'dompurify';

// Configurar marked (v15+: headerIds/mangle removidos da API)
marked.setOptions({
  breaks: true,
  gfm: true,
});

/**
 * Converte markdown para HTML sanitizado
 * @param markdown Conteúdo markdown
 * @returns HTML sanitizado e seguro
 */
export async function markdownToHtml(markdown: string): Promise<string> {
  const html = await marked.parse(markdown);

  // Sanitizar HTML para prevenir XSS (DOMPurify só existe no browser)
  if (typeof window !== 'undefined') {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'em', 'u', 's',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li',
        'blockquote', 'pre', 'code',
        'a', 'img',
        'hr',
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
      ],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'id'],
      ALLOW_DATA_ATTR: false,
    });
  }

  return html;
}
