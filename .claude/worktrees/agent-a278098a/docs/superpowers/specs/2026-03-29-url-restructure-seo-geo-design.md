# Reestruturação de URLs, Breadcrumbs, SEO e GEO — Design Spec

**Data:** 2026-03-29
**Status:** Aprovado
**Escopo:** Refatoração completa da estrutura de URLs do site Modify, implementação de breadcrumbs centralizados, melhorias de SEO/GEO, redirects 301, e otimizações técnicas.

---

## 1. Contexto e Motivação

O site da Modify (modifybr.com.br) apresenta problemas estruturais de URL que prejudicam SEO e GEO:

- Produtos e lojas usam UUID nas URLs (sem valor semântico)
- Caminhos misturam inglês e português
- Categorias usam query params em vez de URL paths
- Breadcrumbs existem apenas em 2 páginas (produto e blog)
- Sitemap estático com UUIDs hardcoded
- Sem trailing slash consistente
- Meta descriptions ausentes em páginas de produto e loja

### Objetivos

1. URLs semânticas, em pt-BR, otimizadas para SEO e GEO
2. Breadcrumbs consistentes em todas as páginas com JSON-LD
3. Redirects 301 para preservar autoridade SEO existente
4. Sitemap dinâmico com suporte a crescimento
5. Structured data expandido para rich snippets
6. Segurança: slugs validados, short IDs não-reversíveis, blocklist de termos reservados

---

## 2. Decisões Consolidadas

| # | Decisão | Escolha |
|---|---|---|
| 1 | Categoria na URL do produto | Sim — `/{genero}/{cat}/{subcat}/{slug}-{shortid}` |
| 2 | Identificador único | SHA-256 truncado (8 chars hex) |
| 3 | Idioma das URLs | Tudo em pt-BR |
| 4 | Prefixo do vendedor | `/vendedor/` (curto) |
| 5 | Checkout | `/finalizar-compra` |
| 6 | FAQ | `/faq` |
| 7 | Profundidade de categorias | 2 níveis fixos (categoria + subcategoria) |
| 8 | Slug da loja | Auto-gerado + editável em configurações da loja |
| 9 | Redirects | Híbrido: `vercel.json` estáticos + Edge Middleware dinâmicos |
| 10 | Trailing slash | Sem trailing slash em todas as URLs |
| 11 | Gênero na URL | Sim — primeiro nível (`/moda-feminina/`) |
| 12 | Seções da loja na URL | Não — usar categorias/subcategorias do DB |
| 13 | Roteamento | Rotas explícitas com lookup de slugs |
| 14 | Breadcrumb | Componente centralizado no layout com hook automático |

---

## 3. Mapa Completo de URLs

### 3.1 Páginas públicas (indexáveis)

| Página | URL | Exemplo |
|---|---|---|
| Home | `/` | `modifybr.com.br/` |
| Gênero | `/{genero}` | `/moda-feminina` |
| Categoria | `/{genero}/{categoria}` | `/moda-feminina/vestidos` |
| Subcategoria | `/{genero}/{cat}/{subcat}` | `/moda-feminina/vestidos/midi` |
| Produto | `/{genero}/{cat}/{subcat}/{slug}-{shortid}` | `/moda-feminina/vestidos/midi/vestido-floral-estampado-a7b3c1f2` |
| Lojas (listagem) | `/lojas` | `/lojas` |
| Lojas por estilo | `/lojas/{estilo}` | `/lojas/boho` |
| Loja individual | `/loja/{slug}` | `/loja/maria-fashion` |
| Loja por categoria | `/loja/{slug}/{categoria}` | `/loja/maria-fashion/vestidos` |
| Loja por subcategoria | `/loja/{slug}/{cat}/{subcat}` | `/loja/maria-fashion/vestidos/midi` |
| Novidades | `/novidades` | `/novidades` |
| Tendências | `/tendencias` | `/tendencias` |
| Promoções | `/promocoes` | `/promocoes` |
| Busca | `/busca?q={query}` | `/busca?q=vestido+floral` |
| Blog (listagem) | `/blog` | `/blog` |
| Blog post | `/blog/{slug}` | `/blog/tendencias-verao-2026` |
| Sobre | `/sobre` | `/sobre` |
| FAQ | `/faq` | `/faq` |
| Contato | `/contato` | `/contato` |
| Política de trocas | `/politica-de-trocas` | `/politica-de-trocas` |

### 3.2 Páginas de autenticação (noindex)

| Página | URL |
|---|---|
| Login | `/entrar` |
| Cadastro cliente | `/cadastro` |
| Cadastro vendedor | `/vender` |
| Verificação email cliente | `/cadastro/verificar-email` |
| Verificação email vendedor | `/vender/verificar-email` |
| Callback OAuth | `/vender/callback` |

### 3.3 Área do cliente (noindex, autenticada)

