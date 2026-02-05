/**
 * Utilitário para fazer parse de posts do blog em Markdown
 * Extrai frontmatter YAML e retorna objeto tipado
 * 
 * REQUISITO: npm install gray-matter
 */

import type { BlogPost } from '@types/blog';
import { loadGrayMatter } from './blog-dependencies';

// Cache simples em memória para evitar re-parse
const parseCache = new Map<string, BlogPost>();

/**
 * Faz parse de um arquivo markdown de blog
 * @param markdownContent Conteúdo markdown completo (com frontmatter)
 * @param slug Slug do post (para cache)
 * @returns Objeto BlogPost com metadados e conteúdo
 */
export async function parseBlogPost(markdownContent: string, slug: string): Promise<BlogPost> {
  // Verificar cache
  if (parseCache.has(slug)) {
    return parseCache.get(slug)!;
  }

  // Carregar matter dinamicamente
  const matter = await loadGrayMatter();

  // Fazer parse do frontmatter
  const { data, content } = matter(markdownContent);

  // Validar campos obrigatórios
  if (!data.title || !data.slug || !data.description || !data.author || !data.date) {
    throw new Error(`Post "${slug}" está faltando campos obrigatórios no frontmatter`);
  }

  // Construir objeto BlogPost
  const blogPost: BlogPost = {
    slug: data.slug,
    title: data.title,
    description: data.description,
    author: data.author,
    date: data.date,
    updated: data.updated,
    category: data.category,
    tags: Array.isArray(data.tags) ? data.tags : [],
    image: data.image,
    featured: data.featured === true,
    content: content.trim(), // Markdown puro (será convertido para HTML depois)
  };

  // Armazenar no cache
  parseCache.set(slug, blogPost);

  return blogPost;
}

/**
 * Limpa o cache de parse (útil para desenvolvimento)
 */
export function clearParseCache(): void {
  parseCache.clear();
}
