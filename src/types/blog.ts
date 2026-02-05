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
  featured?: boolean;
}

export interface BlogPost extends BlogPostMetadata {
  content: string; // HTML processado do markdown
}

export interface BlogIndex {
  posts: BlogPostMetadata[];
  lastUpdated: string;
}
