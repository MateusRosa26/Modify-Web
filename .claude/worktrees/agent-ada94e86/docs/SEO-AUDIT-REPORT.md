# Relatório Completo de Auditoria SEO — modifybr.com.br

**Data:** 2026-03-02
**Ferramenta:** Modify SEO Audit (7 agentes especializados em paralelo)
**Tecnologia do site:** React 19 SPA + Vite + Supabase + Vercel

---

## Score Geral: 52 / 100

| Categoria | Peso | Score | Contribuição |
|---|---|---|---|
| SEO Técnico | 25% | 54/100 | 13.5 |
| Qualidade de Conteúdo / E-E-A-T | 25% | 56/100 | 14.0 |
| SEO On-Page | 20% | 50/100 | 10.0 |
| Schema / Dados Estruturados | 10% | 42/100 | 4.2 |
| Performance (CWV) | 10% | 50/100 | 5.0 |
| Imagens | 5% | 52/100 | 2.6 |
| AI Search Readiness (GEO) | 5% | 48/100 | 2.4 |
| **Total** | 100% | **52/100** | |

---

## Contexto: Maior Desafio Arquitetural

O site é uma **SPA pura (Client-Side Rendering)**. Todo o conteúdo de produtos, lojas e preços é injetado por JavaScript. O Googlebot executa JS via WRS (Web Rendering Service), mas:
- Gera atrasos de indexação de **dias a semanas** para conteúdo novo
- Consome quota de rendering limitada por domínio
- Crawlers de redes sociais, Bing e bots de IA sem renderização JS veem página em branco

A solução definitiva seria SSR (Next.js/Remix) ou pre-rendering. Dentro das restrições atuais, as otimizações foco devem garantir que todo o conteúdo possível esteja disponível no HTML estático.

---

## Resultados por Categoria

### 1. SEO Técnico — 54/100

**Problemas críticos:**
- ~~URL errada no blog (`modify.com.br` vs `www.modifybr.com.br`)~~ **CORRIGIDO**
- ~~Headers de segurança ausentes (HSTS, Referrer-Policy)~~ **CORRIGIDO**
- Rotas protegidas de seller/user sem `noIndex` — Googlebot tenta crawlear e recebe soft 404s
- `/marketplace` e `/` renderizam o mesmo componente (conteúdo duplicado sem diferenciação)

**Problemas altos:**
- ~~Schemas Organization/WebSite duplicados (GlobalSchemas + MarketplacePage)~~ parcialmente corrigido
- ~~`og:locale: pt_BR` ausente~~ **CORRIGIDO**
- URLs de produto com UUID puro (sem slug semântico)
- Bundle JS monolítico sem code splitting efetivo

**Problemas médios:**
- Google Fonts carregadas de CDN externo (impacto LCP)
- Paginação de produtos sem sinalização semântica (`rel="next"/"prev"`)
- `X-XSS-Protection` obsoleto (mantido por inofensividade)

---

### 2. Qualidade de Conteúdo / E-E-A-T — 56/100

**E-E-A-T (51/100) — Principais gaps:**

| Dimensão | Score | Status |
|---|---|---|
| Experience | 9/20 | Crítico |
| Expertise | 16/25 | Médio |
| Authoritativeness | 8/25 | Crítico |
| Trustworthiness | 18/30 | Adequado |

**Problemas críticos:**
- Todos os 15 posts do blog com `author: "Modify"` — sem autoria humana identificável
- ~~`sameAs` comentado no GlobalSchemas~~ **CORRIGIDO** (Instagram adicionado)
- Nenhuma página de contato pública indexável
- `@type: Person` com `name: "Modify"` nos schemas de artigo ~~**CORRIGIDO**~~

**Problemas altos:**
- Conclusões padronizadas/boilerplate em todos os posts (sinal negativo para QRG)
- Links internos quebrados nos posts do blog (`/estilo/fitness`, `/estilo/praia` não existem)
- H1 da homepage desperdiçado com "MODIFY" em vez de descrição da página

**Oportunidades:**
- Criar autores humanos com bio e credenciais
- Adicionar FAQ estruturado nos posts (oportunidade de Featured Snippet + AI Overview)
- Criar página `/contato` pública
- Adicionar páginas de categoria com conteúdo editorial (leggings, biquínis, etc.)

---

### 3. Schema / Dados Estruturados — 42/100

**Problemas críticos:**
- ~~URL errada no schema do blog (`modify.com.br`)~~ **CORRIGIDO**
- ~~`@type: Organization` em vez de `Store` nas páginas de loja~~ **CORRIGIDO**
- Schemas de blog injetados no `<body>` via `dangerouslySetInnerHTML` (deve ser no `<head>` via Helmet)
- Todos os schemas de produto/loja/blog dependem de JS para existir

