# Reestruturação de URLs, Breadcrumbs, SEO e GEO — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrar todas as URLs do site Modify para pt-BR com slugs semânticos, breadcrumbs centralizados, redirects 301, sitemap dinâmico e structured data expandido.

**Architecture:** O projeto usa React 19 + Vite + React Router v6 + Supabase + Vercel. As novas URLs usam estrutura `/{genero}/{categoria}/{subcategoria}/{slug}-{shortid}` para produtos, `/loja/{slug}` para lojas, e paths em pt-BR para todas as áreas. Um componente Breadcrumb centralizado no layout substitui implementações espalhadas. Edge Middleware no Vercel faz redirects dinâmicos para URLs antigas com UUID.

**Tech Stack:** React 19, TypeScript, React Router v6, Supabase (PostgreSQL), Vercel (Edge Middleware), Tailwind CSS, React Helmet Async, Web Crypto API (SHA-256)

**Spec:** `docs/superpowers/specs/2026-03-29-url-restructure-seo-geo-design.md`

**Total de arquivos impactados:** ~77 arquivos

---

## Divisão em Fases

Este plano está dividido em **6 fases**, cada uma produzindo software funcional:

| Fase | Descrição | Tasks |
|------|-----------|-------|
| 1 | Fundação — utilitários, constantes, DB migrations | 1-5 |
| 2 | Rotas e navegação — route files, layouts, guards | 6-9 |
| 3 | Componentes de navegação — links internos em componentes | 10-14 |
| 4 | Páginas — atualizar navegação em todas as páginas | 15-22 |
| 5 | SEO — breadcrumbs, structured data, sitemap, robots | 23-28 |
| 6 | Redirects e deploy — vercel.json, Edge Middleware, emails | 29-32 |

---

## Fase 1: Fundação

### Task 1: Criar utilitários de URL (`src/utils/url.ts`)

**Files:**
- Create: `src/utils/url.ts`
- Create: `src/utils/__tests__/url.test.ts`

- [ ] **Step 1: Escrever testes para `slugify`**

```typescript
// src/utils/__tests__/url.test.ts
import { describe, it, expect } from 'vitest';
import { slugify } from '../url';

describe('slugify', () => {
  it('converte texto para slug', () => {
    expect(slugify('Vestido Floral Midi')).toBe('vestido-floral-midi');
  });

  it('remove acentos', () => {
    expect(slugify('Calça Jeans Básica')).toBe('calca-jeans-basica');
  });

  it('remove caracteres especiais', () => {
    expect(slugify('Blusa R$99,90 (promoção!)')).toBe('blusa-r-99-90-promocao');
  });

  it('remove hífens duplicados e leading/trailing', () => {
    expect(slugify('--vestido---floral--')).toBe('vestido-floral');
  });

  it('retorna string vazia para input vazio', () => {
    expect(slugify('')).toBe('');
  });
});
```

- [ ] **Step 2: Rodar teste para verificar que falha**

Run: `npx vitest run src/utils/__tests__/url.test.ts`
Expected: FAIL — `slugify` não existe

- [ ] **Step 3: Implementar `slugify`**

```typescript
// src/utils/url.ts

/**
 * Converte texto para slug URL-safe.
 * Remove acentos, caracteres especiais, normaliza hífens.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}
```

- [ ] **Step 4: Rodar teste para verificar que passa**

Run: `npx vitest run src/utils/__tests__/url.test.ts`
Expected: PASS

- [ ] **Step 5: Escrever testes para `generateShortId`**

```typescript
// Adicionar ao mesmo arquivo de teste
import { generateShortId } from '../url';

describe('generateShortId', () => {
  it('gera 8 caracteres hex a partir de UUID', async () => {
    const id = await generateShortId('ca576163-a207-4489-9d9f-9c51a98c219e');
    expect(id).toMatch(/^[a-f0-9]{8}$/);
    expect(id).toHaveLength(8);
  });

  it('é determinístico — mesmo UUID gera mesmo short ID', async () => {
    const uuid = 'ca576163-a207-4489-9d9f-9c51a98c219e';
    const id1 = await generateShortId(uuid);
    const id2 = await generateShortId(uuid);
    expect(id1).toBe(id2);
  });

  it('UUIDs diferentes geram short IDs diferentes', async () => {
    const id1 = await generateShortId('ca576163-a207-4489-9d9f-9c51a98c219e');
    const id2 = await generateShortId('11111111-1111-1111-1111-111111111111');
    expect(id1).not.toBe(id2);
  });
});
```

- [ ] **Step 6: Implementar `generateShortId`**

```typescript
// Adicionar a src/utils/url.ts

/**
 * Gera short ID de 8 chars hex a partir de UUID via SHA-256 truncado.
 * Não é reversível ao UUID original. Determinístico.
 */
export async function generateShortId(uuid: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(uuid);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex.substring(0, 8);
}
```

- [ ] **Step 7: Rodar testes**

Run: `npx vitest run src/utils/__tests__/url.test.ts`
Expected: PASS

- [ ] **Step 8: Escrever testes para validação e builders**

```typescript
// Adicionar ao mesmo arquivo de teste
import {
  isValidSlugSegment,
  isProductSlug,
  genderToSlug,
  slugToGender,
  buildProductUrl,
  buildStoreUrl,
  buildCategoryUrl,
  buildStoreCategoryUrl,
  RESERVED_SLUGS,
} from '../url';

describe('isValidSlugSegment', () => {
  it('aceita slugs válidos', () => {
    expect(isValidSlugSegment('vestidos')).toBe(true);
    expect(isValidSlugSegment('moda-feminina')).toBe(true);
    expect(isValidSlugSegment('camisetas-e-tops')).toBe(true);
  });

  it('rejeita slugs inválidos', () => {
    expect(isValidSlugSegment('')).toBe(false);
    expect(isValidSlugSegment('vestidos/')).toBe(false);
    expect(isValidSlugSegment('vestidos?q=1')).toBe(false);
    expect(isValidSlugSegment('MAIUSCULO')).toBe(false);
    expect(isValidSlugSegment('-leading')).toBe(false);
    expect(isValidSlugSegment('trailing-')).toBe(false);
    expect(isValidSlugSegment('../etc/passwd')).toBe(false);
  });

  it('rejeita slugs reservados', () => {
    expect(isValidSlugSegment('admin')).toBe(true); // isValidSlugSegment só valida formato
  });
});

describe('isProductSlug', () => {
  it('detecta slug de produto pelo short ID no final', () => {
    expect(isProductSlug('vestido-floral-midi-a7b3c1f2')).toBe(true);
    expect(isProductSlug('blusa-12345678')).toBe(true);
  });

  it('rejeita slugs sem short ID', () => {
    expect(isProductSlug('vestidos')).toBe(false);
    expect(isProductSlug('moda-feminina')).toBe(false);
    expect(isProductSlug('a7b3c1f2')).toBe(false); // precisa ter slug + short ID
  });
});

describe('genderToSlug / slugToGender', () => {
  it('converte gender enum para slug', () => {
    expect(genderToSlug('FEMININO')).toBe('moda-feminina');
    expect(genderToSlug('MASCULINO')).toBe('moda-masculina');
    expect(genderToSlug('UNISEX')).toBe('moda-unisex');
  });

  it('converte slug para gender', () => {
    expect(slugToGender('moda-feminina')).toBe('FEMININO');
    expect(slugToGender('moda-masculina')).toBe('MASCULINO');
    expect(slugToGender('moda-unisex')).toBe('UNISEX');
  });

  it('retorna null para slug inválido', () => {
    expect(slugToGender('invalido')).toBeNull();
  });
});

describe('buildProductUrl', () => {
  it('monta URL completa de produto', () => {
    const url = buildProductUrl('moda-feminina', 'vestidos', 'midi', 'vestido-floral', 'a7b3c1f2');
    expect(url).toBe('/moda-feminina/vestidos/midi/vestido-floral-a7b3c1f2');
  });
});

describe('buildStoreUrl', () => {
  it('monta URL de loja', () => {
    expect(buildStoreUrl('maria-fashion')).toBe('/loja/maria-fashion');
  });
});

describe('buildCategoryUrl', () => {
  it('monta URL de categoria', () => {
    expect(buildCategoryUrl('moda-feminina', 'vestidos')).toBe('/moda-feminina/vestidos');
  });

  it('monta URL de subcategoria', () => {
    expect(buildCategoryUrl('moda-feminina', 'vestidos', 'midi')).toBe('/moda-feminina/vestidos/midi');
  });
});

describe('buildStoreCategoryUrl', () => {
  it('monta URL de loja com categoria', () => {
    expect(buildStoreCategoryUrl('maria-fashion', 'vestidos')).toBe('/loja/maria-fashion/vestidos');
  });

  it('monta URL de loja com subcategoria', () => {
    expect(buildStoreCategoryUrl('maria-fashion', 'vestidos', 'midi')).toBe('/loja/maria-fashion/vestidos/midi');
  });
});

describe('RESERVED_SLUGS', () => {
  it('contém termos reservados', () => {
    expect(RESERVED_SLUGS).toContain('admin');
    expect(RESERVED_SLUGS).toContain('vendedor');
    expect(RESERVED_SLUGS).toContain('minha-conta');
    expect(RESERVED_SLUGS).toContain('lojas');
    expect(RESERVED_SLUGS).toContain('loja');
  });
});
```

- [ ] **Step 9: Implementar validação e builders**

