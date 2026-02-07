/**
 * Componente de card para preview de post do blog
 * Segue padrão visual similar ao ProductCard
 */

import React from 'react';
import { Link } from 'react-router-dom';
import type { BlogPostMetadata } from '@/types/blog';
import { ROUTES } from '@constants/routes';
import './BlogCard.css';

interface BlogCardProps {
  post: BlogPostMetadata;
}

/** Alt text otimizado para SEO: descritivo e com contexto do artigo */
function getImageAlt(post: BlogPostMetadata): string {
  return post.imageAlt ?? `Imagem de destaque: ${post.title}`;
}

export const BlogCard: React.FC<BlogCardProps> = ({ post }) => {
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <Link 
      to={`${ROUTES.BLOG}/${post.slug}`}
      className="blog-card"
      aria-label={`Ler post: ${post.title}`}
    >
      {post.image && (
        <div className="blog-card-image">
          <img 
            src={encodeURI(post.image)} 
            alt={getImageAlt(post)}
            width="400"
            height="300"
            loading="lazy"
            decoding="async"
          />
        </div>
      )}
      <div className="blog-card-content">
        {post.category && (
          <span className="blog-card-category">{post.category}</span>
        )}
        <h3 className="blog-card-title">{post.title}</h3>
        <p className="blog-card-description">{post.description}</p>
        <div className="blog-card-footer">
          <time dateTime={post.date} className="blog-card-date">
            {formatDate(post.date)}
          </time>
          {post.featured && (
            <span className="blog-card-featured">Destaque</span>
          )}
        </div>
      </div>
    </Link>
  );
};