**Problemas altos:**
- `logo` como string em vez de `ImageObject` no Organization schema do `index.html`
- `ExploreProductsPage` sem nenhum schema estruturado
- `publisher.logo` ausente nos schemas de Article/BlogPosting ~~**CORRIGIDO**~~
- `offers.seller` ausente no Product schema

**Schemas implementados corretamente:**
- Organization + WebSite com SearchAction (homepage estática)
- Product com Offer, AggregateRating, Brand, BreadcrumbList
- BlogPosting com Article, breadcrumbs

---

### 4. Sitemap — 34/100 → **estimado 65/100 após correções**

**Antes das correções:**
- 31 URLs (blog completamente ausente)
- Páginas de auth desnecessárias (`/login`, `/user/signup`)

**Após correções aplicadas:**
- ~~Blog ausente~~ **CORRIGIDO** — 15 posts adicionados
- ~~`/pricing` ausente~~ **CORRIGIDO**
- ~~`/login` e `/user/signup` no sitemap~~ **REMOVIDOS**
- **48 URLs totais** (era 31)

**Problemas pendentes:**
- URLs de produtos com UUID (sem slug semântico)
- `changefreq` e `priority` ignorados pelo Google (podem ser removidos para simplificar)

---

### 5. Performance / Core Web Vitals — 42-58/100

**Estimativas de CWV (análise estática de código):**

| Métrica | Estimativa | Status | Meta |
|---|---|---|---|
| LCP | 3.2s–5.0s (mobile) | RUIM | ≤ 2.5s |
| INP | 180–320ms | ATENÇÃO | ≤ 200ms |
| CLS | 0.08–0.22 | RISCO | ≤ 0.1 |
| FCP | 1.8s–3.2s | ATENÇÃO | — |
| TTFB | 80–250ms | BOM | < 800ms |

**Problemas críticos:**
- `manualChunks: undefined` no `vite.config.ts` — bundle monolítico (~1MB+) sem code splitting
- Banner hero renderizado via CSS `background-image` — invisível para pre-load scanner do browser
- `manualChunks: undefined` faz com que código de seller/admin carregue para todos os visitantes
- Preload incorreto de fontes (preloadando CSS, não o `.woff2`)

**Correções aplicadas:**
- ~~Cache-Control para assets imutáveis: `3600` → `31536000`~~ **CORRIGIDO**

**Correções pendentes (maior impacto):**
- Habilitar code splitting no Vite
- Converter banner LCP de `background-image` para `<img fetchpriority="high">`
- Hospedar fontes Inter localmente via `@fontsource/inter`

---

### 6. Imagens — 52/100

**Problemas críticos:**
- Banners da homepage como CSS `background-image` — sem alt text, sem preload, invisíveis para SEO
- `StoreCard.tsx` e `ProductCard.tsx` (variante seller) sem `loading="lazy"` ~~**CORRIGIDO** para StoreCard~~
- ~~`cacheControl: '3600'` para assets imutáveis~~ **CORRIGIDO** → `31536000` (1 ano)

**Problemas altos:**
- ~~`image-compressor.ts` não força WebP~~ **CORRIGIDO**
- Nenhum componente usa `srcset`/`sizes` (imagem única para todos os breakpoints)
- Imagens sem `width`/`height` explícitos no HTML (risco de CLS)

**Pontos positivos:**
- `image-compression.ts` (upload principal) já gera WebP com qualidade 85%
- Thumbnails gerados em 3 tamanhos (micro/small/medium)
- `ImageGallery.tsx` com `loading="eager"` na imagem principal e `loading="lazy"` nos thumbnails

---

### 7. Visual / Mobile — 74/100 (desktop), 71/100 (mobile)

**Pontos positivos:**
- Viewport meta tag correta
- Header drawer com suporte a safe-area (iPhone/notch)
- Grid responsivo no blog
- Bottom sheet para categorias

**Problemas:**
- SPA sem SSR — conteúdo above-the-fold depende 100% de JS
- `nav-item` em ≤ 480px usa `font-size: 0.65rem` (~10px) — abaixo do conforto de leitura
- ~~`console.log` de debug em `BlogListPage.tsx` em produção~~ **CORRIGIDO**

---

### 8. GEO (AI Search Readiness) — 48/100

**Pontos positivos:**
- Robots.txt aberto para todos os crawlers de IA (GPTBot, ClaudeBot, PerplexityBot)
- Blog com conteúdo factual e estruturado (tabelas, dados numéricos)
- Schemas JSON-LD implementados

**Problemas:**
- ~~`llms.txt` ausente~~ **CRIADO**
- Links internos nos posts apontam para URLs inválidas (`/estilo/fitness`, `/categoria/praia/biquini`)
- Sem schema `FAQPage` nos posts (oportunidade perdida para AI Overview)
- Autoria fraca (todos os posts assinados por "Modify" sem persona humana)

