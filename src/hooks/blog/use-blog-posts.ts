/**
 * Hook para buscar e gerenciar posts do blog
 * Usa React Query para cache automático
 */

import { useQuery } from '@tanstack/react-query';
import type { BlogPost, BlogPostMetadata, BlogIndex } from '@types/blog';
import { parseBlogPost } from '@utils/blog/parse-blog-post';
import { markdownToHtml } from '@utils/blog/markdown-to-html';

const BLOG_INDEX_URL = '/blog/blog-index.json';
const BLOG_POSTS_BASE_URL = '/blog/posts/';

/**
 * Busca o índice de posts do blog
 */
async function fetchBlogIndex(): Promise<BlogIndex> {
  const response = await fetch(BLOG_INDEX_URL);
  if (!response.ok) {
    throw new Error(`Erro ao buscar índice do blog: ${response.statusText}`);
  }
  return response.json();
}

/**
 * Busca um post individual por slug
 */
async function fetchBlogPost(slug: string): Promise<BlogPost> {
  const response = await fetch(`${BLOG_POSTS_BASE_URL}${slug}.md`);
  if (!response.ok) {
    throw new Error(`Erro ao buscar post "${slug}": ${response.statusText}`);
  }
  const markdown = await response.text();
  
  // Tentar fazer parse, mas capturar erro se dependências não estiverem instaladas
  let parsed;
  try {
    parsed = await parseBlogPost(markdown, slug);
  } catch (error: any) {
    if (error.message?.includes('não está instalado')) {
      throw error; // Re-lançar erro de dependência faltando
    }
    throw error;
  }
  
  // Converter markdown para HTML
  let htmlContent;
  try {
    htmlContent = await markdownToHtml(parsed.content);
  } catch (error: any) {
    if (error.message?.includes('não está instalado')) {
      throw error; // Re-lançar erro de dependência faltando
    }
    throw error;
  }
  
  return {
    ...parsed,
    content: htmlContent,
  };
}

/**
 * Hook para buscar lista de posts (apenas metadados)
 */
export function useBlogPosts() {
  return useQuery({
    queryKey: ['blog', 'index'],
    queryFn: fetchBlogIndex,
    staleTime: 10 * 60 * 1000, // 10 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
  });
}

/**
 * Hook para buscar um post individual por slug
 */
export function useBlogPost(slug: string) {
  return useQuery({
    queryKey: ['blog', 'post', slug],
    queryFn: () => fetchBlogPost(slug),
    enabled: !!slug,
    staleTime: 10 * 60 * 1000, // 10 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
  });
}

/**
 * Hook para buscar posts relacionados (mesma categoria)
 */
export function useRelatedPosts(currentSlug: string, category?: string, limit: number = 3) {
  const { data: index } = useBlogPosts();
  
  return useQuery({
    queryKey: ['blog', 'related', currentSlug, category],
    queryFn: async () => {
      if (!index || !category) return [];
      
      // Filtrar posts da mesma categoria, excluindo o post atual
      const related = index.posts
        .filter(post => post.category === category && post.slug !== currentSlug)
        .slice(0, limit);
      
      return related;
    },
    enabled: !!index && !!category && !!currentSlug,
    staleTime: 10 * 60 * 1000,
  });
}