| Página | URL |
|---|---|
| Minha conta (redirect) | `/minha-conta` → `/minha-conta/dados-pessoais` |
| Dados pessoais | `/minha-conta/dados-pessoais` |
| Pedidos | `/minha-conta/pedidos` |
| Detalhe pedido | `/minha-conta/pedidos/{id}` |
| Status pedido | `/minha-conta/pedidos/{id}/status` |
| Endereços | `/minha-conta/enderecos` |
| Novo endereço | `/minha-conta/enderecos/novo` |
| Editar endereço | `/minha-conta/enderecos/editar/{id}` |
| Favoritos | `/minha-conta/favoritos` |
| Suporte | `/minha-conta/suporte` |
| Tickets | `/minha-conta/suporte/tickets` |
| Novo ticket | `/minha-conta/suporte/novo` |
| Guia | `/minha-conta/guia` |

### 3.4 Área do vendedor (noindex, autenticada)

| Página | URL |
|---|---|
| Dashboard | `/vendedor` |
| Pedidos | `/vendedor/pedidos` |
| Produtos | `/vendedor/produtos` |
| Novo produto | `/vendedor/produtos/novo` |
| Editar produto | `/vendedor/produtos/editar/{id}` |
| Avaliações | `/vendedor/avaliacoes` |
| Estoque | `/vendedor/estoque` |
| Cupons | `/vendedor/cupons` |
| Config. da loja | `/vendedor/configuracoes-da-loja` |
| Config. de envio | `/vendedor/configuracoes-de-envio` |
| Integrações | `/vendedor/integracoes` |
| Seções da loja | `/vendedor/secoes-da-loja` |
| Tabelas de medidas | `/vendedor/tabelas-de-medidas` |
| Dados pessoais | `/vendedor/dados-pessoais` |
| Análises | `/vendedor/analises` |
| Suporte | `/vendedor/suporte` |
| Tickets | `/vendedor/suporte/tickets` |
| Guia | `/vendedor/guia` |

### 3.5 Checkout e pagamento (noindex, autenticada)

| Página | URL |
|---|---|
| Finalizar compra | `/finalizar-compra` |
| Pagamento PIX | `/pedido/{id}/pix` |

### 3.6 Admin (noindex, autenticada)

| Página | URL |
|---|---|
| Dashboard | `/admin` |
| Produtos | `/admin/produtos` |
| Vendas | `/admin/vendas` |
| Vendedores | `/admin/vendedores` |
| Usuários | `/admin/usuarios` |
| Cupons | `/admin/cupons` |

---

## 4. Breadcrumbs

### 4.1 Componente `<Breadcrumb>`

Componente reutilizável em `src/components/ui/Breadcrumb.tsx`:

```typescript
interface BreadcrumbItem {
  label: string;    // "Vestidos"
  href?: string;    // "/moda-feminina/vestidos" — undefined = página atual
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  jsonLd?: boolean; // true = gera JSON-LD (páginas públicas)
}
```

- `<nav aria-label="Breadcrumb">` com `<ol>` semântico
- Separador `>` via CSS `::before`
- Último item: `<span aria-current="page">` sem link
- Se `jsonLd={true}`: injeta `<script type="application/ld+json">` via Helmet
- Estilo: Tailwind, cores neutras, fonte Inter, tamanho pequeno

### 4.2 Hook `useBreadcrumbs`

Hook em `src/hooks/use-breadcrumbs.ts`:
- Lê params da URL via React Router (`useParams`)
- Resolve slugs para labels legíveis via cache do React Query
- Detecta tipo de página pelo path prefix
- Retorna `BreadcrumbItem[]` pronto

### 4.3 Integração

Breadcrumb centralizado no layout principal (não por página). O hook resolve automaticamente baseado na rota. Páginas sem breadcrumb (Home, Busca) retornam array vazio.

Breadcrumbs antigos em `ProductDetailsPage.tsx`, `BlogPostPage.tsx` e páginas admin serão removidos.

### 4.4 Mapa de breadcrumbs

**Páginas públicas (com JSON-LD):**

| Página | Breadcrumb |
|---|---|
| Home | (sem breadcrumb) |
| Gênero | `Início > Moda Feminina` |
| Categoria | `Início > Moda Feminina > Vestidos` |
| Subcategoria | `Início > Moda Feminina > Vestidos > Midi` |
| Produto | `Início > Moda Feminina > Vestidos > Midi > Vestido Floral Estampado` |
| Lojas | `Início > Lojas` |
| Lojas por estilo | `Início > Lojas > Boho` |
| Loja individual | `Início > Lojas > Maria Fashion` |
| Loja por categoria | `Início > Lojas > Maria Fashion > Vestidos` |
| Loja por subcat. | `Início > Lojas > Maria Fashion > Vestidos > Midi` |
| Novidades | `Início > Novidades` |
| Tendências | `Início > Tendências` |
| Promoções | `Início > Promoções` |
| Busca | (sem breadcrumb) |
| Blog listagem | `Início > Blog` |
| Blog post | `Início > Blog > Título do Post` |
| FAQ | `Início > FAQ` |
| Contato | `Início > Contato` |
| Política de trocas | `Início > Política de Trocas` |

