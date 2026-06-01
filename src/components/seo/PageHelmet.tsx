import React from 'react';
import { Helmet } from 'react-helmet-async';
import type { PageSEOData } from '@hooks/seo/usePageSEO';

interface PageHelmetProps {
  seoData: PageSEOData;
  prevPage?: string;
  nextPage?: string;
}

/**
 * Componente para renderizar meta tags de SEO no head
 * Usa dados preparados pelo hook usePageSEO
 */
export const PageHelmet: React.FC<PageHelmetProps> = ({ seoData, prevPage, nextPage }) => {
  const {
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
  } = seoData;

  const isProduct = type === 'product' && !!product;
  const productCurrency = product?.currency || 'BRL';
  const productCondition = product?.condition || 'new';
  const isArticle = type === 'article' && !!article;

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      {noIndex && <meta name="robots" content="noindex, nofollow" />}

      {/* Canonical URL */}
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

      {/* Hreflang */}
      {canonicalUrl && <link rel="alternate" hrefLang="pt-BR" href={canonicalUrl} />}
      {canonicalUrl && <link rel="alternate" hrefLang="x-default" href={canonicalUrl} />}

      {/* Pagination */}
      {prevPage && <link rel="prev" href={prevPage} />}
      {nextPage && <link rel="next" href={nextPage} />}

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={ogTags['og:title']} />
      <meta property="og:description" content={ogTags['og:description']} />
      <meta property="og:image" content={ogTags['og:image']} />
      {ogTags['og:image'] && (
        <>
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:image:alt" content={fullTitle} />
        </>
      )}
      {ogTags['og:url'] && <meta property="og:url" content={ogTags['og:url']} />}
      <meta property="og:site_name" content={ogTags['og:site_name']} />
      <meta property="og:locale" content="pt_BR" />

      {/* Article metadata (Open Graph article namespace) */}
      {isArticle && article && (
        <>
          {article.publishedTime && (
            <meta property="article:published_time" content={article.publishedTime} />
          )}
          {article.modifiedTime && (
            <meta property="article:modified_time" content={article.modifiedTime} />
          )}
          {article.author && <meta property="article:author" content={article.author} />}
          {article.section && <meta property="article:section" content={article.section} />}
          {article.tags?.map((tag) => (
            <meta key={tag} property="article:tag" content={tag} />
          ))}
        </>
      )}

      {/* Pinterest Rich Pins (Product) — só renderiza em páginas de produto com dados completos */}
      {isProduct && product && (
        <>
          <meta property="product:price:amount" content={product.price.toFixed(2)} />
          <meta property="product:price:currency" content={productCurrency} />
          <meta property="product:availability" content={product.availability} />
          <meta property="product:condition" content={productCondition} />
          {product.brand && <meta property="product:brand" content={product.brand} />}
          {product.retailerItemId && (
            <meta property="product:retailer_item_id" content={product.retailerItemId} />
          )}
          {/* og:price duplicados para compatibilidade com crawlers que esperam og:price em vez de product:price */}
          <meta property="og:price:amount" content={product.price.toFixed(2)} />
          <meta property="og:price:currency" content={productCurrency} />
          <meta property="og:availability" content={product.availability} />
        </>
      )}

      {/* Twitter Card */}
      <meta name="twitter:card" content={twitterTags['twitter:card']} />
      <meta name="twitter:title" content={twitterTags['twitter:title']} />
      <meta name="twitter:description" content={twitterTags['twitter:description']} />
      <meta name="twitter:image" content={twitterTags['twitter:image']} />
      {twitterTags['twitter:image'] && (
        <meta name="twitter:image:alt" content={fullTitle} />
      )}
    </Helmet>
  );
};
