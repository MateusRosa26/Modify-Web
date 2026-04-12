import React from 'react';
import { Helmet } from 'react-helmet-async';

export interface OrganizationSchema {
  '@context': string;
  '@type': 'Organization';
  name: string;
  url: string;
  logo?: string;
  sameAs?: string[]; // Links para redes sociais
}

export interface WebSiteSchema {
  '@context': string;
  '@type': 'WebSite';
  name: string;
  url: string;
  description?: string;
  potentialAction?: {
    '@type': 'SearchAction';
    target: string;
    'query-input': string;
  };
}

export interface ProductSchema {
  '@context': string;
  '@type': 'Product';
  name: string;
  description?: string;
  image?: string | string[];
  brand?: {
    '@type': 'Brand';
    name: string;
  };
  offers?: {
    '@type': 'Offer';
    url: string;
    priceCurrency: string;
    price: number;
    availability: string;
    priceValidUntil?: string;
  };
  aggregateRating?: {
    '@type': 'AggregateRating';
    ratingValue: number;
    reviewCount: number;
    bestRating?: number;
    worstRating?: number;
  };
  sku?: string;
  category?: string;
  material?: string;
  color?: string;
  additionalProperty?: Array<{
    '@type': 'PropertyValue';
    name: string;
    value: string;
  }>;
}

export interface LocalBusinessSchema {
  '@context': string;
  '@type': 'LocalBusiness' | 'Organization' | 'Store' | 'ClothingStore';
  name: string;
  image?: string;
  url: string;
  description?: string;
  aggregateRating?: {
    '@type': 'AggregateRating';
    ratingValue: number;
    reviewCount: number;
  };
}

export interface BreadcrumbListSchema {
  '@context': string;
  '@type': 'BreadcrumbList';
  itemListElement: Array<{
    '@type': 'ListItem';
    position: number;
    name: string;
    item?: string;
  }>;
}

type StructuredDataSchema = 
  | OrganizationSchema 
  | WebSiteSchema 
  | ProductSchema 
  | LocalBusinessSchema
  | BreadcrumbListSchema
  | Record<string, any>;

interface StructuredDataProps {
  data: StructuredDataSchema | StructuredDataSchema[];
}

/**
 * Componente para injetar dados estruturados (JSON-LD) no head da página
 * Usado para rich results no Google (Product, Organization, etc.)
 */
export const StructuredData: React.FC<StructuredDataProps> = ({ data }) => {
  const schemas = Array.isArray(data) ? data : [data];

  return (
    <Helmet>
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
};

/**
 * Helper para criar schema de Organization
 */
export const createOrganizationSchema = (
  name: string,
  url: string,
  logo?: string,
  socialLinks?: string[]
): OrganizationSchema => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name,
  url,
  ...(logo && { logo }),
  ...(socialLinks && socialLinks.length > 0 && { sameAs: socialLinks }),
});

/**
 * Helper para criar schema de WebSite com SearchAction
 */
export const createWebSiteSchema = (
  name: string,
  url: string,
  description?: string,
  searchUrl?: string
): WebSiteSchema => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name,
  url,
  ...(description && { description }),
  ...(searchUrl && {
    potentialAction: {
      '@type': 'SearchAction',
      target: searchUrl,
      'query-input': 'required name=search_term_string',
    },
  }),
});

/**
 * Helper para criar schema de Product
 * priceValidUntil: recomendado pelo Google para ofertas; padrão 12 meses à frente
 */
export const createProductSchema = (
  name: string,
  description: string,
  image: string | string[],
  brandName: string,
  price: number,
  priceCurrency: string,
  url: string,
  availability: 'InStock' | 'OutOfStock' | 'PreOrder' = 'InStock',
  rating?: { value: number; count: number },
  sku?: string,
  category?: string,
  priceValidUntil?: string,
  material?: string,
  color?: string,
  additionalProperties?: Array<{ name: string; value: string }>
): ProductSchema => {
  const validUntil = priceValidUntil ?? (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split('T')[0];
  })();
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    image: Array.isArray(image) ? image : [image],
    brand: {
      '@type': 'Brand',
      name: brandName,
    },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency,
      price,
      availability: `https://schema.org/${availability}`,
      priceValidUntil: validUntil,
    },
    ...(rating && rating.count > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: rating.value,
        reviewCount: rating.count,
        bestRating: 5,
        worstRating: 1,
      },
    }),
    ...(sku && { sku }),
    ...(category && { category }),
    ...(material && { material }),
    ...(color && { color }),
    ...(additionalProperties && additionalProperties.length > 0 && {
      additionalProperty: additionalProperties.map(p => ({
        '@type': 'PropertyValue' as const,
        name: p.name,
        value: p.value,
      })),
    }),
  };
};

/**
 * Helper para criar schema de LocalBusiness (para lojas)
 */
export const createLocalBusinessSchema = (
  name: string,
  url: string,
  image?: string,
  description?: string,
  rating?: { value: number; count: number }
): LocalBusinessSchema => ({
  '@context': 'https://schema.org',
  '@type': 'Store',
  name,
  url,
  ...(image && { image }),
  ...(description && { description }),
  ...(rating && rating.count > 0 && {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: rating.value,
      reviewCount: rating.count,
    },
  }),
});

/**
 * Helper para criar schema de CollectionPage (páginas de categoria)
 */
export function createCollectionPageSchema(name: string, description: string, url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
  };
}

/**
 * Helper para criar schema de FAQPage
 */
export function createFAQPageSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

/**
 * Helper para criar schema de Promotion (Offer)
 */
export function createPromotionSchema(name: string, description: string, discount: string, validUntil?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name,
    description,
    discount,
    ...(validUntil ? { validThrough: validUntil } : {}),
  };
}

/**
 * Helper para criar schema de BlogPosting
 */
export function createBlogPostSchema(
  headline: string,
  description: string,
  url: string,
  datePublished: string,
  dateModified?: string,
  image?: string,
  authorName?: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline,
    description,
    url,
    datePublished,
    ...(dateModified ? { dateModified } : {}),
    ...(image ? { image } : {}),
    author: {
      '@type': 'Person',
      name: authorName || 'Equipe Modify',
      url: 'https://www.modifybr.com.br/blog',
    },
  };
}

/**
 * Helper para criar schema de BreadcrumbList
 */
export const createBreadcrumbSchema = (
  breadcrumbs: Array<{ name: string; url?: string }>
): BreadcrumbListSchema => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: breadcrumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    ...(crumb.url && { item: crumb.url }),
  })),
});