**Páginas privadas (visual only, sem JSON-LD):**

| Página | Breadcrumb |
|---|---|
| Dados pessoais | `Minha Conta > Dados Pessoais` |
| Pedidos | `Minha Conta > Pedidos` |
| Detalhe pedido | `Minha Conta > Pedidos > Pedido #1234` |
| Endereços | `Minha Conta > Endereços` |
| Favoritos | `Minha Conta > Favoritos` |
| Suporte | `Minha Conta > Suporte` |
| Dashboard vendedor | `Vendedor` |
| Produtos vendedor | `Vendedor > Produtos` |
| Editar produto | `Vendedor > Produtos > Editar Produto` |
| Config. loja | `Vendedor > Configurações da Loja` |
| (demais páginas vendedor) | `Vendedor > {Nome da Página}` |

### 4.5 Exemplo JSON-LD (página de produto)

```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Início", "item": "https://www.modifybr.com.br/" },
    { "@type": "ListItem", "position": 2, "name": "Moda Feminina", "item": "https://www.modifybr.com.br/moda-feminina" },
    { "@type": "ListItem", "position": 3, "name": "Vestidos", "item": "https://www.modifybr.com.br/moda-feminina/vestidos" },
    { "@type": "ListItem", "position": 4, "name": "Midi", "item": "https://www.modifybr.com.br/moda-feminina/vestidos/midi" },
    { "@type": "ListItem", "position": 5, "name": "Vestido Floral Estampado" }
  ]
}
```

---

## 5. Short ID, Slugs e Segurança

### 5.1 Short ID do produto

- **Input:** UUID do produto (ex: `ca576163-a207-4489-9d9f-9c51a98c219e`)
- **Processo:** `SHA-256(uuid).substring(0, 8)` — 8 chars hexadecimais
- **Output:** ex: `a7b3c1f2`
- **Onde gerar:** Computado via Web Crypto API (`crypto.subtle.digest('SHA-256', ...)`) no frontend. A função é async.
- **Armazenamento:** Salvar como coluna computada `short_id` na tabela `products` para permitir lookup direto no DB sem recomputar. Coluna populada por trigger SQL ou pela migration inicial.
- **Segurança:** Não reversível ao UUID. Não permite enumeração sequencial. 4.294.967.296 combinações.

### 5.2 Detecção produto vs listagem

Regex no último segmento da URL: `/^(.+)-([a-f0-9]{8})$/`
- Match → é produto. Grupo 1 = slug textual, Grupo 2 = short ID.
- Não match → é listagem.

**Fluxo de lookup do produto:**
1. Extrair short ID do último segmento da URL via regex
2. Query ao DB: `SELECT * FROM products WHERE short_id = '{shortId}'`
3. Validar que o produto pertence à categoria/subcategoria/gênero indicados na URL
4. Se não pertencer → 404 (evita URLs fabricadas com categoria errada)
5. Se pertencer → renderizar página de produto

### 5.3 Geração de slugs de produto

- Fonte: nome do produto + atributos relevantes (cor)
- Normalização: lowercase → remove acentos (NFD) → substitui não-alfanuméricos por hífen → remove hífens duplicados/leading/trailing
- Validação de segurança: sanitizar contra injection
- Salvo na coluna `slug` existente
- Slug anterior armazenado na tabela `slug_redirects` para redirect 301
- **O slug na URL é apenas cosmético para SEO** — o lookup real é feito pelo short ID. Isso significa que mesmo se o slug textual mudar, o short ID garante que o produto é encontrado.

### 5.4 Slugs de loja

- Auto-gerado a partir do `brand_name` no cadastro (sem campo visível para o vendedor)
- Editável em `/vendedor/configuracoes-da-loja` (StoreSettings)
- **Validações:**
  - Regex: `/^[a-z0-9]+(-[a-z0-9]+)*$/`
  - Mínimo 3, máximo 60 caracteres
  - Verificação de unicidade no DB
  - Blocklist de termos reservados
  - Ao trocar: slug anterior salvo em `slug_redirects` para redirect 301
- **UI:** campo integrado ao layout existente do StoreSettings com:
  - Preview em tempo real da URL (`modifybr.com.br/loja/seu-slug`)
  - Feedback de disponibilidade
  - Aviso sobre impacto de troca

### 5.5 Slugs de gênero (estáticos)

| Gender (DB) | Slug (URL) | Label |
|---|---|---|
| `FEMININO` | `moda-feminina` | Moda Feminina |
| `MASCULINO` | `moda-masculina` | Moda Masculina |
| `UNISEX` | `moda-unisex` | Moda Unisex |

### 5.6 Slugs de categoria e subcategoria

Já existem no DB (`product_categories.slug`, `product_subcategories.slug`). Nenhuma geração necessária.

### 5.7 Validação de segurança no roteamento

