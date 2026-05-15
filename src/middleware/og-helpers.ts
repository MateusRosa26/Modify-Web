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

export type ProductAvailability = 'in stock' | 'out of stock' | 'preorder';
export type ProductCondition = 'new' | 'used' | 'refurbished';

export interface ProductMeta {
  name: string;
  description: string;
  image: string;
  url: string;
  price: number;
  currency: string;
  availability: ProductAvailability;
  condition: ProductCondition;
  brand?: string;
  retailerItemId?: string;
}

const SCHEMA_AVAILABILITY: Record<ProductAvailability, string> = {
  'in stock': 'https://schema.org/InStock',
  'out of stock': 'https://schema.org/OutOfStock',
  preorder: 'https://schema.org/PreOrder',
};

const SCHEMA_CONDITION: Record<ProductCondition, string> = {
  new: 'https://schema.org/NewCondition',
  used: 'https://schema.org/UsedCondition',
  refurbished: 'https://schema.org/RefurbishedCondition',
};

export function buildProductOGHtml(meta: ProductMeta): string {
  const e = escapeHtml;
  const priceStr = meta.price.toFixed(2);
  const title = meta.brand ? `${meta.name} | ${meta.brand} - Modify` : `${meta.name} - Modify`;

  const brandBlock = meta.brand
    ? `\n  <meta property="product:brand" content="${e(meta.brand)}" />`
    : '';
  const retailerBlock = meta.retailerItemId
    ? `\n  <meta property="product:retailer_item_id" content="${e(meta.retailerItemId)}" />`
    : '';

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: meta.name,
    description: meta.description,
    image: meta.image,
    url: meta.url,
    offers: {
      '@type': 'Offer',
      url: meta.url,
      priceCurrency: meta.currency,
      price: meta.price,
      availability: SCHEMA_AVAILABILITY[meta.availability],
      itemCondition: SCHEMA_CONDITION[meta.condition],
    },
  };
  if (meta.brand) {
    jsonLd.brand = { '@type': 'Brand', name: meta.brand };
  }
  if (meta.retailerItemId) {
    jsonLd.sku = meta.retailerItemId;
  }

  // Escape < to < to prevent breaking out of the <script> block.
  const jsonLdStr = JSON.stringify(jsonLd).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${e(title)}</title>
  <meta name="description" content="${e(meta.description)}" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${e(title)}" />
  <meta property="og:description" content="${e(meta.description)}" />
  <meta property="og:image" content="${e(meta.image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${e(meta.url)}" />
  <meta property="og:site_name" content="Modify" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="product:price:amount" content="${priceStr}" />
  <meta property="product:price:currency" content="${e(meta.currency)}" />
  <meta property="product:availability" content="${e(meta.availability)}" />
  <meta property="product:condition" content="${e(meta.condition)}" />${brandBlock}${retailerBlock}
  <meta property="og:price:amount" content="${priceStr}" />
  <meta property="og:price:currency" content="${e(meta.currency)}" />
  <meta property="og:availability" content="${e(meta.availability)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${e(title)}" />
  <meta name="twitter:description" content="${e(meta.description)}" />
  <meta name="twitter:image" content="${e(meta.image)}" />
  <link rel="canonical" href="${e(meta.url)}" />
  <script type="application/ld+json">${jsonLdStr}</script>
</head>
<body>
  <p><a href="${e(meta.url)}">${e(title)}</a></p>
</body>
</html>`;
}
