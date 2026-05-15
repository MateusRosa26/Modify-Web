// src/middleware/og-helpers.ts
// Pure helpers used by the root middleware.ts. No I/O, no fetch.

export const BASE_URL = 'https://www.modifybr.com.br';
export const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg`;

export const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot|pinterest/i;

export const GENDER_TO_SLUG: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',
};

export const GENDER_SLUGS = ['moda', 'moda-feminina', 'moda-masculina', 'moda-unisex'];

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatPrice(price: number): string {
  return `R$ ${price.toFixed(2).replace('.', ',')}`;
}

export function truncateAtWord(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  const sub = s.slice(0, maxLen);
  if (s[maxLen] === ' ') return sub + '...';
  const lastSpace = sub.lastIndexOf(' ');
  if (lastSpace === -1) return sub + '...';
  return sub.slice(0, lastSpace) + '...';
}

export function toAbsoluteImageUrl(url: string, supabaseUrl: string): string {
  if (!url) return DEFAULT_IMAGE;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/storage/')) return `${supabaseUrl}${url}`;
  return `${supabaseUrl}/storage/v1/object/public/${url}`;
}

export function matchNewProductUrl(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 4) return null;
  if (!GENDER_SLUGS.includes(parts[0])) return null;
  const productSlug = parts[3];
  const shortIdMatch = productSlug.match(/-([a-f0-9]{8})$/);
  return shortIdMatch ? shortIdMatch[1] : null;
}

export function matchNewStoreUrl(pathname: string): string | null {
  const match = pathname.match(/^\/loja\/([^/]+)$/);
  return match ? match[1] : null;
}

export interface OGHtmlOpts {
  title: string;
  description: string;
  image: string;
  url: string;
  type?: string;
}

export function buildOGHtml(opts: OGHtmlOpts): string {
  const eTitle = escapeHtml(opts.title);
  const eDesc = escapeHtml(opts.description);
  const eImage = escapeHtml(opts.image);
  const eUrl = escapeHtml(opts.url);
  const ogType = opts.type || 'website';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${eTitle}</title>
  <meta name="description" content="${eDesc}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${eTitle}" />
  <meta property="og:description" content="${eDesc}" />
  <meta property="og:image" content="${eImage}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${eUrl}" />
  <meta property="og:site_name" content="Modify" />
  <meta property="og:locale" content="pt_BR" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${eTitle}" />
  <meta name="twitter:description" content="${eDesc}" />
  <meta name="twitter:image" content="${eImage}" />
  <link rel="canonical" href="${eUrl}" />
</head>
<body>
  <p><a href="${eUrl}">${eTitle}</a></p>
</body>
</html>`;
}