1. **Gênero:** deve estar no mapa estático (3 valores). Senão → 404.
2. **Categoria slug:** regex `/^[a-z0-9]+(-[a-z0-9]+)*$/` + existir no DB para aquele gênero. Senão → 404.
3. **Subcategoria slug:** mesma validação + pertencer à categoria. Senão → 404.
4. **Produto slug:** regex do short ID + lookup no DB por `short_id`. Senão → 404.
5. **Nenhum segmento usado diretamente em queries SQL** — sempre resolvido para ID via lookup por slug ou short_id.

**Nota sobre unicidade de categoria por gênero:** Uma mesma categoria (ex: "Vestidos") pode existir para gêneros diferentes. O lookup de categoria deve filtrar por `gender` correspondente ao slug de gênero na URL. Exemplo: `/moda-feminina/vestidos` busca `WHERE slug = 'vestidos' AND gender IN ('FEMININO', 'UNISEX')`.

### 5.8 Blocklist de slugs reservados

```typescript
const RESERVED_SLUGS = [
  'admin', 'vendedor', 'minha-conta', 'lojas', 'loja',
  'busca', 'blog', 'sobre', 'faq', 'contato', 'entrar',
  'cadastro', 'vender', 'finalizar-compra', 'pedido',
  'novidades', 'tendencias', 'promocoes', 'politica-de-trocas',
  'moda-feminina', 'moda-masculina', 'moda-unisex',
  'api', 'static', 'assets', 'sitemap', 'robots',
] as const;
```

---

## 6. Redirects e Migração

### 6.1 Redirects estáticos (`vercel.json`)

| Pattern antigo | Destino |
|---|---|
| `/marketplace` | `/` |
| `/login` | `/entrar` |
| `/user/signup` | `/cadastro` |
| `/user/verify-email` | `/cadastro/verificar-email` |
| `/seller/signup` | `/vender` |
| `/seller/verify-email` | `/vender/verificar-email` |
| `/seller/signup/callback` | `/vender/callback` |
| `/explore/products` | `/moda-feminina` |
| `/explore/products/trending` | `/tendencias` |
| `/explore/products/new` | `/novidades` |
| `/explore/products/promotions` | `/promocoes` |
| `/explore/stores` | `/lojas` |
| `/search` | `/busca` (Vercel preserva query params automaticamente) |
| `/wishlist` | `/minha-conta/favoritos` |
| `/checkout` | `/finalizar-compra` |
| `/user/orders` | `/minha-conta/pedidos` |
| `/user/orders/:id` | `/minha-conta/pedidos/:id` |
| `/user/orders/:id/status` | `/minha-conta/pedidos/:id/status` |
| `/user/addresses` | `/minha-conta/enderecos` |
| `/user/addresses/new` | `/minha-conta/enderecos/novo` |
| `/user/addresses/edit/:id` | `/minha-conta/enderecos/editar/:id` |
| `/user/personal-data` | `/minha-conta/dados-pessoais` |
| `/user/support` | `/minha-conta/suporte` |
| `/user/support/tickets` | `/minha-conta/suporte/tickets` |
| `/user/support/new` | `/minha-conta/suporte/novo` |
| `/user/guide` | `/minha-conta/guia` |
| `/seller/orders` | `/vendedor/pedidos` |
| `/seller/products` | `/vendedor/produtos` |
| `/seller/products/new` | `/vendedor/produtos/novo` |
| `/seller/products/edit/:id` | `/vendedor/produtos/editar/:id` |
| `/seller/reviews` | `/vendedor/avaliacoes` |
| `/seller/inventory` | `/vendedor/estoque` |
| `/seller/cupons` | `/vendedor/cupons` |
| `/seller/store-settings` | `/vendedor/configuracoes-da-loja` |
| `/seller/shipping-settings` | `/vendedor/configuracoes-de-envio` |
| `/seller/integrations` | `/vendedor/integracoes` |
| `/seller/store-sections` | `/vendedor/secoes-da-loja` |
| `/seller/size-tables` | `/vendedor/tabelas-de-medidas` |
| `/seller/personal-data` | `/vendedor/dados-pessoais` |
| `/seller/analytics-pro` | `/vendedor/analises` |
| `/seller/support` | `/vendedor/suporte` |
| `/seller/support/tickets` | `/vendedor/suporte/tickets` |
| `/seller/guide` | `/vendedor/guia` |
| `/area-do-vendedor` | `/vendedor` |
| `/admin/products` | `/admin/produtos` |
| `/admin/sales` | `/admin/vendas` |
| `/admin/sellers` | `/admin/vendedores` |
| `/admin/users` | `/admin/usuarios` |
| `/admin/coupons` | `/admin/cupons` |

Todos como `permanent: true` (301).

### 6.2 Redirects dinâmicos (Vercel Edge Middleware)

| Pattern antigo | Lógica | Destino |
|---|---|---|
| `/product/:idOrSlug` | Busca produto no Supabase → resolve categoria, subcategoria, gênero, slug, short ID | `/{genero}/{cat}/{subcat}/{slug}-{shortid}` |
| `/store/:id` | Busca loja no Supabase → resolve slug | `/loja/{slug}` |