```typescript
// Adicionar a src/utils/url.ts

const GENDER_MAP: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda-unisex',
};

const SLUG_TO_GENDER_MAP: Record<string, string> = {
  'moda-feminina': 'FEMININO',
  'moda-masculina': 'MASCULINO',
  'moda-unisex': 'UNISEX',
};

export const GENDER_SLUGS = Object.values(GENDER_MAP);

export const RESERVED_SLUGS = [
  'admin', 'vendedor', 'minha-conta', 'lojas', 'loja',
  'busca', 'blog', 'sobre', 'faq', 'contato', 'entrar',
  'cadastro', 'vender', 'finalizar-compra', 'pedido',
  'novidades', 'tendencias', 'promocoes', 'politica-de-trocas',
  'moda-feminina', 'moda-masculina', 'moda-unisex',
  'api', 'static', 'assets', 'sitemap', 'robots',
] as const;

const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PRODUCT_SLUG_REGEX = /^(.+)-([a-f0-9]{8})$/;

export function isValidSlugSegment(segment: string): boolean {
  return SLUG_REGEX.test(segment);
}

export function isProductSlug(segment: string): boolean {
  return PRODUCT_SLUG_REGEX.test(segment);
}

export function extractShortId(productSlug: string): string | null {
  const match = productSlug.match(PRODUCT_SLUG_REGEX);
  return match ? match[2] : null;
}

export function genderToSlug(gender: 'FEMININO' | 'MASCULINO' | 'UNISEX'): string {
  return GENDER_MAP[gender];
}

export function slugToGender(slug: string): string | null {
  return SLUG_TO_GENDER_MAP[slug] ?? null;
}

export function isReservedSlug(slug: string): boolean {
  return (RESERVED_SLUGS as readonly string[]).includes(slug);
}

export function buildProductUrl(
  genderSlug: string,
  categorySlug: string,
  subcategorySlug: string,
  productSlug: string,
  shortId: string
): string {
  return `/${genderSlug}/${categorySlug}/${subcategorySlug}/${productSlug}-${shortId}`;
}

export function buildStoreUrl(storeSlug: string): string {
  return `/loja/${storeSlug}`;
}

export function buildCategoryUrl(
  genderSlug: string,
  categorySlug: string,
  subcategorySlug?: string
): string {
  if (subcategorySlug) {
    return `/${genderSlug}/${categorySlug}/${subcategorySlug}`;
  }
  return `/${genderSlug}/${categorySlug}`;
}

export function buildStoreCategoryUrl(
  storeSlug: string,
  categorySlug: string,
  subcategorySlug?: string
): string {
  if (subcategorySlug) {
    return `/loja/${storeSlug}/${categorySlug}/${subcategorySlug}`;
  }
  return `/loja/${storeSlug}/${categorySlug}`;
}
```

- [ ] **Step 10: Rodar todos os testes**

Run: `npx vitest run src/utils/__tests__/url.test.ts`
Expected: ALL PASS

- [ ] **Step 11: Commit**

```bash
git add src/utils/url.ts src/utils/__tests__/url.test.ts
git commit -m "feat: adicionar utilitários de URL — slugify, shortId, builders, validação"
```

---

### Task 2: Atualizar constante ROUTES (`src/constants/routes.ts`)

**Files:**
- Modify: `src/constants/routes.ts`

- [ ] **Step 1: Ler o arquivo atual**

Read: `src/constants/routes.ts`

- [ ] **Step 2: Substituir todo o conteúdo da constante ROUTES**

Substituir o objeto ROUTES existente pelo novo mapeamento completo conforme definido na seção 10.1 da spec. Manter a mesma estrutura `as const`.

Chaves a mapear (antigo → novo):
```
HOME: '/' (sem mudança)
MARKETPLACE: '/' (consolidar com HOME)
ABOUT: '/sobre' (sem mudança)
PRODUCT_DETAILS: '/:gender/:category/:subcategory/:productSlug'
EXPLORE_PRODUCTS: remover (substituído pelas rotas de gênero/categoria)
EXPLORE_STORES: '/lojas'
STORE: '/loja/:slug'
SEARCH: '/busca'
BLOG: '/blog' (sem mudança)
BLOG_POST: '/blog/:slug' (sem mudança)
FAQ: '/faq' (sem mudança)
CONTACT: '/contato' (sem mudança)
EXCHANGE_POLICY: '/politica-de-trocas' (sem mudança)
LOGIN: '/entrar'
USER_SIGNUP: '/cadastro'
USER_VERIFY_EMAIL: '/cadastro/verificar-email'
SELLER_SIGNUP: '/vender'
SELLER_VERIFY_EMAIL: '/vender/verificar-email'
SELLER_SIGNUP_CALLBACK: '/vender/callback'
```

E todas as demais rotas de user (`/minha-conta/*`), seller (`/vendedor/*`), admin (`/admin/*`), checkout (`/finalizar-compra`), etc. conforme a spec.

Adicionar novas rotas que não existiam:
```
GENDER: '/:gender'
CATEGORY: '/:gender/:category'
SUBCATEGORY: '/:gender/:category/:subcategory'
NEWS: '/novidades'
TRENDS: '/tendencias'
PROMOTIONS: '/promocoes'
STORES_BY_STYLE: '/lojas/:style'
STORE_CATEGORY: '/loja/:slug/:category'
STORE_SUBCATEGORY: '/loja/:slug/:category/:subcategory'
```

- [ ] **Step 3: Verificar TypeScript compila**

Run: `npx tsc --noEmit 2>&1 | head -50`
Expected: Muitos erros de referência — esperado, pois os consumidores ainda usam as chaves antigas. Anotar quais chaves foram renomeadas para usar como guia nas próximas tasks.

- [ ] **Step 4: Criar mapa de migração como comentário no arquivo**

Adicionar no topo do arquivo um bloco de comentário com o mapeamento antigo → novo para referência durante a migração:

```typescript
/**
 * MIGRATION MAP (remover após migração completa):
 * MARKETPLACE → HOME
 * PRODUCT_DETAILS → PRODUCT
 * EXPLORE_PRODUCTS → GENDER / CATEGORY / SUBCATEGORY
 * EXPLORE_STORES → STORES
 * STORE → STORE (path mudou)
 * SEARCH → SEARCH (path mudou)
 * LOGIN → LOGIN (path mudou)
 * USER_* → ACCOUNT_*
 * SELLER_* → SELLER_* (paths mudaram)
 * CHECKOUT → CHECKOUT (path mudou)
 * WISHLIST → ACCOUNT_WISHLIST
 */
```

- [ ] **Step 5: Commit**

```bash
git add src/constants/routes.ts
git commit -m "feat: atualizar constante ROUTES para nova estrutura de URLs pt-BR"
```

---

### Task 3: Migration SQL — coluna `short_id` em products

**Files:**
- Create: `supabase/migrations/20260329000001_add_product_short_id.sql`

- [ ] **Step 1: Escrever migration SQL**

```sql
-- Adicionar coluna short_id à tabela products
ALTER TABLE products ADD COLUMN IF NOT EXISTS short_id CHAR(8);

-- Popular short_id para todos os produtos existentes usando SHA-256 truncado
-- pgcrypto extension necessária para digest()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

UPDATE products
SET short_id = LEFT(ENCODE(DIGEST(id::TEXT, 'sha256'), 'hex'), 8)
WHERE short_id IS NULL;

-- Tornar NOT NULL após popular
ALTER TABLE products ALTER COLUMN short_id SET NOT NULL;

-- Unique constraint para detectar colisões
ALTER TABLE products ADD CONSTRAINT products_short_id_unique UNIQUE (short_id);

-- Index para lookup rápido
CREATE INDEX IF NOT EXISTS idx_products_short_id ON products(short_id);

-- Trigger para gerar short_id automaticamente em novos inserts
CREATE OR REPLACE FUNCTION generate_product_short_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.short_id IS NULL THEN
    NEW.short_id := LEFT(ENCODE(DIGEST(NEW.id::TEXT, 'sha256'), 'hex'), 8);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_product_short_id ON products;
CREATE TRIGGER trg_product_short_id
  BEFORE INSERT ON products
  FOR EACH ROW
  EXECUTE FUNCTION generate_product_short_id();
```

- [ ] **Step 2: Aplicar migration no Supabase**

Executar via Supabase Dashboard → SQL Editor, ou via CLI se configurado.
Verificar: `SELECT id, short_id FROM products LIMIT 10;` — todos devem ter short_id populado.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260329000001_add_product_short_id.sql
git commit -m "feat: migration — adicionar coluna short_id em products (SHA-256 truncado)"
```

---

### Task 4: Migration SQL — coluna `slug` em seller_profiles + tabela `slug_redirects`

**Files:**
- Create: `supabase/migrations/20260329000002_add_seller_slug_and_slug_redirects.sql`

- [ ] **Step 1: Escrever migration SQL**

```sql
-- Adicionar coluna slug à tabela seller_profiles
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS slug TEXT;

-- Popular slug para todos os sellers existentes a partir do brand_name
UPDATE seller_profiles
SET slug = LOWER(
  REGEXP_REPLACE(
    REGEXP_REPLACE(
      REGEXP_REPLACE(
        TRANSLATE(
          LOWER(brand_name),
          'àáâãäåèéêëìíîïòóôõöùúûüýÿñç',
          'aaaaaaeeeeiiiioooooouuuuyync'
        ),
        '[^a-z0-9]+', '-', 'g'
      ),
      '^-+|-+$', '', 'g'
    ),
    '-{2,}', '-', 'g'
  )
)
WHERE slug IS NULL AND brand_name IS NOT NULL;

