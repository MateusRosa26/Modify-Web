import { next } from '@vercel/edge';

const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot/i;

const BASE_URL = 'https://www.modifybr.com.br';
const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg`;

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

// ─── Store handler ──────────────────────────────────────────────────
async function handleStore(
  id: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await supabaseFetch(
        supabaseUrl,
        supabaseKey,
        'seller_profiles',
        `id=eq.${encodeURIComponent(id)}&select=brand_name,bio,profile_image,cover_image`,
        controller.signal
      );
      const data = await resp.json();
      const store = Array.isArray(data) ? (data[0] ?? null) : null;

      const title = store?.brand_name
        ? `${store.brand_name} | Comprar Roupas na Modify`
        : 'Modify - Marketplace de Moda Independente Brasileira';

      const description = store?.bio
        ? store.bio.substring(0, 160)
        : 'Conheça esta loja no marketplace Modify. Moda independente brasileira com transparência em materiais e qualidade.';

      const image = store?.profile_image || store?.cover_image || DEFAULT_IMAGE;
      const storeUrl = `${BASE_URL}/store/${id}`;

      return new Response(
        buildOGHtml({ title, description, image, url: storeUrl }),
        {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, max-age=3600',
          },
        }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.error(`[middleware] Supabase fetch failed for store ${id}:`, err);
    return null;
  }
}

// ─── Product handler ────────────────────────────────────────────────
async function handleProduct(
  id: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      // Determine if id is UUID or slug
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const filter = isUUID ? `id=eq.${encodeURIComponent(id)}` : `slug=eq.${encodeURIComponent(id)}`;

      const resp = await supabaseFetch(
        supabaseUrl,
        supabaseKey,
        'products',
        `${filter}&select=id,name,price,sale_price,description,seller_id,seller:seller_profiles(brand_name)`,
        controller.signal
      );
      const data = await resp.json();
      const product = Array.isArray(data) ? (data[0] ?? null) : null;

      if (!product) return null;

      // Fetch primary image
      const productId = isUUID ? id : null;
      let imageUrl = DEFAULT_IMAGE;

      if (productId || product?.id) {
        const pid = productId || product.id;
        const imgResp = await supabaseFetch(
          supabaseUrl,
          supabaseKey,
          'product_images',
          `product_id=eq.${encodeURIComponent(pid)}&is_primary=eq.true&select=image`,
          controller.signal
        );
        const imgData = await imgResp.json();
        const primaryImg = Array.isArray(imgData) ? (imgData[0] ?? null) : null;

        if (primaryImg?.image) {
          imageUrl = primaryImg.image;
        } else {
          // Fallback: get any image for this product
          const imgResp2 = await supabaseFetch(
            supabaseUrl,
            supabaseKey,
            'product_images',
            `product_id=eq.${encodeURIComponent(pid)}&select=image&order=order.asc`,
            controller.signal
          );
          const imgData2 = await imgResp2.json();
          const anyImg = Array.isArray(imgData2) ? (imgData2[0] ?? null) : null;
          if (anyImg?.image) {
            imageUrl = anyImg.image;
          }
        }
      }

      const brandName = product.seller?.brand_name || '';
      const displayPrice = product.sale_price || product.price;

      const title = brandName
        ? `${product.name} | ${brandName} - Modify`
        : `${product.name} - Modify`;

      const descParts: string[] = [];
      if (displayPrice) descParts.push(formatPrice(displayPrice));
      if (product.description) {
        const cleanDesc = product.description.substring(0, 120);
        descParts.push(cleanDesc);
      }
      const description = descParts.length > 0
        ? descParts.join(' — ')
        : 'Compre moda independente brasileira na Modify. Peças únicas com transparência total.';

      const productUrl = `${BASE_URL}/product/${id}`;

      return new Response(
        buildOGHtml({ title, description, image: imageUrl, url: productUrl, type: 'product' }),
        {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, max-age=3600',
          },
        }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.error(`[middleware] Supabase fetch failed for product ${id}:`, err);
    return null;
  }
}

// ─── Main middleware ────────────────────────────────────────────────
export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const storeMatch = url.pathname.match(/^\/store\/([^/]+)$/);
  const productMatch = url.pathname.match(/^\/product\/([^/]+)$/);

  // Só intercepta /store/:id e /product/:id
  if (!storeMatch && !productMatch) return next();

  const ua = request.headers.get('user-agent') ?? '';

  // Usuários normais: passa direto para o SPA
  if (!CRAWLER_UA.test(ua)) return next();

  const id = (storeMatch?.[1] || productMatch?.[1])!;

  // Rejeita IDs malformados
  if (id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) return next();

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return next();

  let response: Response | null = null;

  if (storeMatch) {
    response = await handleStore(id, supabaseUrl, supabaseKey);
  } else if (productMatch) {
    response = await handleProduct(id, supabaseUrl, supabaseKey);
  }

  // Se falhou, deixa o SPA lidar
  return response || next();
}

export const config = {
  matcher: ['/store/:path*', '/product/:path*'],
};