**Implementação:**
- `middleware.ts` no Vercel Edge Runtime
- Intercepta apenas paths `/product/*` e `/store/*`
- Query leve ao Supabase (busca por ID ou slug antigo → retorna dados para montar URL nova)
- Retorna redirect 301
- Cache no edge por 24h (`Cache-Control` header)
- Se não encontrar → passa adiante (404 natural)

### 6.3 Tabela `slug_redirects`

Para redirects futuros quando vendedor muda slug da loja ou produto é renomeado:

```sql
CREATE TABLE slug_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  old_slug TEXT NOT NULL,
  new_slug TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('product', 'store')),
  entity_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_slug_redirects_lookup ON slug_redirects(entity_type, old_slug);
```

- Edge Middleware consulta essa tabela para resolver slugs antigos
- Ao salvar novo redirect, atualiza todos os anteriores para apontar direto ao slug mais recente (evita cadeias)

### 6.4 Ordem de deploy

1. Deploy do Edge Middleware + redirects no `vercel.json`
2. Deploy das novas rotas e componentes
3. Atualizar sitemap com novas URLs
4. Submeter novo sitemap no Google Search Console
5. Monitorar por 90 dias

---

## 7. SEO e GEO Técnico

### 7.1 Canonical URLs

- **Produto:** `https://www.modifybr.com.br/{genero}/{cat}/{subcat}/{slug}-{shortid}`
- **Produto via loja:** canonical aponta para URL de categoria (não da loja) — evita conteúdo duplicado
- **Categorias com filtros:** `?cor=vermelho` → canonical = URL sem filtro
- **Paginação:** `?page=2` → canonical self-referencing

### 7.2 Meta tags noindex

| Área | `noindex` |
|---|---|
| `/minha-conta/*` | sim |
| `/vendedor/*` | sim |
| `/admin/*` | sim |
| `/entrar`, `/cadastro`, `/vender` | sim |
| `/finalizar-compra` | sim |
| `/busca?q=*` | sim |
| `/pedido/*/pix` | sim |

### 7.3 robots.txt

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

### 7.4 Hreflang

Em todas as páginas públicas via PageHelmet:

```html
<link rel="alternate" hreflang="pt-BR" href="https://www.modifybr.com.br/..." />
<link rel="alternate" hreflang="x-default" href="https://www.modifybr.com.br/..." />
```

### 7.5 Paginação

Páginas de listagem com paginação incluem:

```html
<link rel="prev" href="https://www.modifybr.com.br/moda-feminina/vestidos?page=1" />
<link rel="next" href="https://www.modifybr.com.br/moda-feminina/vestidos?page=3" />
```

### 7.6 Meta descriptions dinâmicas

- **Produto:** `"{Nome do Produto} por R${preco} na {Nome da Loja}. {Categoria} com avaliação {rating}★. Compre na Modify!"`
- **Loja:** `"Conheça a {Nome da Loja} na Modify. Moda {estilos} com avaliação {rating}★. Confira os produtos!"`
- **Categoria:** `"{Subcategoria} de {Categoria} - Moda {Gênero}. Encontre as melhores peças na Modify."`

### 7.7 Trailing slash

`vercel.json`: `"trailingSlash": false` — sem trailing slash em todas as URLs. Vercel redireciona automaticamente URLs com trailing slash.

### 7.8 Sitemap dinâmico

Refatorar `generate-sitemap.js` para:

- **`sitemap-index.xml`** — índice principal apontando para sitemaps filhos
- **`sitemap-static.xml`** — páginas estáticas (Home, Sobre, FAQ, Contato, etc.) + gêneros
- **`sitemap-categories.xml`** — categorias e subcategorias (query ao DB)
- **`sitemap-products-{n}.xml`** — produtos ativos, paginados em lotes de 5.000
- **`sitemap-stores.xml`** — lojas ativas + lojas por estilo
- **`sitemap-blog.xml`** — blog posts (query ao DB ou leitura dinâmica de markdown)

Cada entry com `<lastmod>` baseado no `updated_at` do registro. Gerado no build com `generate-sitemap.js`.

### 7.9 Structured Data expandido

| Página | Schema | Benefício |
|---|---|---|
| Home | `WebSite` + `SearchAction` | Sitelinks search box no Google |
| Categorias | `CollectionPage` + `ItemList` | Rich snippets com lista de produtos |
| Loja | `Store` / `Organization` | Knowledge panel potencial |
| Lojas por estilo | `CollectionPage` | Listagem rica |
| FAQ | `FAQPage` | Rich snippets com perguntas expandidas |
| Blog post | `Article` + `Person` (author) | Rich snippets de artigo com autor real |
| Produto | `Product` (já existe) | Rich snippets de preço/avaliação |
| Promoções/cupons | `Offer` + `Promotion` | Cupons em rich snippets |

### 7.10 Blog author como Person

Trocar author de Organization para Person schema:

