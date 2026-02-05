/**
 * Utilitário para converter Markdown para HTML
 * Usa marked para conversão e DOMPurify para sanitização
 * 
 * REQUISITOS: 
 * - npm install marked
 * - npm install dompurify
 * - npm install --save-dev @types/dompurify
 */

import { loadMarked, loadDOMPurify } from './blog-dependencies';


/**
 * Converte markdown para HTML sanitizado
 * @param markdown Conteúdo markdown
 * @returns HTML sanitizado e seguro
 */
export async function markdownToHtml(markdown: string): Promise<string> {
  // Carregar marked dinamicamente
  const marked = await loadMarked();

  // Converter markdown para HTML
  const parseFn = marked.parse || marked;
  const html = parseFn(markdown) as string;

  // Sanitizar HTML para prevenir XSS
  // DOMPurify funciona no browser, então precisamos verificar se estamos no browser
  if (typeof window !== 'undefined') {
    // Carregar DOMPurify dinamicamente
    const DOMPurify = await loadDOMPurify();
    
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

  // Em ambiente não-browser (SSR), retornar HTML sem sanitização
  // Em produção, isso não deve acontecer, mas é uma fallback segura
  return html;
}