-- Resolver conflitos de slug adicionando sufixo numérico
-- (executar manualmente se houver duplicatas)
-- SELECT slug, COUNT(*) FROM seller_profiles GROUP BY slug HAVING COUNT(*) > 1;

-- Tornar NOT NULL e UNIQUE após popular e resolver conflitos
ALTER TABLE seller_profiles ALTER COLUMN slug SET NOT NULL;
ALTER TABLE seller_profiles ADD CONSTRAINT seller_profiles_slug_unique UNIQUE (slug);

-- Index para lookup por slug
CREATE INDEX IF NOT EXISTS idx_seller_profiles_slug ON seller_profiles(slug);

-- Tabela de redirects de slugs
CREATE TABLE IF NOT EXISTS slug_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  old_slug TEXT NOT NULL,
  new_slug TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('product', 'store')),
  entity_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_slug_redirects_lookup
  ON slug_redirects(entity_type, old_slug);
```

- [ ] **Step 2: Verificar se há conflitos de slug**

Run no Supabase SQL Editor:
```sql
SELECT slug, COUNT(*) FROM seller_profiles GROUP BY slug HAVING COUNT(*) > 1;
```
Se houver duplicatas, resolver manualmente adicionando sufixo (`-2`, `-3`).

- [ ] **Step 3: Aplicar migration**

Executar via Supabase Dashboard → SQL Editor.
Verificar: `SELECT id, brand_name, slug FROM seller_profiles LIMIT 10;`

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260329000002_add_seller_slug_and_slug_redirects.sql
git commit -m "feat: migration — slug em seller_profiles + tabela slug_redirects"
```

---

### Task 5: Garantir que slugs de produto existentes estão preenchidos

**Files:**
- Create: `supabase/migrations/20260329000003_populate_product_slugs.sql`

- [ ] **Step 1: Verificar estado atual dos slugs de produto**

Run no Supabase SQL Editor:
```sql
SELECT COUNT(*) as total,
       COUNT(slug) as com_slug,
       COUNT(*) - COUNT(slug) as sem_slug
FROM products;
```

- [ ] **Step 2: Escrever migration para popular slugs faltantes**

```sql
-- Popular slug para produtos que não têm
UPDATE products
SET slug = LOWER(
  REGEXP_REPLACE(
    REGEXP_REPLACE(
      REGEXP_REPLACE(
        TRANSLATE(
          LOWER(name),
          'àáâãäåèéêëìíîïòóôõöùúûüýÿñç',
          'aaaaaaeeeeiiiioooooouuuuyync'
        ),
        '[^a-z0-9]+', '-', 'g'
      ),
      '^-+|-+$', '', 'g'
    ),
    '-{2,}', '-', 'g'
  )
)
WHERE slug IS NULL AND name IS NOT NULL;

-- Verificar resultado
-- SELECT id, name, slug, short_id FROM products WHERE slug IS NOT NULL LIMIT 20;
```

- [ ] **Step 3: Aplicar e verificar**

Executar no Supabase SQL Editor. Verificar que todos os produtos têm slug e short_id.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260329000003_populate_product_slugs.sql
git commit -m "feat: migration — popular slugs faltantes em produtos existentes"
```

---

## Fase 2: Rotas e Navegação

### Task 6: Atualizar arquivos de rotas — public.routes.tsx

**Files:**
- Modify: `src/app/routes/public.routes.tsx`

- [ ] **Step 1: Ler o arquivo atual**

Read: `src/app/routes/public.routes.tsx` — entender imports, lazy loading, e estrutura.

- [ ] **Step 2: Atualizar todas as rotas públicas**

Substituir os paths antigos pelos novos. Mudanças principais:
- `/product/:id` → `/:gender/:category/:subcategory/:productSlug` (ProductDetailsPage)
- `/explore/products` e sub-rotas → `/:gender`, `/:gender/:category`, `/:gender/:category/:subcategory` (ExploreProductsPage)
- `/explore/products/trending` → `/tendencias`
- `/explore/products/new` → `/novidades`
- `/explore/products/promotions` → `/promocoes`
- `/explore/stores` → `/lojas`
- `/store/:id` → `/loja/:slug`
- `/search` → `/busca`
- `/marketplace` → remover (Home já é `/`)
- `/login` → `/entrar`
- `/user/signup` → `/cadastro`
- `/user/verify-email` → `/cadastro/verificar-email`
- `/pedido/:orderId/pix` → `/pedido/:orderId/pix` (sem mudança)

Adicionar novas rotas:
- `/lojas/:style` → ExploreStoresPage (com filtro de estilo)
- `/loja/:slug/:category` → StorePage (com filtro de categoria)
- `/loja/:slug/:category/:subcategory` → StorePage (com filtro de subcategoria)
- `/novidades` → ExploreProductsPage (filtro novidades)
- `/tendencias` → ExploreProductsPage (filtro trending)
- `/promocoes` → ExploreProductsPage (filtro promoções)

**IMPORTANTE:** Rotas estáticas (`/lojas`, `/busca`, `/blog`, `/sobre`, etc.) devem vir ANTES das rotas dinâmicas (`/:gender`). O React Router v6 faz matching por especificidade, mas a ordem de definição importa como fallback.

- [ ] **Step 3: Verificar que compila**

Run: `npx tsc --noEmit 2>&1 | grep "public.routes" | head -10`
Expected: Sem erros neste arquivo

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/public.routes.tsx
git commit -m "feat: atualizar rotas públicas para nova estrutura de URLs pt-BR"
```

---

### Task 7: Atualizar arquivos de rotas — auth.routes.tsx

**Files:**
- Modify: `src/app/routes/auth.routes.tsx`

- [ ] **Step 1: Ler e atualizar**

Read: `src/app/routes/auth.routes.tsx`

Mudanças:
- `/seller/signup` → `/vender`
- `/seller/signup/callback` → `/vender/callback`
- `/seller/verify-email` → `/vender/verificar-email`

- [ ] **Step 2: Commit**

```bash
git add src/app/routes/auth.routes.tsx
git commit -m "feat: atualizar rotas de auth para pt-BR"
```

---

### Task 8: Atualizar arquivos de rotas — user.routes.tsx

**Files:**
- Modify: `src/app/routes/user.routes.tsx`

- [ ] **Step 1: Ler e atualizar**

Read: `src/app/routes/user.routes.tsx`

Mudanças:
- `/user` → `/minha-conta` (redirect para `/minha-conta/dados-pessoais`)
- `/user/orders` → `/minha-conta/pedidos`
- `/user/orders/:id` → `/minha-conta/pedidos/:id`
- `/user/orders/:id/status` → `/minha-conta/pedidos/:id/status`
- `/user/addresses` → `/minha-conta/enderecos`
- `/user/addresses/new` → `/minha-conta/enderecos/novo`
- `/user/addresses/edit/:id` → `/minha-conta/enderecos/editar/:id`
- `/user/personal-data` → `/minha-conta/dados-pessoais`
- `/user/support` → `/minha-conta/suporte`
- `/user/support/tickets` → `/minha-conta/suporte/tickets`
- `/user/support/new` → `/minha-conta/suporte/novo`
- `/user/guide` → `/minha-conta/guia`
- `/wishlist` → `/minha-conta/favoritos`
- `/checkout` → `/finalizar-compra`

- [ ] **Step 2: Commit**

```bash
git add src/app/routes/user.routes.tsx
git commit -m "feat: atualizar rotas de usuário para /minha-conta/*"
```

---

### Task 9: Atualizar arquivos de rotas — seller.routes.tsx e admin.routes.tsx

**Files:**
- Modify: `src/app/routes/seller.routes.tsx`
- Modify: `src/app/routes/admin.routes.tsx`

- [ ] **Step 1: Ler e atualizar seller.routes.tsx**

Read: `src/app/routes/seller.routes.tsx`

Mudanças:
- `/area-do-vendedor` → `/vendedor`
- `/seller/orders` → `/vendedor/pedidos`
- `/seller/products` → `/vendedor/produtos`
- `/seller/products/new` → `/vendedor/produtos/novo`
- `/seller/products/edit/:productId` → `/vendedor/produtos/editar/:id`
- `/seller/reviews` → `/vendedor/avaliacoes`
- `/seller/inventory` → `/vendedor/estoque`
- `/seller/cupons` → `/vendedor/cupons`
- `/seller/store-settings` → `/vendedor/configuracoes-da-loja`
- `/seller/shipping-settings` → `/vendedor/configuracoes-de-envio`
- `/seller/integrations` → `/vendedor/integracoes`
- `/seller/store-sections` → `/vendedor/secoes-da-loja`
- `/seller/size-tables` → `/vendedor/tabelas-de-medidas`
- `/seller/personal-data` → `/vendedor/dados-pessoais`
- `/seller/analytics-pro` → `/vendedor/analises`
- `/seller/support` → `/vendedor/suporte`
- `/seller/support/tickets` → `/vendedor/suporte/tickets`
- `/seller/guide` → `/vendedor/guia`

- [ ] **Step 2: Ler e atualizar admin.routes.tsx**

Read: `src/app/routes/admin.routes.tsx`

Mudanças:
- `/admin/products` → `/admin/produtos`
- `/admin/sales` → `/admin/vendas`
- `/admin/sellers` → `/admin/vendedores`
- `/admin/users` → `/admin/usuarios`
- `/admin/coupons` → `/admin/cupons`

- [ ] **Step 3: Verificar compilação**