---

## Resumo das Correções Aplicadas nesta Sessão

| # | Correção | Arquivo(s) | Impacto |
|---|---|---|---|
| 1 | URL do blog corrigida (`modify.com.br` → `www.modifybr.com.br`) | `use-blog-meta.ts`, `BlogListPage.tsx`, `BlogPostPage.tsx` | Crítico |
| 2 | Schema blog: `Article` → `BlogPosting`, `Person` → `Organization` | `BlogPostPage.tsx`, `BlogListPage.tsx` | Alto |
| 3 | `publisher.logo` e `inLanguage` adicionados aos schemas do blog | `BlogPostPage.tsx`, `BlogListPage.tsx` | Alto |
| 4 | `@type: Organization` → `@type: Store` nas páginas de loja | `StructuredData.tsx` | Alto |
| 5 | `og:locale: pt_BR` adicionado em todas as páginas | `PageHelmet.tsx` | Médio |
| 6 | `sameAs` com Instagram ativado no GlobalSchemas | `GlobalSchemas.tsx` | Alto |
| 7 | Blog (15 posts) + `/pricing` adicionados ao sitemap | `generate-sitemap.js` | Crítico |
| 8 | Páginas de auth removidas do sitemap | `generate-sitemap.js` | Médio |
| 9 | `fetchBlogPosts()` adicionado ao script do sitemap | `generate-sitemap.js` | Crítico |
| 10 | Sitemap regenerado: 31 → 48 URLs | `public/sitemap.xml` | Crítico |
| 11 | Headers de segurança: HSTS + Referrer-Policy + Permissions-Policy | `public/vercel.json` | Alto |
| 12 | Cache-Control para assets estáticos: `max-age=31536000, immutable` | `public/vercel.json` | Médio |
| 13 | Lazy loading + alt text melhorado no StoreCard | `StoreCard.tsx` | Médio |
| 14 | Lazy loading em todas as imagens de loja na ExploreStoresPage | `ExploreStoresPage.tsx` | Médio |
| 15 | Cache das imagens no upload: `3600` → `31536000` | `use-image-upload.ts` | Médio |
| 16 | `image-compressor.ts` agora força conversão para WebP | `image-compressor.ts` | Médio |
| 17 | `console.log` de debug removido do `BlogListPage.tsx` | `BlogListPage.tsx` | Baixo |
| 18 | `llms.txt` criado com conteúdo completo | `public/llms.txt` | Alto |

---

## Próximos Passos (Não Implementados)

### Prioridade 1 — Alto ROI, baixo esforço

1. **Adicionar `noIndex` em rotas protegidas** — rotas de seller e user atrás de autenticação devem ter `noIndex: true` para evitar soft 404s no Google Search Console
2. **Corrigir links internos quebrados nos posts** — substituir `/estilo/fitness` por `/explore/products?tags=fitness`, etc.
3. **Remover schemas duplicados do MarketplacePage** — `GlobalSchemas` já injeta Organization + WebSite globalmente; MarketplacePage não precisa reinjetar
4. **Adicionar `og:locale`** ao `index.html` estático (não apenas via Helmet)

### Prioridade 2 — Alto ROI, esforço médio

5. **Criar autores humanos identificáveis** — criar pelo menos 1-2 personas de autor com bio e foto para os 15 posts
6. **Criar página `/contato` pública** — E-E-A-T crítico para marketplace
7. **Habilitar code splitting no Vite** — remover `manualChunks: undefined` e configurar chunks por domínio (seller, admin, marketplace)
8. **Converter banner LCP de `background-image` para `<img fetchpriority="high">`** — reduz LCP em 1-2 segundos
9. **Adicionar `width`/`height` nas imagens de produto** — previne CLS

### Prioridade 3 — Impacto médio, esforço médio

10. **Adicionar schema `FAQPage`** nos posts que têm estrutura de perguntas e respostas
11. **Popular campo `slug`** na tabela `products` para URLs semânticas (`/product/legging-preta-fitness`)
12. **Hospedar fontes Inter localmente** via `@fontsource/inter` para eliminar dependência de CDN externo
13. **Criar página de categoria com conteúdo editorial** (ex: `/categorias/leggings`, `/categorias/biquinis`)

### Prioridade 4 — Longo prazo

14. **SSR ou pre-rendering** — maior ganho de SEO técnico possível. Opções: Vite SSR, Astro, migração gradual para Next.js
15. **`srcset`/`sizes` nas imagens** — aproveitar thumbnails já gerados para responsividade
16. **Sitemap index** para escalar para milhares de produtos/lojas
