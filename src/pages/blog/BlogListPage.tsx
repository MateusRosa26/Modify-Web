/**
 * Página de listagem do blog
 * Segue estrutura visual do MarketplaceLayout
 */

import React from 'react';
import { useBlogPosts } from '@hooks/blog/use-blog-posts';
import { useBlogListMeta } from '@hooks/blog/use-blog-meta';
import { BlogCard } from '@components/blog/BlogCard';
import './BlogListPage.css';

export const BlogListPage: React.FC = () => {
  const { data: blogIndex, isLoading, error } = useBlogPosts();
  useBlogListMeta();

  // Debug logs
  React.useEffect(() => {
    console.log('[BlogListPage] Estado:', { isLoading, hasError: !!error, hasData: !!blogIndex, postsCount: blogIndex?.posts?.length || 0 });
    if (error) {
      console.error('[BlogListPage] Erro:', error);
    }
  }, [isLoading, error, blogIndex]);

  // Structured Data JSON-LD para Blog/CollectionPage
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog Modify',
    description: 'Blog sobre moda independente, sustentabilidade e tendências',
    url: 'https://modify.com.br/blog',
    blogPost: blogIndex?.posts.map(post => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      url: `https://modify.com.br/blog/${post.slug}`,
      datePublished: post.date,
      author: {
        '@type': 'Person',
        name: post.author,
      },
    })) || [],
    publisher: {
      '@type': 'Organization',
      name: 'Modify',
      url: 'https://modify.com.br',
    },
  };

  return (
    <div className="blog-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <main className="blog-main">
        <section className="marketplace-section blog-list-section">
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
              <div className="blog-grid">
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