Run: `npx tsc --noEmit 2>&1 | head -30`

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/seller.routes.tsx src/app/routes/admin.routes.tsx
git commit -m "feat: atualizar rotas seller (/vendedor/*) e admin (/admin/*) para pt-BR"
```

---

## Fase 3: Componentes de Navegação

### Task 10: Atualizar ProductCard, SearchAutocomplete e MarketplaceNavigation

**Files:**
- Modify: `src/components/marketplace/Cards/ProductCard.tsx`
- Modify: `src/components/search/SearchAutocomplete.tsx`
- Modify: `src/components/marketplace/MarketplaceNavigation.tsx`

- [ ] **Step 1: Ler ProductCard.tsx**

Read: `src/components/marketplace/Cards/ProductCard.tsx` — focar nas linhas que constroem URLs (81, 96, 100, 103, 138, 145, 168, 180).

- [ ] **Step 2: Atualizar ProductCard.tsx**

Substituir construção de URL de produto:
```typescript
// ANTES
const productUrl = product.slug ? `/product/${product.slug}` : `/product/${product.id}`;

// DEPOIS — importar buildProductUrl e genderToSlug de @utils/url
const productUrl = buildProductUrl(
  genderToSlug(product.categories?.gender || 'FEMININO'),
  product.categories?.slug || '',
  product.subcategories?.slug || '',
  product.slug || slugify(product.name),
  product.short_id
);
```

Substituir construção de URL de loja:
```typescript
// ANTES
navigate(`/store/${product.seller_id}`);

// DEPOIS
navigate(buildStoreUrl(product.seller_profiles?.slug || product.seller_id));
```

**Nota:** O ProductCard pode precisar de dados adicionais (category slug, subcategory slug, gender, short_id, seller slug) que talvez não estejam no tipo atual. Verificar se a query que alimenta o ProductCard inclui esses campos via joins. Se não, atualizar a query.

- [ ] **Step 3: Ler e atualizar SearchAutocomplete.tsx**

Read: `src/components/search/SearchAutocomplete.tsx` — focar nas linhas 94, 100, 106-107, 114.

Substituir:
- `navigate('/search?q=...')` → `navigate('/busca?q=...')`
- `navigate('/product/...')` → usar `buildProductUrl()`
- `navigate('/store/...')` → usar `buildStoreUrl()`

- [ ] **Step 4: Ler e atualizar MarketplaceNavigation.tsx**

Read: `src/components/marketplace/MarketplaceNavigation.tsx` — focar nas linhas 153, 158.

Substituir referências a `/explore/products` e `/store/`.

- [ ] **Step 5: Verificar compilação**

Run: `npx tsc --noEmit 2>&1 | grep -E "(ProductCard|SearchAutocomplete|MarketplaceNavigation)" | head -10`

- [ ] **Step 6: Commit**

```bash
git add src/components/marketplace/Cards/ProductCard.tsx src/components/search/SearchAutocomplete.tsx src/components/marketplace/MarketplaceNavigation.tsx
git commit -m "feat: atualizar URLs em ProductCard, SearchAutocomplete e MarketplaceNavigation"
```

---

### Task 11: Atualizar Header e Footer

**Files:**
- Modify: `src/components/layout/Header/Header.tsx`
- Modify: `src/components/layout/Footer/Footer.tsx`

- [ ] **Step 1: Ler e atualizar Header.tsx**

Read: `src/components/layout/Header/Header.tsx` — focar em linhas 178, 396.

Substituir:
- `navigate('/seller/reviews')` → `navigate('/vendedor/avaliacoes')` (ou usar ROUTES.SELLER_REVIEWS)
- `to="/wishlist"` → `to="/minha-conta/favoritos"` (ou usar ROUTES.ACCOUNT_WISHLIST)

- [ ] **Step 2: Ler e atualizar Footer.tsx**

Read: `src/components/layout/Footer/Footer.tsx` — focar em linhas 190-191.

Substituir:
- `href="/explore/products"` → usar URL de gênero padrão ou `/moda-feminina`
- `href="/explore/stores"` → `href="/lojas"`

- [ ] **Step 3: Commit**

```bash
git add src/components/layout/Header/Header.tsx src/components/layout/Footer/Footer.tsx
git commit -m "feat: atualizar URLs no Header e Footer"
```

---

### Task 12: Atualizar SellerLayout e SellerSidebar

**Files:**
- Modify: `src/components/layout/SellerLayout/SellerLayout.tsx`
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`

- [ ] **Step 1: Ler e atualizar SellerLayout.tsx**

Read: `src/components/layout/SellerLayout/SellerLayout.tsx`

Substituir:
- `/seller/verify-email` → `/vender/verificar-email`
- `/seller/signup` → `/vender`

- [ ] **Step 2: Ler e atualizar SellerSidebar.tsx**

Read: `src/components/layout/SellerSidebar/SellerSidebar.tsx`

Substituir todos os links do sidebar para usar as novas rotas `/vendedor/*`. Usar constantes de ROUTES.

- [ ] **Step 3: Commit**

```bash
git add src/components/layout/SellerLayout/SellerLayout.tsx src/components/layout/SellerSidebar/SellerSidebar.tsx
git commit -m "feat: atualizar URLs no SellerLayout e SellerSidebar"
```

---

### Task 13: Atualizar componentes de checkout

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/PixResultInline.tsx`
- Modify: `src/components/orders/OrderDetailsModal.tsx`

- [ ] **Step 1: Ler e atualizar os 3 arquivos**

Substituir em cada um:
- `/user/orders` → `/minha-conta/pedidos` (ou ROUTES.ACCOUNT_ORDERS)
- `/seller/support` → `/vendedor/suporte` (ou ROUTES.SELLER_SUPPORT)

- [ ] **Step 2: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/PixResultInline.tsx src/components/orders/OrderDetailsModal.tsx
git commit -m "feat: atualizar URLs em componentes de checkout e orders"
```

---

### Task 14: Atualizar hook de auth navigation e redirect-after-login

**Files:**
- Modify: `src/hooks/auth/use-auth-navigation.ts`
- Modify: `src/utils/auth/redirect-after-login.ts`

- [ ] **Step 1: Ler e atualizar use-auth-navigation.ts**

Read: `src/hooks/auth/use-auth-navigation.ts` — tem ~10 referências hardcoded.

Substituir:
- `/area-do-vendedor` → `/vendedor`
- `/user/personal-data` → `/minha-conta/dados-pessoais`
- `/user/orders` → `/minha-conta/pedidos`
- `/wishlist` → `/minha-conta/favoritos`
- `/checkout` → `/finalizar-compra`
- `/user/addresses` → `/minha-conta/enderecos`

- [ ] **Step 2: Ler e atualizar redirect-after-login.ts**

Read: `src/utils/auth/redirect-after-login.ts`

Atualizar referências a ROUTES para usar as novas chaves.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/auth/use-auth-navigation.ts src/utils/auth/redirect-after-login.ts
git commit -m "feat: atualizar URLs em auth navigation hooks"
```

---

## Fase 4: Páginas

### Task 15: Atualizar MarketplacePage e HomePage

**Files:**
- Modify: `src/pages/home/MarketplacePage.tsx`
- Modify: `src/pages/home/HomePage.tsx`

- [ ] **Step 1: Ler e atualizar MarketplacePage.tsx**

Read: `src/pages/home/MarketplacePage.tsx` — focar em linhas 91, 93, 98.

Substituir:
- `/product/...` → usar `buildProductUrl()`
- `/store/...` → usar `buildStoreUrl()`

- [ ] **Step 2: Ler e atualizar HomePage.tsx**

Read: `src/pages/home/HomePage.tsx` — focar em linha 57.

Substituir: `/user/personal-data` → `/minha-conta/dados-pessoais`

- [ ] **Step 3: Commit**

```bash
git add src/pages/home/MarketplacePage.tsx src/pages/home/HomePage.tsx
git commit -m "feat: atualizar URLs na MarketplacePage e HomePage"
```

---

### Task 16: Atualizar ProductDetailsPage e ExploreProductsPage

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx`
- Modify: `src/pages/product/ExploreProductsPage.tsx`

- [ ] **Step 1: Ler e atualizar ProductDetailsPage.tsx**

Read: `src/pages/product/ProductDetailsPage.tsx` — muitas referências (~10 linhas).

Substituir:
- URLs de `/checkout` → `/finalizar-compra`
- URLs de `/explore/products` → usar `buildCategoryUrl()`
- URLs de `/store/` → usar `buildStoreUrl()`
- Remover breadcrumb antigo (será substituído pelo componente centralizado na Fase 5)

Adaptar o lookup do produto: em vez de buscar por `:id` (UUID), buscar por `short_id` extraído do último segmento da URL.

- [ ] **Step 2: Ler e atualizar ExploreProductsPage.tsx**

Read: `src/pages/product/ExploreProductsPage.tsx` — focar em linhas 217, 219, 241.

Adaptar para receber gênero, categoria e subcategoria dos params da URL em vez de query params. O componente deve:
1. Ler `useParams()` para `gender`, `category`, `subcategory`
2. Resolver slugs para IDs via React Query (buscar categorias pelo slug)
3. Aplicar filtros correspondentes