```json
{
  "@type": "Article",
  "author": {
    "@type": "Person",
    "name": "Nome do Autor",
    "url": "https://www.modifybr.com.br/blog"
  }
}
```

---

## 8. Mapeamento de páginas — novas URLs para componentes existentes

As novas URLs não exigem páginas novas na maioria dos casos. O mapeamento é:

| Nova URL | Componente existente | Comportamento |
|---|---|---|
| `/{genero}` | `ExploreProductsPage` | Pré-filtra por gênero via param da URL |
| `/{genero}/{cat}` | `ExploreProductsPage` | Pré-filtra por gênero + categoria |
| `/{genero}/{cat}/{subcat}` | `ExploreProductsPage` | Pré-filtra por gênero + cat + subcat |
| `/{genero}/{cat}/{subcat}/{slug}-{id}` | `ProductDetailsPage` | Lookup por short_id |
| `/lojas` | `ExploreStoresPage` | Sem filtro |
| `/lojas/{estilo}` | `ExploreStoresPage` | Pré-filtra por estilo/tag |
| `/loja/{slug}` | `StorePage` | Lookup por slug da loja |
| `/loja/{slug}/{cat}` | `StorePage` | Pré-filtra por categoria dentro da loja |
| `/loja/{slug}/{cat}/{subcat}` | `StorePage` | Pré-filtra por cat + subcat dentro da loja |
| `/novidades` | `ExploreProductsPage` | Pré-filtra por "novidades" (equivale ao antigo `/explore/products/new`) |
| `/tendencias` | `ExploreProductsPage` | Pré-filtra por "trending" |
| `/promocoes` | `ExploreProductsPage` | Pré-filtra por "promoções" |
| `/busca` | `SearchPage` | Usa `?q=` como hoje |

**Componentes que precisam de adaptação** (mas não são páginas novas):
- `ExploreProductsPage`: receber filtros dos params da URL em vez de query params
- `ExploreStoresPage`: receber filtro de estilo do param da URL
- `StorePage`: receber filtro de categoria dos params da URL
- `ProductDetailsPage`: resolver produto por short_id em vez de UUID

---

## 9. Ordem de prioridade no React Router

Como rotas dinâmicas (`/:gender`) estão na raiz, o React Router precisa priorizar rotas estáticas. Ordem de definição:

```
// 1. Rotas estáticas primeiro (match exato)
/lojas, /loja/:slug, /busca, /blog, /sobre, /faq, /contato,
/novidades, /tendencias, /promocoes, /politica-de-trocas,
/entrar, /cadastro, /vender, /finalizar-compra, /pedido/:id/pix,
/minha-conta/*, /vendedor/*, /admin/*

// 2. Rotas dinâmicas de catálogo por último (catch genérico)
/:gender
/:gender/:category
/:gender/:category/:subcategory
/:gender/:category/:subcategory/:productSlug
```

O React Router v6 faz matching por especificidade automaticamente, mas as rotas de catálogo devem ser definidas por último como safety net. Além disso, um guard no componente de catálogo valida que o primeiro segmento é um gênero válido — se não for, renderiza 404.

---

## 10. Constante ROUTES e Utilitários

### 8.1 ROUTES (`src/constants/routes.ts`)

