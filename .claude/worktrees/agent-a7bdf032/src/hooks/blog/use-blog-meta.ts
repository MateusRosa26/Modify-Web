/**
 * Hook para gerenciar meta tags dinâmicas do blog
 * Atualiza title, description, Open Graph, Twitter Cards, etc.
 */

import { useEffect } from 'react';
import type { BlogPostMetadata } from '@/types/blog';

const SITE_URL = 'https://www.modifybr.com.br';
const DEFAULT_TITLE = 'Modify - Marketplace de Moda Independente Brasileira';
const DEFAULT_DESCRIPTION = 'Descubra peças autênticas de marcas brasileiras na Modify. Marketplace de moda independente com transparência total.';

/**
 * Cria ou atualiza uma meta tag
 */
function setMetaTag(property: string, content: string, isProperty: boolean = false): void {
  const selector = isProperty ? `meta[property="${property}"]` : `meta[name="${property}"]`;
  let element = document.querySelector(selector) as HTMLMetaElement;

  if (!element) {
    element = document.createElement('meta');
    if (isProperty) {
      element.setAttribute('property', property);
    } else {
      element.setAttribute('name', property);
    }
    document.head.appendChild(element);
  }

  element.setAttribute('content', content);
}

/**
 * Cria ou atualiza um link tag
 */
function setLinkTag(rel: string, href: string): void {
  const selector = `link[rel="${rel}"]`;
  let element = document.querySelector(selector) as HTMLLinkElement;

  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }

  element.setAttribute('href', href);
}

/**
 * Hook para atualizar meta tags de uma página de listagem do blog
 */
export function useBlogListMeta() {
  useEffect(() => {
    const title = 'Blog | Modify';
    const description = 'Descubra artigos sobre moda independente, sustentabilidade, tendências e muito mais no blog da Modify.';
    const url = `${SITE_URL}/blog`;

    // Title
    document.title = title;

    // Meta tags básicas
    setMetaTag('description', description);
    setMetaTag('keywords', 'blog moda, moda independente, moda sustentável, tendências moda, marketplace moda');

    // Open Graph
    setMetaTag('og:type', 'website', true);
    setMetaTag('og:url', url, true);
    setMetaTag('og:title', title, true);
    setMetaTag('og:description', description, true);
    setMetaTag('og:image', `${SITE_URL}/og-image.jpg`, true);

    // Twitter Cards
    setMetaTag('twitter:card', 'summary_large_image', true);
    setMetaTag('twitter:url', url, true);
    setMetaTag('twitter:title', title, true);
    setMetaTag('twitter:description', description, true);
    setMetaTag('twitter:image', `${SITE_URL}/og-image.jpg`, true);

    // Canonical
    setLinkTag('canonical', url);

    // Cleanup: restaurar valores padrão ao desmontar
    return () => {
      document.title = DEFAULT_TITLE;
      setMetaTag('description', DEFAULT_DESCRIPTION);
      setMetaTag('og:type', 'website', true);
      setMetaTag('og:url', SITE_URL, true);
      setMetaTag('og:title', DEFAULT_TITLE, true);
      setMetaTag('og:description', DEFAULT_DESCRIPTION, true);
      setLinkTag('canonical', SITE_URL);
    };
  }, []);
}

/**
 * Hook para atualizar meta tags de um post individual
 */
export function useBlogPostMeta(post: BlogPostMetadata | undefined) {
  useEffect(() => {
    if (!post) return;

    const title = `${post.title} | Modify Blog`;
    const description = post.description;
    const url = `${SITE_URL}/blog/${post.slug}`;
    const image = post.image ? `${SITE_URL}${encodeURI(post.image)}` : `${SITE_URL}/og-image.jpg`;
    const imageAlt = post.imageAlt ?? `Imagem de destaque: ${post.title}`;
    const OG_IMAGE_WIDTH = 1200;
    const OG_IMAGE_HEIGHT = 630;

    // Title
    document.title = title;

    // Meta tags básicas
    setMetaTag('description', description);
    if (post.tags && post.tags.length > 0) {
      setMetaTag('keywords', post.tags.join(', '));
    }

    // Open Graph
    setMetaTag('og:type', 'article', true);
    setMetaTag('og:url', url, true);
    setMetaTag('og:title', post.title, true);
    setMetaTag('og:description', description, true);
    setMetaTag('og:image', image, true);
    setMetaTag('og:image:width', String(OG_IMAGE_WIDTH), true);
    setMetaTag('og:image:height', String(OG_IMAGE_HEIGHT), true);
    setMetaTag('og:image:alt', imageAlt, true);
    if (post.date) {
      setMetaTag('og:article:published_time', post.date, true);
    }
    if (post.updated) {
      setMetaTag('og:article:modified_time', post.updated, true);
    }
    if (post.author) {
      setMetaTag('og:article:author', post.author, true);
    }
    if (post.category) {
      setMetaTag('article:section', post.category, true);
    }
    if (post.tags && post.tags.length > 0) {
      post.tags.forEach(tag => {
        setMetaTag('article:tag', tag, true);
      });
    }

    // Twitter Cards
    setMetaTag('twitter:card', 'summary_large_image', true);
    setMetaTag('twitter:url', url, true);
    setMetaTag('twitter:title', post.title, true);
    setMetaTag('twitter:description', description, true);
    setMetaTag('twitter:image', image, true);
    setMetaTag('twitter:image:alt', imageAlt, true);

    // Canonical
    setLinkTag('canonical', url);

    // Cleanup: restaurar valores padrão ao desmontar
    return () => {
      document.title = DEFAULT_TITLE;
      setMetaTag('description', DEFAULT_DESCRIPTION);
      setMetaTag('og:type', 'website', true);
      setMetaTag('og:url', SITE_URL, true);
      setMetaTag('og:title', DEFAULT_TITLE, true);
      setMetaTag('og:description', DEFAULT_DESCRIPTION, true);
      setLinkTag('canonical', SITE_URL);
    };
  }, [post]);
}
