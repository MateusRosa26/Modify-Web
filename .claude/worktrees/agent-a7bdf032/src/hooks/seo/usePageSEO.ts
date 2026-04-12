import { useEffect } from 'react';
import { getCanonicalUrl, getOGTags, getTwitterTags } from '@config/seo';

export interface PageSEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonical?: string;
  image?: string;
  noIndex?: boolean;
  type?: 'website' | 'article' | 'product';
}

export interface PageSEOData {
  fullTitle: string;
  description: string;
  keywords?: string;
  canonicalUrl: string;
  ogTags: ReturnType<typeof getOGTags>;
  twitterTags: ReturnType<typeof getTwitterTags>;
  noIndex: boolean;
  type: string;
}

/**
 * Hook para preparar dados de SEO por página
 * Retorna os dados processados para usar no Helmet
 */
export const usePageSEO = ({
  title,
  description,
  keywords,
  canonical,
  image,
  noIndex = false,
  type = 'website',
}: PageSEOProps): PageSEOData => {
  // Preparar dados
  const fullTitle = title.includes('Modify') ? title : `${title} | Modify`;
  const canonicalUrl = canonical ? getCanonicalUrl(canonical) : (typeof window !== 'undefined' ? getCanonicalUrl(window.location.pathname) : '');
  const ogTags = getOGTags(fullTitle, description, image, canonicalUrl);
  const twitterTags = getTwitterTags(fullTitle, description, image);

  // Atualizar document.title como fallback para crawlers que não executam JS
  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.title = fullTitle;
    }
  }, [fullTitle]);

  return {
    fullTitle,
    description,
    keywords,
    canonicalUrl,
    ogTags,
    twitterTags,
    noIndex,
    type,
  };
};