- [ ] **Step 3: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ExploreProductsPage.tsx
git commit -m "feat: atualizar ProductDetailsPage (lookup por short_id) e ExploreProductsPage (params de URL)"
```

---

### Task 17: Atualizar StorePage e ExploreStoresPage

**Files:**
- Modify: `src/pages/store/StorePage.tsx`
- Modify: `src/pages/store/ExploreStoresPage.tsx`

- [ ] **Step 1: Ler e atualizar StorePage.tsx**

Read: `src/pages/store/StorePage.tsx`

Adaptar para:
- Buscar loja por `slug` em vez de UUID
- Receber filtro de categoria/subcategoria dos params da URL
- Atualizar links internos para produtos e loja

- [ ] **Step 2: Ler e atualizar ExploreStoresPage.tsx**

Read: `src/pages/store/ExploreStoresPage.tsx`

Adaptar para:
- Receber filtro de estilo do param `:style` da URL
- Links de loja usando `buildStoreUrl()`

- [ ] **Step 3: Commit**

```bash
git add src/pages/store/StorePage.tsx src/pages/store/ExploreStoresPage.tsx
git commit -m "feat: atualizar StorePage (lookup por slug) e ExploreStoresPage (filtro por estilo)"
```

---

### Task 18: Atualizar SearchPage e WishlistPage

**Files:**
- Modify: `src/pages/search/SearchPage.tsx`
- Modify: `src/pages/user/WishlistPage.tsx`

- [ ] **Step 1: Ler e atualizar ambos**

SearchPage: substituir `/store/` → `buildStoreUrl()`
WishlistPage: substituir `/product/` → `buildProductUrl()`, `/store/` → `buildStoreUrl()`

- [ ] **Step 2: Commit**

```bash
git add src/pages/search/SearchPage.tsx src/pages/user/WishlistPage.tsx
git commit -m "feat: atualizar URLs na SearchPage e WishlistPage"
```

---

### Task 19: Atualizar páginas de usuário (account)

**Files:**
- Modify: `src/pages/user/orders/UserOrders.tsx`
- Modify: `src/pages/user/orders/UserOrderStatus.tsx`
- Modify: `src/pages/user/addresses/UserAddresses.tsx`
- Modify: `src/pages/user/addresses/UserAddressForm.tsx`
- Modify: `src/pages/user/support/UserSupport.tsx`
- Modify: `src/pages/user/support/UserSupportTickets.tsx`
- Modify: `src/pages/user/support/UserNewTicket.tsx`

- [ ] **Step 1: Atualizar cada arquivo**

Em todos, substituir referências `/user/*` por `/minha-conta/*`:
- `/user/orders` → `/minha-conta/pedidos`
- `/user/orders/${id}` → `/minha-conta/pedidos/${id}`
- `/user/support/new` → `/minha-conta/suporte/novo`
- `/user/support/tickets` → `/minha-conta/suporte/tickets`
- `/user/support` → `/minha-conta/suporte`
- `/user/addresses/new` → `/minha-conta/enderecos/novo`
- `/user/addresses/edit/${id}` → `/minha-conta/enderecos/editar/${id}`
- `/user/addresses` → `/minha-conta/enderecos`

Preferir usar constantes ROUTES em vez de strings hardcoded.

- [ ] **Step 2: Commit**

```bash
git add src/pages/user/
git commit -m "feat: atualizar URLs em páginas de usuário para /minha-conta/*"
```

---

### Task 20: Atualizar páginas de seller

**Files:**
- Modify: `src/pages/seller/dashboard/SellerDashboard.tsx`
- Modify: `src/pages/seller/products/list/MyProducts.tsx`
- Modify: `src/pages/seller/products/wizard/steps/PreviewStep.tsx`
- Modify: `src/pages/seller/support/SellerSupport.tsx`
- Modify: `src/pages/seller/support/SellerSupportTickets.tsx`
- Modify: `src/pages/seller/store/settings/StoreSettings.tsx`

- [ ] **Step 1: Atualizar cada arquivo**

Em todos, substituir referências `/seller/*` por `/vendedor/*` e `/area-do-vendedor` por `/vendedor`:
- `/seller/products` → `/vendedor/produtos`
- `/seller/products/new` → `/vendedor/produtos/novo`
- `/seller/products/edit/${id}` → `/vendedor/produtos/editar/${id}`
- `/seller/orders` → `/vendedor/pedidos`
- `/seller/support/tickets` → `/vendedor/suporte/tickets`
- `/seller/support` → `/vendedor/suporte`
- `/area-do-vendedor` → `/vendedor`

- [ ] **Step 2: Commit**

```bash
git add src/pages/seller/
git commit -m "feat: atualizar URLs em páginas do vendedor para /vendedor/*"
```

---

### Task 21: Atualizar páginas de auth

**Files:**
- Modify: `src/pages/auth/user/SignupPage.tsx`
- Modify: `src/pages/auth/seller/signup/SignupPage.tsx`
- Modify: `src/pages/auth/seller/verify-email/VerifyEmailPage.tsx`
- Modify: `src/pages/auth/seller/signup-callback/SignupCallbackPage.tsx`
- Modify: `src/pages/auth/login/LoginPage.tsx`

- [ ] **Step 1: Atualizar cada arquivo**

Substituir:
- `/user/verify-email` → `/cadastro/verificar-email`
- `/seller/verify-email` → `/vender/verificar-email`
- `/seller/signup` → `/vender`

- [ ] **Step 2: Commit**

```bash
git add src/pages/auth/
git commit -m "feat: atualizar URLs em páginas de auth para pt-BR"
```

---

### Task 22: Atualizar PixPaymentPage e páginas admin

**Files:**
- Modify: `src/pages/checkout/PixPaymentPage.tsx`
- Modify: `src/pages/admin/*.tsx` (6 arquivos)

- [ ] **Step 1: Atualizar PixPaymentPage**

Substituir: `to="/user/orders"` → `to="/minha-conta/pedidos"`

- [ ] **Step 2: Atualizar páginas admin**

Substituir paths nos breadcrumbs (que serão removidos na Fase 5, mas manter funcional por enquanto):
- `/admin/products` → `/admin/produtos`
- `/admin/sales` → `/admin/vendas`
- etc.

- [ ] **Step 3: Commit**

```bash
git add src/pages/checkout/PixPaymentPage.tsx src/pages/admin/
git commit -m "feat: atualizar URLs na PixPaymentPage e páginas admin"
```

---

## Fase 5: SEO — Breadcrumbs, Structured Data, Sitemap

### Task 23: Criar componente Breadcrumb

**Files:**
- Create: `src/components/ui/Breadcrumb.tsx`
- Create: `src/components/ui/__tests__/Breadcrumb.test.tsx`

- [ ] **Step 1: Escrever teste do componente**

```typescript
// src/components/ui/__tests__/Breadcrumb.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Breadcrumb } from '../Breadcrumb';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <HelmetProvider>
    <BrowserRouter>{children}</BrowserRouter>
  </HelmetProvider>
);

describe('Breadcrumb', () => {
  it('renderiza itens com links exceto o último', () => {
    render(
      <Breadcrumb
        items={[
          { label: 'Início', href: '/' },
          { label: 'Moda Feminina', href: '/moda-feminina' },
          { label: 'Vestidos' },
        ]}
      />,
      { wrapper }
    );

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveTextContent('Início');
    expect(links[1]).toHaveTextContent('Moda Feminina');
    expect(screen.getByText('Vestidos')).toBeInTheDocument();
    expect(screen.getByText('Vestidos').closest('a')).toBeNull();
  });

  it('renderiza nav com aria-label', () => {
    render(
      <Breadcrumb items={[{ label: 'Início', href: '/' }, { label: 'FAQ' }]} />,
      { wrapper }
    );
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
  });

  it('não renderiza nada quando items está vazio', () => {
    const { container } = render(<Breadcrumb items={[]} />, { wrapper });
    expect(container.firstChild).toBeNull();
  });

  it('marca último item com aria-current="page"', () => {
    render(
      <Breadcrumb items={[{ label: 'Início', href: '/' }, { label: 'FAQ' }]} />,
      { wrapper }
    );
    expect(screen.getByText('FAQ')).toHaveAttribute('aria-current', 'page');
  });
});
```

- [ ] **Step 2: Rodar teste para verificar que falha**

Run: `npx vitest run src/components/ui/__tests__/Breadcrumb.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implementar componente Breadcrumb**

```typescript
// src/components/ui/Breadcrumb.tsx
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  jsonLd?: boolean;
}

const BASE_URL = import.meta.env.VITE_APP_URL || 'https://www.modifybr.com.br';

export function Breadcrumb({ items, jsonLd = false }: BreadcrumbProps) {
  if (items.length === 0) return null;

  const jsonLdData = jsonLd
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.label,
          ...(item.href ? { item: `${BASE_URL}${item.href}` } : {}),
        })),
      }
    : null;

  return (
    <>
      {jsonLd && jsonLdData && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(jsonLdData)}</script>
        </Helmet>
      )}
      <nav aria-label="Breadcrumb" className="text-sm text-neutral-500 mb-4">
        <ol className="flex flex-wrap items-center gap-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={index} className="flex items-center gap-1">
                {index > 0 && <span className="text-neutral-400">{'>'}</span>}
                {isLast || !item.href ? (
                  <span aria-current={isLast ? 'page' : undefined} className="text-neutral-700">
                    {item.label}
                  </span>
                ) : (
                  <Link to={item.href} className="hover:text-neutral-700 transition-colors">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
```

- [ ] **Step 4: Rodar teste para verificar que passa**

Run: `npx vitest run src/components/ui/__tests__/Breadcrumb.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/Breadcrumb.tsx src/components/ui/__tests__/Breadcrumb.test.tsx
git commit -m "feat: criar componente Breadcrumb reutilizável com JSON-LD"
```

---

### Task 24: Criar hook useBreadcrumbs

**Files:**
- Create: `src/hooks/use-breadcrumbs.ts`

- [ ] **Step 1: Implementar hook**

O hook deve:
1. Usar `useLocation()` e `useParams()` do React Router
2. Detectar tipo de página pelo path prefix
3. Resolver slugs para labels usando cache do React Query (categorias, lojas, produtos)
4. Retornar `BreadcrumbItem[]`

```typescript
// src/hooks/use-breadcrumbs.ts
import { useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import { BreadcrumbItem } from '@components/ui/Breadcrumb';

// Mapa estático de paths para labels
const STATIC_BREADCRUMBS: Record<string, { label: string; href: string }[]> = {
  '/sobre': [{ label: 'Início', href: '/' }, { label: 'Sobre', href: '' }],
  '/faq': [{ label: 'Início', href: '/' }, { label: 'FAQ', href: '' }],
  '/contato': [{ label: 'Início', href: '/' }, { label: 'Contato', href: '' }],
  '/politica-de-trocas': [{ label: 'Início', href: '/' }, { label: 'Política de Trocas', href: '' }],
  '/lojas': [{ label: 'Início', href: '/' }, { label: 'Lojas', href: '' }],
  '/novidades': [{ label: 'Início', href: '/' }, { label: 'Novidades', href: '' }],
  '/tendencias': [{ label: 'Início', href: '/' }, { label: 'Tendências', href: '' }],
  '/promocoes': [{ label: 'Início', href: '/' }, { label: 'Promoções', href: '' }],
  '/blog': [{ label: 'Início', href: '/' }, { label: 'Blog', href: '' }],
};

// Mapa de gender slug para label
const GENDER_LABELS: Record<string, string> = {
  'moda-feminina': 'Moda Feminina',
  'moda-masculina': 'Moda Masculina',
  'moda-unisex': 'Moda Unisex',
};

export function useBreadcrumbs(
  dynamicData?: {
    categoryName?: string;
    subcategoryName?: string;
    productName?: string;
    storeName?: string;
    blogTitle?: string;
    styleName?: string;
  }
): { items: BreadcrumbItem[]; isPublic: boolean } {
  const location = useLocation();
  const pathname = location.pathname;

  return useMemo(() => {
    // Páginas sem breadcrumb
    if (pathname === '/' || pathname.startsWith('/busca')) {
      return { items: [], isPublic: true };
    }

    // Páginas estáticas
    const staticMatch = STATIC_BREADCRUMBS[pathname];
    if (staticMatch) {
      return {
        items: staticMatch.map((item, i, arr) =>
          i === arr.length - 1 ? { label: item.label } : item
        ),
        isPublic: true,
      };
    }

    const segments = pathname.split('/').filter(Boolean);

    // Blog post
    if (segments[0] === 'blog' && segments.length === 2) {
      return {
        items: [
          { label: 'Início', href: '/' },
          { label: 'Blog', href: '/blog' },
          { label: dynamicData?.blogTitle || segments[1] },
        ],
        isPublic: true,
      };
    }

    // Lojas por estilo
    if (segments[0] === 'lojas' && segments.length === 2) {
      return {
        items: [
          { label: 'Início', href: '/' },
          { label: 'Lojas', href: '/lojas' },
          { label: dynamicData?.styleName || segments[1] },
        ],
        isPublic: true,
      };
    }

    // Loja individual e sub-paths
    if (segments[0] === 'loja') {
      const items: BreadcrumbItem[] = [
        { label: 'Início', href: '/' },
        { label: 'Lojas', href: '/lojas' },
      ];
      if (segments.length >= 2) {
        const storeSlug = segments[1];
        if (segments.length === 2) {
          items.push({ label: dynamicData?.storeName || storeSlug });
        } else {
          items.push({ label: dynamicData?.storeName || storeSlug, href: `/loja/${storeSlug}` });
          if (segments.length === 3) {
            items.push({ label: dynamicData?.categoryName || segments[2] });
          } else if (segments.length >= 4) {
            items.push({ label: dynamicData?.categoryName || segments[2], href: `/loja/${storeSlug}/${segments[2]}` });
            items.push({ label: dynamicData?.subcategoryName || segments[3] });
          }
        }
      }
      return { items, isPublic: true };
    }

    // Catálogo (gênero/categoria/subcategoria/produto)
    const genderLabel = GENDER_LABELS[segments[0]];
    if (genderLabel) {
      const items: BreadcrumbItem[] = [{ label: 'Início', href: '/' }];

      if (segments.length === 1) {
        items.push({ label: genderLabel });
      } else if (segments.length === 2) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1] });
      } else if (segments.length === 3) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1], href: `/${segments[0]}/${segments[1]}` });
        items.push({ label: dynamicData?.subcategoryName || segments[2] });
      } else if (segments.length === 4) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1], href: `/${segments[0]}/${segments[1]}` });
        items.push({ label: dynamicData?.subcategoryName || segments[2], href: `/${segments[0]}/${segments[1]}/${segments[2]}` });
        items.push({ label: dynamicData?.productName || segments[3] });
      }
      return { items, isPublic: true };
    }

    // Minha conta
    if (segments[0] === 'minha-conta') {
      const ACCOUNT_LABELS: Record<string, string> = {
        'dados-pessoais': 'Dados Pessoais',
        'pedidos': 'Pedidos',
        'enderecos': 'Endereços',
        'favoritos': 'Favoritos',
        'suporte': 'Suporte',
        'guia': 'Guia',
      };
      const items: BreadcrumbItem[] = [{ label: 'Minha Conta', href: '/minha-conta' }];
      if (segments.length >= 2) {
        const label = ACCOUNT_LABELS[segments[1]] || segments[1];
        if (segments.length === 2) {
          items.push({ label });
        } else {
          items.push({ label, href: `/minha-conta/${segments[1]}` });
          items.push({ label: dynamicData?.productName || segments.slice(2).join('/') });
        }
      }
      return { items, isPublic: false };
    }

    // Vendedor
    if (segments[0] === 'vendedor') {
      const SELLER_LABELS: Record<string, string> = {
        'pedidos': 'Pedidos',
        'produtos': 'Produtos',
        'avaliacoes': 'Avaliações',
        'estoque': 'Estoque',
        'cupons': 'Cupons',
        'configuracoes-da-loja': 'Configurações da Loja',
        'configuracoes-de-envio': 'Configurações de Envio',
        'integracoes': 'Integrações',
        'secoes-da-loja': 'Seções da Loja',
        'tabelas-de-medidas': 'Tabelas de Medidas',
        'dados-pessoais': 'Dados Pessoais',
        'analises': 'Análises',
        'suporte': 'Suporte',
        'guia': 'Guia',
      };
      const items: BreadcrumbItem[] = [{ label: 'Vendedor', href: '/vendedor' }];
      if (segments.length >= 2) {
        const label = SELLER_LABELS[segments[1]] || segments[1];
        if (segments.length === 2) {
          items.push({ label });
        } else {
          items.push({ label, href: `/vendedor/${segments[1]}` });
          items.push({ label: segments.slice(2).join('/') });
        }
      }
      return { items, isPublic: false };
    }

    return { items: [], isPublic: false };
  }, [pathname, dynamicData]);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/use-breadcrumbs.ts
git commit -m "feat: criar hook useBreadcrumbs para resolução automática de breadcrumbs"
```

---

### Task 25: Integrar Breadcrumb no layout e remover breadcrumbs antigos

**Files:**
- Modify: layout principal (identificar — provavelmente `src/app/App.tsx` ou um layout wrapper)
- Modify: `src/pages/product/ProductDetailsPage.tsx` (remover breadcrumb antigo)
- Modify: `src/pages/blog/BlogPostPage.tsx` (remover breadcrumb antigo)
- Modify: `src/pages/admin/*.tsx` (remover breadcrumbs antigos)

- [ ] **Step 1: Identificar onde integrar o Breadcrumb no layout**

Ler `src/app/App.tsx` e os layout wrappers para entender onde adicionar o componente `<Breadcrumb>`. O ideal é dentro do layout principal, após o Header e antes do conteúdo da página.

- [ ] **Step 2: Adicionar Breadcrumb ao layout**

Importar `useBreadcrumbs` e `Breadcrumb`. Renderizar condicionalmente (quando items não está vazio). Passar `jsonLd={isPublic}`.

Cada página que tem dados dinâmicos (nome do produto, nome da loja, título do blog) deve passar os dados para o hook via contexto ou props. A abordagem mais limpa é cada página chamar `useBreadcrumbs` com seus dados dinâmicos e renderizar o `<Breadcrumb>` localmente, em vez de no layout. Isso evita prop drilling.

**Decisão de implementação:** Manter o Breadcrumb no layout MAS permitir que cada página sobrescreva passando `dynamicData` via um contexto `BreadcrumbContext`. Se o contexto não tiver dados, o hook usa os slugs da URL como labels (fallback aceitável para categorias, que já são palavras legíveis).

- [ ] **Step 3: Remover breadcrumbs antigos**

Nos arquivos ProductDetailsPage.tsx, BlogPostPage.tsx, e páginas admin — remover o JSX de breadcrumb antigo e as chamadas a `createBreadcrumbSchema` que agora são feitas pelo componente centralizado.

- [ ] **Step 4: Testar manualmente**

Run: `npm run dev` — navegar por diferentes páginas e verificar que breadcrumbs aparecem corretamente.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: integrar Breadcrumb centralizado no layout e remover breadcrumbs antigos"
```

---

### Task 26: Atualizar SEO — PageHelmet, hreflang, meta descriptions, noindex

**Files:**
- Modify: `src/components/seo/PageHelmet.tsx`
- Modify: `src/config/seo.ts`
- Modify: `index.html`

- [ ] **Step 1: Adicionar hreflang ao PageHelmet**

Ler `src/components/seo/PageHelmet.tsx` e adicionar:

```html
<link rel="alternate" hreflang="pt-BR" href="{canonical}" />
<link rel="alternate" hreflang="x-default" href="{canonical}" />
```

- [ ] **Step 2: Adicionar suporte a rel prev/next no PageHelmet**

Adicionar props opcionais `prevPage` e `nextPage` ao PageHelmet:

```typescript
{prevPage && <link rel="prev" href={prevPage} />}
{nextPage && <link rel="next" href={nextPage} />}
```

- [ ] **Step 3: Atualizar seo.ts com helpers de meta description dinâmica**

Adicionar funções:
- `getProductDescription(name, price, storeName, category, rating)`
- `getStoreDescription(name, styles, rating)`
- `getCategoryDescription(subcategory, category, gender)`

- [ ] **Step 4: Atualizar noindex nas páginas privadas**

Verificar que todas as páginas privadas passam `noIndex={true}` ao PageHelmet. Checar: `/minha-conta/*`, `/vendedor/*`, `/admin/*`, `/entrar`, `/cadastro`, `/vender`, `/finalizar-compra`, `/busca`, `/pedido/*/pix`.

- [ ] **Step 5: Atualizar index.html**

Atualizar URLs estáticas nos meta tags OG e structured data do `index.html`.

- [ ] **Step 6: Commit**

```bash
git add src/components/seo/PageHelmet.tsx src/config/seo.ts index.html
git commit -m "feat: adicionar hreflang, rel prev/next, meta descriptions dinâmicas e noindex"
```

---

### Task 27: Atualizar StructuredData — novos schemas

**Files:**
- Modify: `src/components/seo/StructuredData.tsx`
- Modify: `src/components/seo/GlobalSchemas.tsx`

- [ ] **Step 1: Adicionar schema CollectionPage para categorias**

```typescript
export function createCollectionPageSchema(name: string, description: string, url: string, items: Array<{ name: string; url: string }>) { ... }
```

- [ ] **Step 2: Adicionar schema FAQPage**

```typescript
export function createFAQPageSchema(faqs: Array<{ question: string; answer: string }>) { ... }
```

- [ ] **Step 3: Atualizar blog author para Person**

Modificar `createBlogPostSchema` para usar `@type: Person` no author em vez de `Organization`.

- [ ] **Step 4: Adicionar schema Promotion/Offer para cupons**

```typescript
export function createPromotionSchema(name: string, description: string, discount: string, validUntil: string) { ... }
```

- [ ] **Step 5: Atualizar GlobalSchemas.tsx**

Atualizar `searchUrl` no WebSite schema para `/busca?q={search_term_string}`.

- [ ] **Step 6: Commit**

```bash
git add src/components/seo/StructuredData.tsx src/components/seo/GlobalSchemas.tsx
git commit -m "feat: adicionar schemas CollectionPage, FAQPage, Promotion e atualizar blog author"
```

---

### Task 28: Atualizar robots.txt e refatorar sitemap

**Files:**
- Modify: `public/robots.txt`
- Modify: `scripts/generate-sitemap.js`

- [ ] **Step 1: Atualizar robots.txt**

Substituir conteúdo por:
```
User-agent: *
Allow: /

