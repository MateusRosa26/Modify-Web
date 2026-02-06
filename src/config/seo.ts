/**
 * SEO Configuration
 * Constantes e helpers para otimização de SEO
 */

// URL base do site (usar variável de ambiente)
export const BASE_URL = import.meta.env.VITE_APP_URL || 'https://www.modifybr.com.br';

// Meta tags padrão (fallback)
export const DEFAULT_SEO = {
  title: 'Modify | Marketplace de Moda Independente Brasileira',
  description: 'Marketplace de moda independente com transparência total. Compre roupas de qualidade de marcas autorais brasileiras. Guias de medidas, materiais verificados e frete transparente.',
  keywords: 'marketplace de moda, comprar roupas online, moda independente brasil, marcas autorais, venda de roupas, moda brasileira, roupas online',
  ogImage: `${BASE_URL}/og-image.jpg`,
  twitterHandle: '@modify', // Atualizar se houver Twitter
};

// Helper para gerar URL canônica
export const getCanonicalUrl = (path: string): string => {
  // Remove trailing slash e query params
  const cleanPath = path.split('?')[0].replace(/\/$/, '');
  return `${BASE_URL}${cleanPath}`;
};

// Helper para gerar meta tags OG
export const getOGTags = (title: string, description: string, image?: string, url?: string) => ({
  'og:type': 'website',
  'og:title': title,
  'og:description': description,
  'og:image': image || DEFAULT_SEO.ogImage,
  'og:url': url || BASE_URL,
  'og:site_name': 'Modify',
});

// Helper para gerar meta tags Twitter
export const getTwitterTags = (title: string, description: string, image?: string) => ({
  'twitter:card': 'summary_large_image',
  'twitter:title': title,
  'twitter:description': description,
  'twitter:image': image || DEFAULT_SEO.ogImage,
  // 'twitter:site': DEFAULT_SEO.twitterHandle, // Descomentar se houver Twitter
});

// Tipos de página para SEO
export type PageType = 'home' | 'product' | 'store' | 'explore' | 'about' | 'pricing' | 'login' | 'signup';

// Keywords por tipo de página
export const KEYWORDS_BY_PAGE: Record<PageType, string> = {
  home: 'marketplace de moda, comprar roupas online, moda independente brasil, marcas autorais brasileiras',
  product: 'comprar roupa online, moda brasileira, roupa de qualidade, marca autoral',
  store: 'loja de roupa online, marca brasileira, moda independente',
  explore: 'explorar roupas, descobrir marcas, moda brasileira, roupas online',
  about: 'sobre modify, marketplace moda independente, plataforma moda brasileira',
  pricing: 'vender roupas online, marketplace para vendedores, abrir loja de roupa, alternativa nuvemshop',
  login: 'login modify, entrar marketplace',
  signup: 'cadastro modify, criar conta, comprar roupas online',
};
