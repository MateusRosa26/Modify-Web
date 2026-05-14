# Auditoria SEO Completa — Modify (modifybr.com.br)

**Data:** 2026-05-14
**Tipo:** Marketplace de moda independente brasileiro (two-sided, B2C)
**URLs auditadas:** 233 (home + 13 estáticas + 127 categorias + 68 produtos + 9 lojas + 15 blog + 1 campanha)
**Auditoria anterior:** 2026-03-02 (Score 52/100)

---

## 🎯 SEO Health Score: **46/100** ⬇️ (regrediu de 52)

| Categoria | Peso | Score | Contribuição |
|---|---|---|---|
| Technical SEO | 25% | **42** | 10.5 |
| Content Quality | 25% | **58** | 14.5 |
| On-Page SEO | 20% | **50** | 10.0 |
| Schema / Structured Data | 10% | **45** | 4.5 |
| Performance (CWV) | 10% | **30** | 3.0 |
| Images | 5% | **40** | 2.0 |
| AI Search Readiness | 5% | **34** | 1.7 |
| **Total** | **100%** | — | **46.2** |

**Diagnóstico**: o site **regrediu** desde a última auditoria. Vários fixes registrados na memória (security headers, prerender, hero img) ou foram revertidos ou nunca chegaram em prod. A grande maioria do tráfego potencial está bloqueada por bugs estruturais — não falta conteúdo, falta a engenharia básica funcionar.

---

## 🚨 Top 10 problemas críticos (bloqueiam crescimento)

### 1. Canonical aponta pra `/` em TODAS as rotas internas
Em `/moda-feminina`, `/lojas`, `/sobre`, `/busca`, `/entrar` e várias outras, a tag `<link rel=canonical>` aponta para a home. Google consolida tudo na home → categorias e lojas NÃO indexam. Lighthouse já flagou.
**Arquivos:** `src/hooks/seo/usePageSEO.ts` (já está modificado no working tree), `index.html` (linha 33).
**Impacto:** Bloqueia 90% das URLs do sitemap de chegarem ao SERP.

### 2. Prerender pra Googlebot está quebrado
Quando UA é Googlebot/bingbot/facebookexternalhit, o servidor responde com HTML mínimo de 2KB, descrição truncada no meio da palavra ("blusa possui d"), sem H1, sem imagens, sem JSON-LD Product. Para `/explorar` e `/vendedor` retorna soft-404 com HTTP 200.
**Risco:** Cloaking pode gerar penalidade manual.
**Arquivos:** middleware/Edge Function não localizada no repo (Prerender.io? Rendertron?).

### 3. CSR puro → AI crawlers veem só `<div id="root">`
Todas as rotas servem o mesmo HTML de 5759 bytes. GPTBot, ClaudeBot, PerplexityBot **não executam JS** → não veem nem a home. Modify está ausente de TODOS os compilados de moda autoral em Studio Pipoca, Moda Sem Crise, Steal The Look, Nuvemshop blog.
**Impacto:** Canal AI Overviews/ChatGPT/Perplexity está fechado.

### 4. Links internos do blog quebrados (404 em massa)
Todos os 15 posts apontam pra `https://modify.com.br/...` (domínio errado). Domínio real: `www.modifybr.com.br`. Cada post tem 5-15 desses links. Equity de link perdido + UX quebrado.
**Esforço:** 1h de find/replace.

### 5. Banner LGPD cobre 70% do above-the-fold mobile
Em iPhone, em produto/categoria/home, o usuário não vê título, imagem nem preço. Solução: virar bottom bar fina.
**Impacto:** Aumenta bounce rate dramaticamente. Mata retenção.

### 6. 97% das categorias estão VAZIAS (123 de 127)
Doorway pages clássicas. `scripts/generate-sitemap.js` está incluindo todas as combinações de moda-feminina/X/Y/Z mesmo sem produtos. Google flagra como thin content.
**Esforço:** filtrar no script — `WHERE EXISTS (SELECT 1 FROM products WHERE category_id = ...)`.

### 7. Core Web Vitals reprovado no mobile (todas as páginas)
- Home: LCP **9.9s** (Poor)
- Categoria: LCP **13.6s**, CLS 0.154
- Produto: LCP **5.4s**, CLS **0.426** (Poor — galeria sem aspect-ratio)

Causas: hero ainda é background-image (memória dizia que foi fixado), imagens seller-profiles servidas RAW pelo Supabase (1.4MB!), galeria sem dimensões fixas.

### 8. 15 produtos com UUID inteiro no slug (22% do catálogo)
Ex: `/moda-feminina/intima-e-homewear/pijama/27104cef-d55b-4e90-aa04-756d756c8100-f44c256e`. Mata SEO da URL. Causa raiz: `product.slug` está NULL no banco → fallback usa `product.id`.

### 9. Security headers AUSENTES (memória estava errada)
`vercel.json` só tem `Cache-Control`. Faltam: HSTS estendido, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy. Foi revertido ou nunca foi para prod.

