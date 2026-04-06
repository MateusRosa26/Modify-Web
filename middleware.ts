import { next } from '@vercel/edge';

const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot/i;

const BASE_URL = 'https://www.modifybr.com.br';
const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg`;

// Mapeamento gender enum → slug URL
const GENDER_TO_SLUG: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',
};

const GENDER_SLUGS = ['moda', 'moda-feminina', 'moda-masculina', 'moda-unisex'];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildOGHtml(opts: {
  title: string;
  description: string;
  image: string;
  url: string;
  type?: string;
}): string {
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

function supabaseFetch(
  supabaseUrl: string,
  supabaseKey: string,
  table: string,
  query: string,
  signal: AbortSignal
) {
  return fetch(
    `${supabaseUrl}/rest/v1/${table}?${query}&limit=1`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      signal,
    }
  );
}

function formatPrice(price: number): string {
  return `R$ ${price.toFixed(2).replace('.', ',')}`;
}

// ─── Resolve product URL nova ───────────────────────────────────────
async function resolveProductNewUrl(
  id: string,
  supabaseUrl: string,
  supabaseKey: string,
  signal: AbortSignal
): Promise<{ newUrl: string; product: any } | null> {
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const isShortId = /^[a-f0-9]{8}$/i.test(id);
  const filter = isUUID
    ? `id=eq.${encodeURIComponent(id)}`
    : isShortId
      ? `short_id=eq.${encodeURIComponent(id)}`
      : `slug=eq.${encodeURIComponent(id)}`;

  const resp = await supabaseFetch(
    supabaseUrl,
    supabaseKey,
    'products',
    `${filter}&select=id,name,slug,short_id,gender,price,sale_price,description,seller_id,category_id,subcategory_id,seller:seller_profiles(brand_name),categories:category_id(slug),subcategories:product_subcategories!subcategory_id(slug)`,
    signal
  );
  const data = await resp.json();
  const product = Array.isArray(data) ? (data[0] ?? null) : null;
  if (!product) return null;

  const genderSlug = GENDER_TO_SLUG[product.gender] || 'moda-feminina';
  const categorySlug = product.categories?.slug || 'categoria';
  const subcategorySlug = product.subcategories?.slug || 'subcategoria';
  const productSlug = product.slug || product.id;
  const shortId = product.short_id || product.id.slice(0, 8);

  return {
    newUrl: `${BASE_URL}/${genderSlug}/${categorySlug}/${subcategorySlug}/${productSlug}-${shortId}`,
    product,
  };
}

// ─── Resolve store URL nova ─────────────────────────────────────────
async function resolveStoreNewUrl(
  id: string,
  supabaseUrl: string,
  supabaseKey: string,
  signal: AbortSignal
): Promise<{ newUrl: string; store: any } | null> {
  // Tentar buscar por UUID ou slug
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const filter = isUUID
    ? `id=eq.${encodeURIComponent(id)}`
    : `slug=eq.${encodeURIComponent(id)}`;

  const resp = await supabaseFetch(
    supabaseUrl,
    supabaseKey,
    'seller_profiles',
    `${filter}&select=id,slug,brand_name,bio,profile_image,cover_image`,
    signal
  );
  const data = await resp.json();
  const store = Array.isArray(data) ? (data[0] ?? null) : null;
  if (!store) {
    // Tentar slug_redirects
    const redirectResp = await supabaseFetch(
      supabaseUrl,
      supabaseKey,
      'slug_redirects',
      `entity_type=eq.store&old_slug=eq.${encodeURIComponent(id)}&select=new_slug`,
      signal
    );
    const redirectData = await redirectResp.json();
    const redirect = Array.isArray(redirectData) ? (redirectData[0] ?? null) : null;
    if (redirect?.new_slug) {
      return { newUrl: `${BASE_URL}/loja/${redirect.new_slug}`, store: null };
    }
    return null;
  }

  const storeSlug = store.slug || store.id;
  return {
    newUrl: `${BASE_URL}/loja/${storeSlug}`,
    store,
  };
}

// Garante que a URL da imagem seja absoluta
function toAbsoluteImageUrl(url: string, supabaseUrl: string): string {
  if (!url) return DEFAULT_IMAGE;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Path relativo do Supabase Storage
  if (url.startsWith('/storage/')) return `${supabaseUrl}${url}`;
  return `${supabaseUrl}/storage/v1/object/public/${url}`;
}

// ─── OG handler para crawlers (produto) ─────────────────────────────
async function handleProductCrawler(
  product: any,
  canonicalUrl: string,
  supabaseUrl: string,
  supabaseKey: string,
  signal: AbortSignal
): Promise<Response> {
  let imageUrl = DEFAULT_IMAGE;

  // Buscar imagem primaria
  const imgResp = await supabaseFetch(
    supabaseUrl,
    supabaseKey,
    'product_images',
    `product_id=eq.${encodeURIComponent(product.id)}&is_primary=eq.true&select=image`,
    signal
  );
  const imgData = await imgResp.json();
  const primaryImg = Array.isArray(imgData) ? (imgData[0] ?? null) : null;

  if (primaryImg?.image) {
    imageUrl = toAbsoluteImageUrl(primaryImg.image, supabaseUrl);
  } else {
    const imgResp2 = await supabaseFetch(
      supabaseUrl,
      supabaseKey,
      'product_images',
      `product_id=eq.${encodeURIComponent(product.id)}&select=image&order=order.asc`,
      signal
    );
    const imgData2 = await imgResp2.json();
    const anyImg = Array.isArray(imgData2) ? (imgData2[0] ?? null) : null;
    if (anyImg?.image) imageUrl = toAbsoluteImageUrl(anyImg.image, supabaseUrl);
  }

  const brandName = product.seller?.brand_name || '';
  const displayPrice = product.sale_price || product.price;
  const title = brandName
    ? `${product.name} | ${brandName} - Modify`
    : `${product.name} - Modify`;

  const descParts: string[] = [];
  if (displayPrice) descParts.push(formatPrice(displayPrice));
  if (product.description) descParts.push(product.description.substring(0, 120));
  const description = descParts.length > 0
    ? descParts.join(' — ')
    : 'Compre moda independente brasileira na Modify. Peças únicas com transparência total.';

  return new Response(
    buildOGHtml({ title, description, image: imageUrl, url: canonicalUrl, type: 'product' }),
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, max-age=3600',
      },
    }
  );
}

// ─── OG handler para crawlers (loja) ────────────────────────────────
function handleStoreCrawler(store: any, canonicalUrl: string): Response {
  const title = store?.brand_name
    ? `${store.brand_name} | Comprar Roupas na Modify`
    : 'Modify - Marketplace de Moda Independente Brasileira';

  const description = store?.bio
    ? store.bio.substring(0, 160)
    : 'Conheça esta loja no marketplace Modify. Moda independente brasileira com transparência em materiais e qualidade.';

  const image = store?.profile_image || store?.cover_image || DEFAULT_IMAGE;

  return new Response(
    buildOGHtml({ title, description, image, url: canonicalUrl }),
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, max-age=3600',
      },
    }
  );
}

// ─── Matchers para URLs novas ──────────────────────────────────────
// Produto novo: /:gender/:category/:subcategory/:productSlug (slug termina com -shortid hex 8 chars)
function matchNewProductUrl(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 4) return null;
  if (!GENDER_SLUGS.includes(parts[0])) return null;
  const productSlug = parts[3];
  const shortIdMatch = productSlug.match(/-([a-f0-9]{8})$/);
  return shortIdMatch ? shortIdMatch[1] : null;
}

// Loja nova: /loja/:slug
function matchNewStoreUrl(pathname: string): string | null {
  const match = pathname.match(/^\/loja\/([^/]+)$/);
  return match ? match[1] : null;
}

// ─── Main middleware ────────────────────────────────────────────────
export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);

  // URLs antigas (redirect 301)
  const oldStoreMatch = url.pathname.match(/^\/store\/([^/]+)$/);
  const oldProductMatch = url.pathname.match(/^\/product\/([^/]+)$/);

  // URLs novas (OG tags para crawlers)
  const newProductShortId = !oldStoreMatch && !oldProductMatch ? matchNewProductUrl(url.pathname) : null;
  const newStoreSlug = !oldStoreMatch && !oldProductMatch ? matchNewStoreUrl(url.pathname) : null;

  const hasMatch = oldStoreMatch || oldProductMatch || newProductShortId || newStoreSlug;
  if (!hasMatch) return next();

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return next();

  const ua = request.headers.get('user-agent') ?? '';
  const isCrawler = CRAWLER_UA.test(ua);

  // URLs novas: só interceptar crawlers (usuarios normais usam a SPA)
  if ((newProductShortId || newStoreSlug) && !isCrawler) return next();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    // ── URLs antigas: redirect 301 ──
    if (oldProductMatch) {
      const id = oldProductMatch[1];
      if (id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) return next();
      const resolved = await resolveProductNewUrl(id, supabaseUrl, supabaseKey, controller.signal);
      if (!resolved) return next();

      if (isCrawler && resolved.product) {
        return await handleProductCrawler(resolved.product, resolved.newUrl, supabaseUrl, supabaseKey, controller.signal);
      }
      return Response.redirect(resolved.newUrl, 301);
    }

    if (oldStoreMatch) {
      const id = oldStoreMatch[1];
      if (id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) return next();
      const resolved = await resolveStoreNewUrl(id, supabaseUrl, supabaseKey, controller.signal);
      if (!resolved) return next();

      if (isCrawler && resolved.store) {
        return handleStoreCrawler(resolved.store, resolved.newUrl);
      }
      return Response.redirect(resolved.newUrl, 301);
    }

    // ── URLs novas: OG tags para crawlers ──
    if (newProductShortId) {
      const resolved = await resolveProductNewUrl(newProductShortId, supabaseUrl, supabaseKey, controller.signal);
      if (!resolved?.product) return next();
      return await handleProductCrawler(resolved.product, `${BASE_URL}${url.pathname}`, supabaseUrl, supabaseKey, controller.signal);
    }

    if (newStoreSlug) {
      const resolved = await resolveStoreNewUrl(newStoreSlug, supabaseUrl, supabaseKey, controller.signal);
      if (!resolved?.store) return next();
      return handleStoreCrawler(resolved.store, `${BASE_URL}${url.pathname}`);
    }
  } catch (err) {
    console.error(`[middleware] Error handling ${url.pathname}:`, err);
  } finally {
    clearTimeout(timeout);
  }

  return next();
}

export const config = {
  matcher: [
    '/store/:path*',
    '/product/:path*',
    '/loja/:path*',
    '/moda/:path*',
    '/moda-feminina/:path*',
    '/moda-masculina/:path*',
    '/moda-unisex/:path*',
  ],
};