Disallow: /minha-conta/
Disallow: /vendedor/
Disallow: /admin/
Disallow: /entrar
Disallow: /cadastro
Disallow: /vender
Disallow: /finalizar-compra
Disallow: /pedido/
Disallow: /busca

Sitemap: https://www.modifybr.com.br/sitemap.xml
```

- [ ] **Step 2: Refatorar generate-sitemap.js**

Ler `scripts/generate-sitemap.js` e refatorar para:
1. Gerar `sitemap-index.xml` como arquivo principal
2. Gerar `sitemap-static.xml` com páginas estáticas + gêneros
3. Gerar `sitemap-categories.xml` com categorias e subcategorias do DB
4. Gerar `sitemap-products-1.xml` (paginado em lotes de 5.000) com URLs novas `/{genero}/{cat}/{subcat}/{slug}-{shortid}`
5. Gerar `sitemap-stores.xml` com lojas por slug + lojas por estilo
6. Gerar `sitemap-blog.xml` com posts do blog

Todas as URLs devem usar a nova estrutura. `<lastmod>` baseado em `updated_at`.

- [ ] **Step 3: Rodar o script e verificar output**

Run: `node scripts/generate-sitemap.js`
Verificar arquivos gerados em `public/`.

- [ ] **Step 4: Commit**

```bash
git add public/robots.txt scripts/generate-sitemap.js public/sitemap*.xml
git commit -m "feat: atualizar robots.txt e refatorar sitemap para geração dinâmica com sitemap-index"
```

---

## Fase 6: Redirects, Edge Middleware, Emails e Deploy

### Task 29: Atualizar vercel.json com redirects 301

**Files:**
- Modify: `vercel.json`

- [ ] **Step 1: Ler vercel.json atual**

Read: `vercel.json`

- [ ] **Step 2: Adicionar redirects 301 e trailingSlash**

Adicionar ao `vercel.json`:
```json
{
  "trailingSlash": false,
  "redirects": [
    { "source": "/marketplace", "destination": "/", "permanent": true },
    { "source": "/login", "destination": "/entrar", "permanent": true },
    { "source": "/user/signup", "destination": "/cadastro", "permanent": true },
    { "source": "/user/verify-email", "destination": "/cadastro/verificar-email", "permanent": true },
    { "source": "/seller/signup", "destination": "/vender", "permanent": true },
    { "source": "/seller/verify-email", "destination": "/vender/verificar-email", "permanent": true },
    { "source": "/seller/signup/callback", "destination": "/vender/callback", "permanent": true },
    { "source": "/explore/products/trending", "destination": "/tendencias", "permanent": true },
    { "source": "/explore/products/new", "destination": "/novidades", "permanent": true },
    { "source": "/explore/products/promotions", "destination": "/promocoes", "permanent": true },
    { "source": "/explore/products", "destination": "/moda-feminina", "permanent": true },
    { "source": "/explore/stores", "destination": "/lojas", "permanent": true },
    { "source": "/search", "destination": "/busca", "permanent": true },
    { "source": "/wishlist", "destination": "/minha-conta/favoritos", "permanent": true },
    { "source": "/checkout", "destination": "/finalizar-compra", "permanent": true },
    { "source": "/area-do-vendedor", "destination": "/vendedor", "permanent": true },
    { "source": "/user/orders/:id/status", "destination": "/minha-conta/pedidos/:id/status", "permanent": true },
    { "source": "/user/orders/:id", "destination": "/minha-conta/pedidos/:id", "permanent": true },
    { "source": "/user/orders", "destination": "/minha-conta/pedidos", "permanent": true },
    { "source": "/user/addresses/edit/:id", "destination": "/minha-conta/enderecos/editar/:id", "permanent": true },
    { "source": "/user/addresses/new", "destination": "/minha-conta/enderecos/novo", "permanent": true },
    { "source": "/user/addresses", "destination": "/minha-conta/enderecos", "permanent": true },
    { "source": "/user/personal-data", "destination": "/minha-conta/dados-pessoais", "permanent": true },
    { "source": "/user/support/tickets", "destination": "/minha-conta/suporte/tickets", "permanent": true },
    { "source": "/user/support/new", "destination": "/minha-conta/suporte/novo", "permanent": true },
    { "source": "/user/support", "destination": "/minha-conta/suporte", "permanent": true },
    { "source": "/user/guide", "destination": "/minha-conta/guia", "permanent": true },
    { "source": "/seller/products/edit/:id", "destination": "/vendedor/produtos/editar/:id", "permanent": true },
    { "source": "/seller/products/new", "destination": "/vendedor/produtos/novo", "permanent": true },
    { "source": "/seller/products", "destination": "/vendedor/produtos", "permanent": true },
    { "source": "/seller/orders", "destination": "/vendedor/pedidos", "permanent": true },
    { "source": "/seller/reviews", "destination": "/vendedor/avaliacoes", "permanent": true },
    { "source": "/seller/inventory", "destination": "/vendedor/estoque", "permanent": true },
    { "source": "/seller/cupons", "destination": "/vendedor/cupons", "permanent": true },
    { "source": "/seller/store-settings", "destination": "/vendedor/configuracoes-da-loja", "permanent": true },
    { "source": "/seller/shipping-settings", "destination": "/vendedor/configuracoes-de-envio", "permanent": true },
    { "source": "/seller/integrations", "destination": "/vendedor/integracoes", "permanent": true },
    { "source": "/seller/store-sections", "destination": "/vendedor/secoes-da-loja", "permanent": true },
    { "source": "/seller/size-tables", "destination": "/vendedor/tabelas-de-medidas", "permanent": true },
    { "source": "/seller/personal-data", "destination": "/vendedor/dados-pessoais", "permanent": true },
    { "source": "/seller/analytics-pro", "destination": "/vendedor/analises", "permanent": true },
    { "source": "/seller/support/tickets", "destination": "/vendedor/suporte/tickets", "permanent": true },
    { "source": "/seller/support", "destination": "/vendedor/suporte", "permanent": true },
    { "source": "/seller/guide", "destination": "/vendedor/guia", "permanent": true },
    { "source": "/admin/products", "destination": "/admin/produtos", "permanent": true },
    { "source": "/admin/sales", "destination": "/admin/vendas", "permanent": true },
    { "source": "/admin/sellers", "destination": "/admin/vendedores", "permanent": true },
    { "source": "/admin/users", "destination": "/admin/usuarios", "permanent": true },
    { "source": "/admin/coupons", "destination": "/admin/cupons", "permanent": true }
  ]
}
```

**NOTA:** Manter o rewrite existente para SPA (`"source": "/(.*)", "destination": "/index.html"`) — os redirects são processados antes dos rewrites pelo Vercel.

- [ ] **Step 3: Commit**

```bash
git add vercel.json
git commit -m "feat: adicionar redirects 301 e trailingSlash false no vercel.json"
```

---

### Task 30: Criar Vercel Edge Middleware para redirects dinâmicos

**Files:**
- Create: `middleware.ts` (raiz do projeto)

- [ ] **Step 1: Criar middleware.ts**

```typescript
// middleware.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

