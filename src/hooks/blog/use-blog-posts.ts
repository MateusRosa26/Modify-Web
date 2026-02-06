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
  console.log('[Blog] Buscando índice:', BLOG_INDEX_URL);
  const response = await fetch(BLOG_INDEX_URL);
  console.log('[Blog] Resposta índice:', { ok: response.ok, status: response.status, statusText: response.statusText });
  
  if (!response.ok) {
    const errorMsg = `Erro ao buscar índice do blog: ${response.statusText} (${response.status})`;
    console.error('[Blog] Erro no índice:', errorMsg);
    throw new Error(errorMsg);
  }
  
  const data = await response.json();
  console.log('[Blog] Índice carregado:', { postsCount: data.posts?.length || 0, lastUpdated: data.lastUpdated });
  return data;
}

/**
 * Busca um post individual por slug
 */
async function fetchBlogPost(slug: string): Promise<BlogPost> {
  const url = `${BLOG_POSTS_BASE_URL}${slug}.md`;
  console.log('[Blog] Buscando post:', url);
  
  const response = await fetch(url);
  console.log('[Blog] Resposta fetch:', { ok: response.ok, status: response.status, statusText: response.statusText });
  
  if (!response.ok) {
    const errorMsg = `Erro ao buscar post "${slug}": ${response.statusText} (${response.status})`;
    console.error('[Blog] Erro no fetch:', errorMsg);
    throw new Error(errorMsg);
  }
  
  const markdown = await response.text();
  console.log('[Blog] Markdown recebido, tamanho:', markdown.length, 'caracteres');
  
  // Tentar fazer parse, mas capturar erro se dependências não estiverem instaladas
  let parsed;
  try {
    console.log('[Blog] Iniciando parse do markdown...');
    parsed = await parseBlogPost(markdown, slug);
    console.log('[Blog] Parse concluído:', { slug: parsed.slug, title: parsed.title });
  } catch (error: any) {
    console.error('[Blog] Erro no parse:', error);
    if (error.message?.includes('não está instalado')) {
      throw error; // Re-lançar erro de dependência faltando
    }
    throw error;
  }
  
  // Converter markdown para HTML
  let htmlContent;
  try {
    console.log('[Blog] Convertendo markdown para HTML...');
    htmlContent = await markdownToHtml(parsed.content);
    console.log('[Blog] HTML gerado, tamanho:', htmlContent.length, 'caracteres');
  } catch (error: any) {
    console.error('[Blog] Erro na conversão para HTML:', error);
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