```typescript
export const ROUTES = {
  // Públicas
  HOME: '/',
  ABOUT: '/sobre',
  FAQ: '/faq',
  CONTACT: '/contato',
  EXCHANGE_POLICY: '/politica-de-trocas',
  BLOG: '/blog',
  BLOG_POST: '/blog/:slug',
  SEARCH: '/busca',
  NEWS: '/novidades',
  TRENDS: '/tendencias',
  PROMOTIONS: '/promocoes',

  // Catálogo
  GENDER: '/:gender',
  CATEGORY: '/:gender/:category',
  SUBCATEGORY: '/:gender/:category/:subcategory',
  PRODUCT: '/:gender/:category/:subcategory/:productSlug',

  // Lojas
  STORES: '/lojas',
  STORES_BY_STYLE: '/lojas/:style',
  STORE: '/loja/:slug',
  STORE_CATEGORY: '/loja/:slug/:category',
  STORE_SUBCATEGORY: '/loja/:slug/:category/:subcategory',

  // Auth
  LOGIN: '/entrar',
  SIGNUP: '/cadastro',
  SIGNUP_VERIFY: '/cadastro/verificar-email',
  SELL: '/vender',
  SELL_VERIFY: '/vender/verificar-email',
  SELL_CALLBACK: '/vender/callback',

  // Cliente
  ACCOUNT: '/minha-conta',
  ACCOUNT_PERSONAL: '/minha-conta/dados-pessoais',
  ACCOUNT_ORDERS: '/minha-conta/pedidos',
  ACCOUNT_ORDER: '/minha-conta/pedidos/:id',
  ACCOUNT_ORDER_STATUS: '/minha-conta/pedidos/:id/status',
  ACCOUNT_ADDRESSES: '/minha-conta/enderecos',
  ACCOUNT_ADDRESS_NEW: '/minha-conta/enderecos/novo',
  ACCOUNT_ADDRESS_EDIT: '/minha-conta/enderecos/editar/:id',
  ACCOUNT_WISHLIST: '/minha-conta/favoritos',
  ACCOUNT_SUPPORT: '/minha-conta/suporte',
  ACCOUNT_TICKETS: '/minha-conta/suporte/tickets',
  ACCOUNT_NEW_TICKET: '/minha-conta/suporte/novo',
  ACCOUNT_GUIDE: '/minha-conta/guia',

  // Vendedor
  SELLER: '/vendedor',
  SELLER_ORDERS: '/vendedor/pedidos',
  SELLER_PRODUCTS: '/vendedor/produtos',
  SELLER_PRODUCT_NEW: '/vendedor/produtos/novo',
  SELLER_PRODUCT_EDIT: '/vendedor/produtos/editar/:id',
  SELLER_REVIEWS: '/vendedor/avaliacoes',
  SELLER_INVENTORY: '/vendedor/estoque',
  SELLER_COUPONS: '/vendedor/cupons',
  SELLER_STORE_SETTINGS: '/vendedor/configuracoes-da-loja',
  SELLER_SHIPPING: '/vendedor/configuracoes-de-envio',
  SELLER_INTEGRATIONS: '/vendedor/integracoes',
  SELLER_SECTIONS: '/vendedor/secoes-da-loja',
  SELLER_SIZE_TABLES: '/vendedor/tabelas-de-medidas',
  SELLER_PERSONAL: '/vendedor/dados-pessoais',
  SELLER_ANALYTICS: '/vendedor/analises',
  SELLER_SUPPORT: '/vendedor/suporte',
  SELLER_TICKETS: '/vendedor/suporte/tickets',
  SELLER_GUIDE: '/vendedor/guia',

  // Checkout
  CHECKOUT: '/finalizar-compra',
  PIX_PAYMENT: '/pedido/:id/pix',

  // Admin
  ADMIN: '/admin',
  ADMIN_PRODUCTS: '/admin/produtos',
  ADMIN_SALES: '/admin/vendas',
  ADMIN_SELLERS: '/admin/vendedores',
  ADMIN_USERS: '/admin/usuarios',
  ADMIN_COUPONS: '/admin/cupons',
} as const;
```

### 8.2 Utilitários (`src/utils/url.ts`)

```typescript
// Gera short ID seguro a partir de UUID (SHA-256 truncado, 8 chars hex)
function generateShortId(uuid: string): string

// Gera slug a partir de texto (nome do produto, brand_name, etc.)
function slugify(text: string): string

// Monta URL de produto completa
function buildProductUrl(gender: string, categorySlug: string,
  subcategorySlug: string, productSlug: string, productId: string): string

// Monta URL de loja
function buildStoreUrl(storeSlug: string): string

// Monta URL de categoria
function buildCategoryUrl(genderSlug: string, categorySlug: string,
  subcategorySlug?: string): string

// Monta URL de loja com filtro de categoria
function buildStoreCategoryUrl(storeSlug: string, categorySlug: string,
  subcategorySlug?: string): string

// Detecta se último segmento é produto (tem short ID no final)
function isProductSlug(segment: string): boolean

// Resolve gender enum para slug e vice-versa
function genderToSlug(gender: 'FEMININO' | 'MASCULINO' | 'UNISEX'): string
function slugToGender(slug: string): string | null

// Valida segmento de URL contra injection
function isValidSlugSegment(segment: string): boolean
```

### 8.3 Blocklist de slugs reservados

Aplicada na validação de slugs de loja e qualquer slug editável pelo usuário. Lista definida na seção 5.8.

---

## 11. Feature: Edição de slug da loja no StoreSettings

### Localização

Campo integrado à página existente `/vendedor/configuracoes-da-loja` (StoreSettings), respeitando o layout atual.

### Comportamento

- Exibe o slug atual com preview da URL completa: `modifybr.com.br/loja/{slug}`
- Botão de editar para habilitar o campo
- Validação em tempo real:
  - Formato válido (regex)
  - Não está na blocklist
  - Disponibilidade (query ao DB com debounce)
- Feedback visual: disponível (verde), indisponível (vermelho), verificando (loading)
- Ao salvar: slug anterior salvo em `slug_redirects`, novo slug aplicado
- Aviso: "Trocar a URL da loja pode afetar links externos. Links antigos serão redirecionados automaticamente."

### Geração automática no cadastro

No fluxo de cadastro do vendedor (`/vender`), após o vendedor preencher `brand_name`:
- Sistema gera slug via `slugify(brand_name)`
- Se já existir, adiciona sufixo numérico (`-2`, `-3`)
- Slug salvo silenciosamente — vendedor não vê nem interage com isso

---

## 12. Escopo de Implementação

### Criar