export const config = {
  matcher: ['/product/:path*', '/store/:path*'],
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Redirect /product/:idOrSlug → nova URL
  if (pathname.startsWith('/product/')) {
    const idOrSlug = pathname.replace('/product/', '');
    return await redirectProduct(request, idOrSlug);
  }

  // Redirect /store/:id → /loja/:slug
  if (pathname.startsWith('/store/')) {
    const id = pathname.replace('/store/', '');
    return await redirectStore(request, id);
  }

  return NextResponse.next();
}

async function redirectProduct(request: NextRequest, idOrSlug: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Tentar buscar por ID (UUID) ou por slug antigo
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    let query = supabase
      .from('products')
      .select('slug, short_id, category_id, subcategory_id, categories:product_categories(slug, gender), subcategories:product_subcategories(slug)')
      .limit(1)
      .single();

    if (isUUID) {
      query = query.eq('id', idOrSlug);
    } else {
      query = query.eq('slug', idOrSlug);
    }

    const { data: product } = await query;

    if (!product?.slug || !product?.short_id || !product?.categories?.slug || !product?.subcategories?.slug) {
      return NextResponse.next();
    }

    const genderSlug = {
      FEMININO: 'moda-feminina',
      MASCULINO: 'moda-masculina',
      UNISEX: 'moda-unisex',
    }[product.categories.gender as string] || 'moda-feminina';

    const newUrl = `/${genderSlug}/${product.categories.slug}/${product.subcategories.slug}/${product.slug}-${product.short_id}`;

    const response = NextResponse.redirect(new URL(newUrl, request.url), 301);
    response.headers.set('Cache-Control', 'public, max-age=86400'); // 24h
    return response;
  } catch {
    return NextResponse.next();
  }
}