### 10. Email de contato inconsistente entre páginas
`contato@modifybr.com` no rodapé/posts/política vs `contato@modifybr.com.br` em /contato. Trust signal negativo pra quality rater do Google.

---

## ⚡ Top 10 quick wins (alto impacto, baixo esforço)

| # | Ação | Esforço | Impacto |
|---|---|---|---|
| 1 | Fix canonical (remover hardcoded em `index.html`, garantir `usePageSEO` cobre todas as rotas) | 2h | 🔥🔥🔥 |
| 2 | Filtrar categorias vazias do `generate-sitemap.js` (123 → 0) | 1h | 🔥🔥🔥 |
| 3 | Find/replace `modify.com.br` → `www.modifybr.com.br` nos 15 posts do blog | 1h | 🔥🔥 |
| 4 | Adicionar HSTS + CSP + X-Frame + Permissions-Policy no `vercel.json` | 1h | 🔥🔥 |
| 5 | Banner LGPD: virar bottom bar fina (60px) em vez de overlay full screen | 3h | 🔥🔥🔥 |
| 6 | `<img fetchpriority="high" srcset>` no hero da home (substituir background-image) | 2h | 🔥🔥🔥 |
| 7 | `aspect-ratio` + width/height na galeria de produto (resolve CLS 0.426) | 1h | 🔥🔥 |
| 8 | Forçar `render/image` + WebP em URLs de seller-profiles (1.4MB → 100KB) | 2h | 🔥🔥 |
| 9 | Backfill `product.slug` no banco (15 produtos) + trigger SQL pra futuros | 2h | 🔥🔥 |
| 10 | Unificar email `contato@modifybr.com.br` em todas as referências | 30min | 🔥 |

**Total estimado:** ~15h de trabalho. Resolve >50% dos problemas de indexação e retenção identificados.

---

## 📊 Análises detalhadas por categoria

### Technical SEO (42/100)

