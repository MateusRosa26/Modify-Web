/**
 * Tipos TypeScript para o sistema de blog
 */

export interface BlogPostMetadata {
  slug: string;
  title: string;
  description: string;
  author: string;
  date: string;
  updated?: string;
  category?: string;
  tags?: string[];
  image?: string;
  /** Alt text para SEO e acessibilidade; se omitido, usa título do post */
  imageAlt?: string;
  featured?: boolean;
}

export interface BlogPost extends BlogPostMetadata {
  content: string; // HTML processado do markdown
}

export interface BlogIndex {
  posts: BlogPostMetadata[];
  lastUpdated: string;
}
