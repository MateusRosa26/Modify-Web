/**
 * Utilitário para fazer parse de posts do blog em Markdown
 * Extrai frontmatter e retorna objeto tipado (parser em JS puro, compatível com browser)
 */

import type { BlogPost } from '@types/blog';
import { parseFrontmatter } from './parse-frontmatter';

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

  const { data, content } = parseFrontmatter(markdownContent);

  // Validar campos obrigatórios
  if (!data.title || !data.slug || !data.description || !data.author || !data.date) {
    throw new Error(`Post "${slug}" está faltando campos obrigatórios no frontmatter`);
  }

  const dateStr = String(data.date ?? '').slice(0, 10);
  const updatedStr = data.updated != null ? String(data.updated).slice(0, 10) : undefined;

  // Construir objeto BlogPost
  const blogPost: BlogPost = {
    slug: data.slug,
    title: data.title,
    description: data.description,
    author: data.author,
    date: dateStr,
    updated: updatedStr,
    category: data.category,
    tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
    image: data.image,
    imageAlt: data.imageAlt,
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