- `src/utils/url.ts` — utilitários de URL (slugify, generateShortId, builders, validação)
- `src/components/ui/Breadcrumb.tsx` — componente reutilizável
- `src/hooks/use-breadcrumbs.ts` — hook de resolução automática
- `middleware.ts` — Vercel Edge Middleware para redirects dinâmicos
- Tabela `slug_redirects` no Supabase
- Coluna `short_id` (char(8)) na tabela `products` — computada via SHA-256 truncado do UUID
- Coluna `slug` na tabela `seller_profiles` (se não existir) — slug da loja
- Campo de edição de slug no StoreSettings
- Script de migration para popular `short_id` e slugs existentes

### Refatorar

- `src/constants/routes.ts` — nova estrutura de rotas
- `src/app/routes/*.routes.tsx` — todos os 5 arquivos de rotas
- `src/config/seo.ts` — canonicals, hreflang, meta descriptions dinâmicas
- `src/components/seo/PageHelmet.tsx` — noindex, hreflang, rel prev/next
- `src/components/seo/StructuredData.tsx` — novos schemas (CollectionPage, FAQPage, Article/Person, Promotion)
- `public/robots.txt` — novas regras de bloqueio
- `scripts/generate-sitemap.js` — geração dinâmica com sitemap-index
- `vercel.json` — redirects 301 + trailingSlash config
- Blog: author de Organization para Person
- Todas as páginas/componentes que geram links internos (ver estratégia abaixo)

### Estratégia para atualizar links internos

Para garantir que nenhum link fique quebrado, seguir esta abordagem:

1. **Buscar todos os usos da constante ROUTES:** grep por `ROUTES.` em todo o codebase — esses são atualizados automaticamente ao mudar a constante
2. **Buscar links hardcoded:** grep por patterns como `to="/product`, `to="/store`, `to="/user`, `to="/seller`, `to="/explore`, `href="/`, `navigate("/`, `push("/` — esses precisam ser convertidos para usar as funções builder de `url.ts`
3. **Buscar em componentes de navegação:** sidebar menus, header links, footer links, mobile navigation
4. **Buscar em hooks e utils:** qualquer arquivo que monte URLs dinamicamente (ex: `ProductCard.tsx`, `SearchAutocomplete.tsx`, hooks de navegação)
5. **Validação final:** rodar a aplicação e navegar por todas as áreas verificando que nenhum link aponta para URL antiga

### Remover

- Breadcrumbs antigos em ProductDetailsPage, BlogPostPage, páginas admin
- Rotas antigas (substituídas pelas novas)

### Migração de dados: slugs de produtos existentes

Produtos existentes que não têm slug preenchido precisam de uma migration:
- Script one-time que percorre todos os produtos ativos
- Gera slug via `slugify(product.name)` para cada um
- Verifica unicidade (se houver conflito, adiciona short ID como sufixo)
- Atualiza a coluna `slug` no DB
- Deve rodar antes do deploy das novas rotas

### Migração de dados: slugs de lojas existentes

Lojas existentes que não têm slug:
- Script one-time que percorre todas as lojas ativas
- Gera slug via `slugify(brand_name)`
- Verifica unicidade
- Salva no campo apropriado (pode precisar de nova coluna `slug` em `seller_profiles` se não existir)
- Deve rodar antes do deploy das novas rotas

### Fora de escopo

- Migração de schema de categorias (já têm slugs)
- Mudanças no fluxo visual de cadastro do vendedor
- Alteração da estrutura de seções da loja
- Internacionalização (i18n)
- Conta no X/Twitter (sem conta ainda)

---

## 13. Riscos e Mitigações

| Risco | Mitigação |
|---|---|
| Queda temporária de tráfego orgânico | Redirects 301 preservam ~95% da autoridade. Monitorar GSC por 90 dias. |
| Colisão de short IDs | SHA-256 truncado 8 chars = 4 bilhões de combinações. Probabilidade negligível. Constraint UNIQUE na coluna `short_id` detecta colisões no insert. |
| Vendedor escolhe slug conflitante | Blocklist de termos reservados + validação de unicidade no DB. |
| Links internos quebrados | Estratégia de grep em 5 etapas (seção 12). Redirects como safety net. |
| Edge Middleware sobrecarregando DB | Cache de 24h no edge. Só intercepta `/product/*` e `/store/*` antigos. |
| Cadeias de redirects | Tabela `slug_redirects` sempre aponta direto ao slug mais recente. |
| Rotas dinâmicas conflitam com estáticas | Rotas estáticas definidas primeiro no React Router. Guard valida gênero no componente de catálogo (seção 9). |
| Breadcrumb mostra slug antes de resolver nome | Hook `useBreadcrumbs` usa cache do React Query. Categorias são cacheadas globalmente no app load, então labels resolvem instantaneamente. Para produto/loja, o breadcrumb renderiza junto com os dados da página (mesma query). |
| Produto acessado com categoria errada na URL | Validação cruzada: após lookup por short_id, verificar que o produto pertence à categoria/gênero da URL. Se não → 404. |