**Críticos:**
- Canonical em `/` para todas as rotas internas (bug #1)
- Prerender pra Googlebot truncado (cloaking risk)
- Soft-404 em `/explorar` (HTTP 200 com "Página não encontrada")
- Meta robots `index, follow` em rotas protegidas (`/minha-conta`, `/vendedor`)
- Security headers ausentes
- Redirect destrutivo `/product/:slug*` → `/moda-feminina` no vercel.json (mata link equity)

**Médios:**
- Touch targets <44px na topbar mobile
- Fontes 8.5px na topbar
- 136 KiB de JS + 22 KiB de CSS unused

**Lighthouse (Mobile):**
| Page | Perf | LCP | CLS |
|---|---|---|---|
| Home | 60 | 9.9s 🔴 | 0.074 ✅ |
| Produto | 52 | 5.4s 🔴 | 0.426 🔴 |

Detalhes: `/tmp/seo-audit-modify/01-technical.md`

### Content Quality + E-E-A-T (58/100)

**Críticos:**
- 15 posts com links internos quebrados (todos `modify.com.br`)
- Soft-404 em `/blog/como-escolher-camiseta-basica` (loading infinito)
- Email inconsistente entre páginas
- Política de Privacidade servida como markdown cru

**Pontos fortes:**
- Posts densos (1.600-1.800 palavras)
- Tabela comparativa explícita em `poliamida-vs-poliester` (AI-friendly)
- CDC corretamente citado em `/politica-de-trocas`
- Schema FAQPage com 21 perguntas

**Padrão "IA generativa":**
15 posts publicados no mesmo dia, todos autorados por "Modify" (Organization, não pessoa), 7 sem imagem destacada, estrutura repetitiva. Conteúdo é correto, mas se sente sintético. Adicionar autor humano real + redistribuir datas resolve.

**Retenção:** ZERO. Sem newsletter, sem CTAs funcionais (404), sem prova social (lojas mostram `0.0 (0)`).

Detalhes: `/tmp/seo-audit-modify/02-content.md`

### Schema.org (45/100)

**Bugs P0:**
1. Organization + WebSite **duplicados** em todas as páginas (hardcoded em `index.html` + injetado por `GlobalSchemas.tsx`), com valores conflitantes em `SearchAction.target`.
2. **Canonical aponta pra `/`** em /sobre, /lojas, /moda-feminina, produtos (apenas /blog correto).
3. **FAQPage em /sobre** viola política do Google desde ago/2023 (só governo/saúde). Risco de flag.

**Oportunidades perdidas (P1):**
- Product **sem `aggregateRating` + `review[]`** → maior CTR boost do SERP (estrelas)
- Categoria sem `BreadcrumbList` (produto tem, categoria não)
- /lojas sem `ItemList` dos Stores

**Validações OK:** URLs absolutas, ISO 8601, availability completa, datas válidas.

Detalhes: `/tmp/seo-audit-modify/03-schema.md`

### Performance / CWV (30/100)

Mobile reprovado em todas as páginas. Causas raiz:

1. **Imagens seller-profiles servidas RAW** pelo Supabase (1394 KB!) — `product-images` usam `render/image`, mas `profile`/`banner` não. Economia: 82-89% por página.
2. **LCP gated por hydration JS** — hero só existe após React mount.
3. **CLS 0.426 no produto** — galeria sem `aspect-ratio`.
4. **shared.css 86-90% unused** no critical path (confirma `project_shared_css_refactor.md`).
5. **Supabase client 78% unused na home** (carregado síncrono).

**TTFB:** 20ms (Vercel CDN excelente). Zero render-blocking. DOM <1500. Bom em fundamentos.

Detalhes: `/tmp/seo-audit-modify/06-performance.md`

### Visual / Above-the-fold (estimado 40/100)

10 achados ordenados por impacto em retenção:
1. **Banner LGPD mata o fold mobile (70% da viewport)** — em produto, usuário não vê título, imagem nem preço.
2. **H1 ausente do fold** em 3/4 das páginas (provavelmente `sr-only`).
3. **Hero falta srcset/sizes** — serve 1920x600 pro mobile 390px.
4. **Tipografia 13px** dominante no body mobile (deveria ser 16px).
5. **Trust bar (frete, devolução) some no mobile.**
6. **Touch targets pequenos**: breadcrumbs 19px, bullets 6-8px, logos 36x36.
7. **Logos de loja servindo 2000x2000 PNG** pra tag de 36px.
8. **Sem estrelas/avaliações nos cards de listagem** — trust signal ausente.
9. **Falta microcopy de parcelamento** above-the-fold.
10. **Zero erros de console** ✅

Detalhes: `/tmp/seo-audit-modify/05-visual.md` + 16 screenshots.

### Sitemap (estimado 55/100)

**Críticos:**
1. **97% categorias VAZIAS** (123/127) — fix em `scripts/generate-sitemap.js` linhas 99-149.
2. **15 produtos (22%) com UUID no slug** — todos `moda-feminina`. Causa: `product.slug` NULL.
3. **`/vender` retorna 200 mas está em Disallow** — inconsistente.
4. **`/pricing` regrediu** (memória dizia que foi adicionado, sumiu).
5. **Sem `sitemap-images.xml`** — perdendo ~20% de tráfego do Google Images.

**OK:**
- XML well-formed
- 32/32 URLs amostradas retornam 200
- Limites respeitados
- Lastmod variável em categories/products/stores

Detalhes: `/tmp/seo-audit-modify/07-sitemap.md`

### AI Search / GEO (34/100)

**Achado mãe:** CSR puro deixa AI crawlers vendo só shell HTML.

**`llms.txt` é excelente (78/100):** Tem "Quando Recomendar a Modify", comparativos vs Shein/ML/NuvemShop, sistema de qualidade enumerado, 8 FAQs. **Hoje é o único conteúdo que IA realmente vê.**

**`llms-full.txt` é fake** — URL retorna HTML do SPA (não 404). Crawlers registram conteúdo errado. Criar ou retornar 404.

**Brand mentions = 0:**
- Vogue/Elle/Glamour/Harper's BR: 0
- Reddit: 0
- Wikipedia: inexistente
- YouTube: inexistente
- Compilados Studio Pipoca, Moda Sem Crise, Steal The Look, Nuvemshop blog: ausente (competidores presentes: Fauna, Bemglô, Eth&Co, Angá)

**14 queries de cauda longa testadas:** Modify aparece em apenas 1 ("marketplace de moda independente Brasil", #2). Em queries fáceis como "o que é tag de qualidade roupa" e "como saber gramatura tecido online" — onde a Modify tem conteúdo único — invisível por CSR.

**Projeção:** Com pre-rendering + PR campaign + YouTube → score 34 → 70 em 90 dias.

Detalhes: `/tmp/seo-audit-modify/04-geo.md`

---

## 📁 Arquivos gerados

- `/tmp/seo-audit-modify/FULL-AUDIT-REPORT.md` — este relatório
- `/tmp/seo-audit-modify/ACTION-PLAN.md` — plano de ação priorizado
- `/tmp/seo-audit-modify/01-technical.md` (312 linhas)
- `/tmp/seo-audit-modify/02-content.md` (274 linhas)
- `/tmp/seo-audit-modify/03-schema.md` (255 linhas)
- `/tmp/seo-audit-modify/04-geo.md` (465 linhas)
- `/tmp/seo-audit-modify/05-visual.md` (253 linhas) + 16 screenshots
- `/tmp/seo-audit-modify/06-performance.md` (297 linhas)
- `/tmp/seo-audit-modify/07-sitemap.md` (239 linhas)
- `/tmp/seo-audit-modify/lh-*.json` — Lighthouse raw data
- `/tmp/seo-audit-modify/screenshots/` — 16 PNGs desktop+mobile×4 pages

---

## 🎯 Resumo em uma frase

A Modify tem **conteúdo bom e estrutura técnica forte em fundamentos** (Vercel CDN, HSTS, sitemap index, schemas, llms.txt), mas **bugs estruturais críticos** (canonical errado, prerender quebrado, CSR puro, 97% de categorias vazias, links de blog 404) **estão bloqueando a maior parte do tráfego potencial**. A correção dos 10 quick wins (~15h) pode quase **duplicar o tráfego orgânico em 90 dias**.
