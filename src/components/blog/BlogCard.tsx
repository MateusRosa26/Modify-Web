/**
 * Componente de card para preview de post do blog
 * Segue padrão visual similar ao ProductCard
 */

import React from 'react';
import { Link } from 'react-router-dom';
import type { BlogPostMetadata } from '@/types/blog';
import { ROUTES } from '@constants/routes';
import s from './BlogCard.module.css';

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
      className={s['blog-card']}
      aria-label={`Ler post: ${post.title}`}
    >
      {post.image && (
        <div className={s['blog-card-image']}>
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
      <div className={s['blog-card-content']}>
        {post.category && (
          <span className={s['blog-card-category']}>{post.category}</span>
        )}
        <h3 className={s['blog-card-title']}>{post.title}</h3>
        <p className={s['blog-card-description']}>{post.description}</p>
        <div className={s['blog-card-footer']}>
          <time dateTime={post.date} className={s['blog-card-date']}>
            {formatDate(post.date)}
          </time>
          {post.featured && (
            <span className={s['blog-card-featured']}>Destaque</span>
          )}
        </div>
      </div>
    </Link>
  );
};
