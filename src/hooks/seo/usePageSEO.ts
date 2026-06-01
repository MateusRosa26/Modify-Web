import { useEffect } from 'react';
import { getCanonicalUrl, getOGTags, getTwitterTags } from '@config/seo';

export type ProductAvailability = 'in stock' | 'out of stock' | 'preorder';
export type ProductCondition = 'new' | 'used' | 'refurbished';

export interface ProductMeta {
  price: number;
  currency?: string;
  availability: ProductAvailability;
  brand?: string;
  retailerItemId?: string;
  condition?: ProductCondition;
}

export interface ArticleMeta {
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  section?: string;
  tags?: string[];
}

export interface PageSEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonical?: string;
  image?: string;
  noIndex?: boolean;
  type?: 'website' | 'article' | 'product';
  product?: ProductMeta;
  article?: ArticleMeta;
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
  product?: ProductMeta;
  article?: ArticleMeta;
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
  product,
  article,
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
    product,
    article,
  };
};
