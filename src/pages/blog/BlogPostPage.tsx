/**
 * Página de post individual do blog
 * Segue estrutura visual do MarketplaceLayout
 */

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useBlogPost, useRelatedPosts } from '@hooks/blog/use-blog-posts';
import { useBlogPostMeta } from '@hooks/blog/use-blog-meta';
import { BlogCard } from '@components/blog/BlogCard';
import { StructuredData } from '@components/seo';
import { ROUTES } from '@constants/routes';
import { BASE_URL } from '@config/seo';
import s from './BlogPostPage.module.css';

export const BlogPostPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: post, isLoading, error } = useBlogPost(slug || '');
  const { data: relatedPosts } = useRelatedPosts(slug || '', post?.category, 3);
  
  useBlogPostMeta(post);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Structured Data JSON-LD para BlogPosting
  const structuredData = post ? {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    inLanguage: 'pt-BR',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${BASE_URL}/blog/${post.slug}`,
    },
    author: {
      '@type': 'Organization',
      name: 'Modify',
      url: BASE_URL,
    },
    datePublished: post.date,
    dateModified: post.updated || post.date,
    image: post.image
      ? {
          '@type': 'ImageObject' as const,
          url: `${BASE_URL}${encodeURI(post.image)}`,
          width: 1200,
          height: 630,
        }
      : {
          '@type': 'ImageObject' as const,
          url: `${BASE_URL}/og-image.jpg`,
          width: 1200,
          height: 630,
        },
    articleSection: post.category || 'Geral',
    keywords: post.tags?.join(', ') || '',
    publisher: {
      '@type': 'Organization',
      name: 'Modify',
      url: BASE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${BASE_URL}/og-image.jpg`,
        width: 1200,
        height: 630,
      },
    },
  } : null;

  // Breadcrumb Structured Data
  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Início',
        item: `${BASE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Blog',
        item: `${BASE_URL}/blog`,
      },
      ...(post ? [{
        '@type': 'ListItem',
        position: 3,
        name: post.title,
        item: `${BASE_URL}/blog/${post.slug}`,
      }] : []),
    ],
  };

  if (isLoading) {
    return (
      <div className={s['blog-page']}>
        <main className={s['blog-main']}>
          <section className={`marketplace-section ${s['blog-post-section']}`}>
            <div className="container">
              <div className="loading-state">
                <p>Carregando post...</p>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (error || !post) {
    // Log do erro para debug
    if (error) {
      console.error('[BlogPostPage] Erro ao carregar post:', error);
    }
    if (!post && !isLoading) {
      console.warn('[BlogPostPage] Post não encontrado. Slug:', slug, 'Error:', error);
    }

    return (
      <div className={s['blog-page']}>
        <main className={s['blog-main']}>
          <section className={`marketplace-section ${s['blog-post-section']}`}>
            <div className="container">
              <div className="empty-state">
                <p>Post não encontrado ou erro ao carregar.</p>
                {error && (
                  <p style={{ fontSize: '0.9rem', color: '#999', marginTop: '0.5rem' }}>
                    Erro: {error instanceof Error ? error.message : String(error)}
                  </p>
                )}
                <Link to={ROUTES.BLOG} className={s['back-link']}>
                  Voltar para o blog
                </Link>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className={s['blog-page']}>
      <StructuredData data={[...(structuredData ? [structuredData] : []), breadcrumbData]} />
      <main className={s['blog-main']}>
        <section className={`marketplace-section ${s['blog-post-section']}`}>
          <div className="container">
            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className={s.breadcrumbs}>
              <Link to={ROUTES.HOME}>Home</Link>
              <span className={s.separator}>/</span>
              <Link to={ROUTES.BLOG}>Blog</Link>
              <span className={s.separator}>/</span>
              <span className={s.current}>{post.title}</span>
            </nav>

            {/* Artigo */}
            <article className={s['blog-content']}>
              {post.category && (
                <span className={s['blog-category']}>{post.category}</span>
              )}
              <h1 className={s['blog-title']}>{post.title}</h1>
              <div className={s['blog-meta']}>
                <time dateTime={post.date} className={s['blog-date']}>
                  {formatDate(post.date)}
                </time>
                <span className={s['blog-author']}>Por {post.author}</span>
                {post.updated && post.updated !== post.date && (
                  <time dateTime={post.updated} className={s['blog-updated']}>
                    Atualizado em {formatDate(post.updated)}
                  </time>
                )}
              </div>
              {post.image && (
                <div className={s['blog-featured-image']}>
                  <img
                    src={encodeURI(post.image)}
                    alt={post.imageAlt ?? `Imagem de destaque: ${post.title}`}
                    width={1200}
                    height={630}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </div>
              )}
              <div
                className={s['blog-body']}
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            </article>

            {/* Posts Relacionados */}
            {relatedPosts && relatedPosts.length > 0 && (
              <section className={s['related-posts']}>
                <h2 className={s['related-posts-title']}>Posts Relacionados</h2>
                <div className={s['blog-grid']}>
                  {relatedPosts.map((relatedPost) => (
                    <BlogCard key={relatedPost.slug} post={relatedPost} />
                  ))}
                </div>
              </section>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