async function redirectStore(request: NextRequest, id: string) {
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Tentar buscar por ID ou checar slug_redirects
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    if (isUUID) {
      const { data: store } = await supabase
        .from('seller_profiles')
        .select('slug')
        .eq('id', id)
        .single();

      if (store?.slug) {
        const response = NextResponse.redirect(new URL(`/loja/${store.slug}`, request.url), 301);
        response.headers.set('Cache-Control', 'public, max-age=86400');
        return response;
      }
    } else {
      // Checar slug_redirects para slugs antigos de loja
      const { data: redirect } = await supabase
        .from('slug_redirects')
        .select('new_slug')
        .eq('entity_type', 'store')
        .eq('old_slug', id)
        .single();

      if (redirect?.new_slug) {
        const response = NextResponse.redirect(new URL(`/loja/${redirect.new_slug}`, request.url), 301);
        response.headers.set('Cache-Control', 'public, max-age=86400');
        return response;
      }
    }

    return NextResponse.next();
  } catch {
    return NextResponse.next();
  }
}
```

**NOTA:** Verificar se Vercel Edge Middleware funciona com Vite (não é Next.js). Se não, alternativa é usar Vercel Serverless Functions em `/api/redirect/product/[id].ts` e `/api/redirect/store/[id].ts`, com redirects no `vercel.json` apontando para essas funções. Investigar durante implementação.

- [ ] **Step 2: Commit**

```bash
git add middleware.ts
git commit -m "feat: criar Edge Middleware para redirects dinâmicos de produto e loja"
```

---

### Task 31: Atualizar templates de email

**Files:**
- Modify: `src/utils/email/layout.ts`
- Modify: `src/utils/email/templates/buyer-order-delivered.ts`
- Modify: `src/utils/email/templates/verification.ts`
- Modify: todos os demais templates em `src/utils/email/templates/`

- [ ] **Step 1: Atualizar layout.ts (footer global de emails)**

Read: `src/utils/email/layout.ts` — focar nas linhas 75-110.

Substituir:
- `/user/orders` → `/minha-conta/pedidos`
- `/user/support` → `/minha-conta/suporte`
- `/area-do-vendedor` → `/vendedor`
- `/seller/support` → `/vendedor/suporte`

- [ ] **Step 2: Atualizar cada template**

Ler cada arquivo em `src/utils/email/templates/` e substituir URLs antigas pelas novas. Padrão de substituição:
- `/user/*` → `/minha-conta/*`
- `/seller/*` → `/vendedor/*`
- `/explore/products` → `/moda-feminina`
- `/product/${id}` → usar nova URL com slug (se disponível no contexto do template)
- `/store/${id}` → `/loja/${slug}` (se slug disponível)

- [ ] **Step 3: Commit**

```bash
git add src/utils/email/
git commit -m "feat: atualizar URLs em templates de email para nova estrutura"
```

---

### Task 32: Feature — edição de slug da loja no StoreSettings

**Files:**
- Modify: `src/pages/seller/store/settings/StoreSettings.tsx`
- Modify: hooks de loja (se necessário para salvar slug)

- [ ] **Step 1: Ler StoreSettings.tsx**

Read: `src/pages/seller/store/settings/StoreSettings.tsx` — entender o layout e formulário existente.

- [ ] **Step 2: Adicionar campo de slug ao formulário**

Dentro do formulário existente, adicionar seção "URL da loja":
- Label: "URL da sua loja"
- Campo de texto com prefixo visual `modifybr.com.br/loja/`
- Valor padrão: slug atual da loja
- Botão de editar (inicialmente readonly)
- Validação em tempo real:
  - `isValidSlugSegment()` do `@utils/url`
  - `!isReservedSlug()` do `@utils/url`
  - Mínimo 3, máximo 60 chars
  - Check de disponibilidade via query ao Supabase com debounce (300ms)
- Feedback visual: ícone verde (disponível), vermelho (indisponível), spinner (verificando)
- Aviso: "Trocar a URL da loja pode afetar links externos. Links antigos serão redirecionados automaticamente."

- [ ] **Step 3: Implementar lógica de salvar slug**

Ao salvar:
1. Se slug mudou → inserir registro em `slug_redirects` (old_slug, new_slug, entity_type='store', entity_id)
2. Atualizar `seller_profiles.slug` com o novo valor
3. Atualizar todos os redirects anteriores para apontar direto ao slug mais recente:
   ```sql
   UPDATE slug_redirects SET new_slug = 'novo-slug'
   WHERE entity_type = 'store' AND entity_id = 'uuid' AND new_slug = 'slug-antigo';
   ```

- [ ] **Step 4: Testar manualmente**

Run: `npm run dev` — ir para `/vendedor/configuracoes-da-loja`, testar edição de slug com validação.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/store/settings/StoreSettings.tsx
git commit -m "feat: adicionar edição de slug da loja no StoreSettings com validação e redirects"
```

---

## Validação Final

### Task 33: Verificação completa

- [ ] **Step 1: Rodar TypeScript compiler**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 2: Rodar ESLint**

Run: `npm run lint`
Expected: 0 errors relevantes

- [ ] **Step 3: Rodar testes**

Run: `npm run test`
Expected: Todos passam. Se houver testes que referenciam URLs antigas, atualizar.

- [ ] **Step 4: Testar navegação manual**

Run: `npm run dev`

Checklist de navegação:
- [ ] Home → clicar em produto → URL correta `/{genero}/{cat}/{subcat}/{slug}-{shortid}`
- [ ] Home → clicar em loja → URL correta `/loja/{slug}`
- [ ] Busca → resultados usam URLs novas
- [ ] Categorias → filtros funcionam via URL params
- [ ] Login → URL `/entrar`
- [ ] Minha conta → URLs `/minha-conta/*`
- [ ] Área do vendedor → URLs `/vendedor/*`
- [ ] Admin → URLs `/admin/*`
- [ ] Breadcrumbs visíveis e corretos em todas as páginas
- [ ] Checkout → URL `/finalizar-compra`
- [ ] Favoritos → URL `/minha-conta/favoritos`

- [ ] **Step 5: Verificar redirects**

Testar URLs antigas no browser (com dev server rodando):
- `/product/qualquer-id` → deve redirecionar (quando middleware estiver ativo)
- `/explore/products` → deve redirecionar para `/moda-feminina`
- `/user/orders` → deve redirecionar para `/minha-conta/pedidos`
- `/seller/products` → deve redirecionar para `/vendedor/produtos`

- [ ] **Step 6: Build de produção**

Run: `npm run build`
Expected: Build sem erros. Sitemap gerado corretamente.

- [ ] **Step 7: Commit final**

```bash
git add -A
git commit -m "fix: ajustes finais da reestruturação de URLs"
```
