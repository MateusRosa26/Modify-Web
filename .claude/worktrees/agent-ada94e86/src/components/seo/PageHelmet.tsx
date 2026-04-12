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
  } = seoData;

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
