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

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const storeMatch = url.pathname.match(/^\/store\/([^/]+)$/);

  // Só intercepta /store/:id; qualquer outra rota passa direto
  if (!storeMatch) return next();

  const ua = request.headers.get('user-agent') ?? '';

  // Usuários normais: passa direto para o index.html do SPA
  if (!CRAWLER_UA.test(ua)) return next();

  const id = storeMatch[1];

  // Rejeita IDs malformados antes de consultar o Supabase
  if (id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) return next();

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  // Se as variáveis de ambiente estiverem ausentes, passa direto (OG tags padrão do index.html)
  if (!supabaseUrl || !supabaseKey) return next();

  let store: {
    brand_name?: string;
    bio?: string;
    profile_image?: string;
    cover_image?: string;
  } | null = null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/stores?id=eq.${encodeURIComponent(id)}&select=brand_name,bio,profile_image,cover_image&limit=1`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
          },
          signal: controller.signal,
        }
      );
      const data = await resp.json();
      store = Array.isArray(data) ? (data[0] ?? null) : null;
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.error(`[middleware] Supabase fetch failed for store ${id}:`, err);
  }

  const title = store?.brand_name
    ? `${store.brand_name} | Comprar Roupas na Modify`
    : 'Modify - Marketplace de Moda Independente Brasileira';

  const description = store?.bio
    ? store.bio.substring(0, 160)
    : 'Conheça esta loja no marketplace Modify. Moda independente brasileira com transparência em materiais e qualidade.';

  // Prefere a logo (profile_image); usa cover como fallback
  const image = store?.profile_image || store?.cover_image || DEFAULT_IMAGE;
  const storeUrl = `${BASE_URL}/store/${id}`;

  // Pré-escapar valores de texto para evitar chamadas repetidas no template
  const eTitle = escapeHtml(title);
  const eDesc = escapeHtml(description);
  const eImage = escapeHtml(image);
  const eUrl = escapeHtml(storeUrl);

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${eTitle}</title>
  <meta name="description" content="${eDesc}" />
  <meta property="og:type" content="website" />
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

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, max-age=3600',
    },
  });
}

export const config = {
  matcher: ['/store/:path*'],
};
