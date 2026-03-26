/**
 * Página de listagem do blog
 * Segue estrutura visual do MarketplaceLayout
 */

import React from 'react';
import { useBlogPosts } from '@hooks/blog/use-blog-posts';
import { useBlogListMeta } from '@hooks/blog/use-blog-meta';
import { BlogCard } from '@components/blog/BlogCard';
import { StructuredData } from '@components/seo';
import { BASE_URL } from '@config/seo';
import s from './BlogListPage.module.css';

export const BlogListPage: React.FC = () => {
  const { data: blogIndex, isLoading, error } = useBlogPosts();
  useBlogListMeta();

  // Structured Data JSON-LD para Blog/CollectionPage
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog Modify',
    description: 'Blog sobre moda independente, sustentabilidade e tendências',
    url: `${BASE_URL}/blog`,
    inLanguage: 'pt-BR',
    blogPost: blogIndex?.posts.map(post => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      url: `${BASE_URL}/blog/${post.slug}`,
      datePublished: post.date,
      author: {
        '@type': 'Organization',
        name: 'Modify',
        url: BASE_URL,
      },
    })) || [],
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
  };

  return (
    <div className={s['blog-page']}>
      <StructuredData data={structuredData} />
      <main className={s['blog-main']}>
        <section className={`marketplace-section ${s['blog-list-section']}`}>
          <div className="container">
            <h1 className="section-title">Blog</h1>

            {isLoading && (
              <div className="loading-state">
                <p>Carregando posts...</p>
              </div>
            )}

            {error && (
              <div className="empty-state">
                <p>Erro ao carregar posts. Por favor, tente novamente mais tarde.</p>
              </div>
            )}

            {blogIndex && blogIndex.posts.length === 0 && (
              <div className="empty-state">
                <p>Nenhum post encontrado.</p>
              </div>
            )}

            {blogIndex && blogIndex.posts.length > 0 && (
              <div className={s['blog-grid']}>
                {blogIndex.posts.map((post) => (
                  <BlogCard key={post.slug} post={post} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
