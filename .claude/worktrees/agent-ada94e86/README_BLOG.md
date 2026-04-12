# Blog - Guia de Instalação

## ⚠️ IMPORTANTE: Instalar Dependências

Antes de usar o blog, você precisa instalar as seguintes dependências:

```bash
npm install gray-matter marked dompurify
npm install --save-dev @types/dompurify
```

## Estrutura do Blog

O blog foi implementado seguindo a estrutura visual do site, usando `MarketplaceLayout` e padrões CSS existentes.

### Arquivos Criados

- `src/types/blog.ts` - Tipos TypeScript
- `src/utils/blog/` - Utilitários (parse, markdown-to-html)
- `src/hooks/blog/` - Hooks (use-blog-posts, use-blog-meta)
- `src/components/blog/` - Componentes (BlogCard)
- `src/pages/blog/` - Páginas (BlogListPage, BlogPostPage)
- `public/blog/` - Arquivos estáticos (posts, índice)

### Rotas

- `/blog` - Listagem de posts
- `/blog/:slug` - Post individual

### Adicionar Novos Posts

1. Crie um arquivo `.md` em `public/blog/posts/` com frontmatter YAML:

```markdown
---
title: "Título do Post"
slug: "titulo-do-post"
description: "Descrição para SEO (150-160 caracteres)"
author: "Modify"
date: "2025-02-05"
category: "Moda"
tags: ["moda", "sustentabilidade"]
image: "/blog/images/titulo-do-post.jpg"
featured: false
---

Conteúdo do post em Markdown...
```

2. Adicione os metadados em `public/blog/blog-index.json`:

```json
{
  "posts": [
    {
      "slug": "titulo-do-post",
      "title": "Título do Post",
      "description": "Descrição...",
      "author": "Modify",
      "date": "2025-02-05",
      "category": "Moda",
      "tags": ["moda", "sustentabilidade"],
      "image": "/blog/images/titulo-do-post.jpg",
      "featured": false
    }
  ],
  "lastUpdated": "2025-02-05"
}
```

3. (Opcional) Atualize `public/sitemap.xml` com a nova URL

## Funcionalidades

- ✅ SEO otimizado (meta tags dinâmicas, structured data)
- ✅ Lazy loading das páginas
- ✅ Cache automático com React Query
- ✅ Renderização de Markdown
- ✅ Posts relacionados
- ✅ Breadcrumbs
- ✅ Responsivo
