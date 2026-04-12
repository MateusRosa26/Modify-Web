# 🔍 Guia de Validação SEO - Modify

**Data:** 05/02/2026  
**Status:** Fase 5 - Implementação Completa

---

## ✅ Checklist de Validação

### 1. Meta Tags (Todas as Páginas)

Para cada página principal, verificar no **View Source** ou **DevTools > Elements**:

- [ ] `<title>` presente e único (50-60 caracteres)
- [ ] `<meta name="description">` presente (150-160 caracteres)
- [ ] `<meta name="keywords">` presente (opcional, mas recomendado)
- [ ] `<link rel="canonical">` presente e correto
- [ ] **Open Graph tags** (`og:title`, `og:description`, `og:image`, `og:url`)
- [ ] **Twitter Card tags** (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`)

**Páginas principais:**
- `/` - Home/Marketplace
- `/explore/products` - Explore Products
- `/explore/stores` - Explore Stores
- `/product/:slug` - Product Details (dinâmico)
- `/store/:id` - Store Page (dinâmico)
- `/pricing` - Pricing
- `/sobre` - HomePage (About)
- `/login` - Login
- `/user/signup` - User Signup
- `/seller/signup` - Seller Signup

---

### 2. Dados Estruturados (JSON-LD)

Use o **[Google Rich Results Test](https://search.google.com/test/rich-results)** para validar:

#### Home/Marketplace (`/`)
- [ ] **Organization** schema presente
- [ ] **WebSite** schema presente com `potentialAction` (SearchAction para Sitelinks Search Box)
- [ ] Sem erros ou warnings

**URL para testar:** `https://modify.com.br/`

#### Product Details (`/product/:slug`)
- [ ] **Product** schema presente com:
  - [ ] `name`, `description`, `image`
  - [ ] `brand` (LocalBusiness)
  - [ ] `offers` (price, currency, availability)
  - [ ] `aggregateRating` (se houver avaliações)
- [ ] Sem erros (warnings de missing fields são OK se não tiverem dados)

**Exemplo URL:** `https://modify.com.br/product/camiseta-example`

#### Store Page (`/store/:id`)
- [ ] **LocalBusiness** ou **Organization** schema presente com:
  - [ ] `name`, `description`, `image`, `url`
  - [ ] `aggregateRating` (se houver avaliações)
- [ ] Sem erros

**Exemplo URL:** `https://modify.com.br/store/123`

---

### 3. Sitemap

- [ ] **Sitemap acessível** em `https://modify.com.br/sitemap.xml`
- [ ] **XML válido** (sem erros de parsing)
- [ ] **URLs corretas:**
  - [ ] 12 páginas estáticas (home, marketplace, explore, sobre, pricing, login, signups)
  - [ ] Produtos publicados (atualmente ~8)
  - [ ] Lojas ativas (atualmente ~3)
- [ ] **Total esperado:** 20-30 URLs (depende do número de produtos/lojas)

**Ferramentas:**
- [XML Sitemap Validator](https://www.xml-sitemaps.com/validate-xml-sitemap.html)
- Google Search Console > Sitemaps

---

### 4. robots.txt

- [ ] **Acessível** em `https://modify.com.br/robots.txt`
- [ ] **Permite crawling** (`Allow: /`)
- [ ] **Bloqueia páginas internas** (`Disallow: /admin/`, `/api/`, `/dashboard/`)
- [ ] **Referência ao sitemap** (`Sitemap: https://modify.com.br/sitemap.xml`)

---

### 5. Performance (Core Web Vitals)

Use **[PageSpeed Insights](https://pagespeed.web.dev/)** ou **[GTmetrix](https://gtmetrix.com/)** para testar:

**Métricas alvo:**
- **LCP (Largest Contentful Paint):** < 2.5s (bom)
- **INP (Interaction to Next Paint):** < 200ms (bom)
- **CLS (Cumulative Layout Shift):** < 0.1 (bom)

**Otimizações prioritárias se métricas ruins:**
1. **Imagens:**
   - Converter para WebP/AVIF
   - Adicionar `loading="lazy"` para imagens abaixo da dobra
   - Usar `srcset` e `sizes` para responsividade
   - Adicionar `width` e `height` explícitos (evita CLS)

2. **Fontes:**
   - `<link rel="preconnect">` para Google Fonts
   - `<link rel="preload">` para fontes críticas
   - `font-display: swap` no CSS

3. **JavaScript:**
   - Code splitting (já implementado com React.lazy?)
   - Lazy load de componentes pesados

---

### 6. Indexação (Google Search Console)

**Após submeter sitemap no GSC:**

- [ ] **Verificar cobertura** (Coverage Report)
  - Meta: 80%+ de páginas indexadas após 2-4 semanas
  - Investigar erros ("Discovered - currently not indexed", "Crawled - currently not indexed")

- [ ] **Verificar Core Web Vitals**
  - Meta: 80%+ de URLs em "Good" (verde)

- [ ] **Verificar Rich Results**
  - Product snippets aparecem para páginas de produto?
  - Organization snippet aparece na busca por "Modify"?

- [ ] **Testar busca manual:**
  - `site:modify.com.br` (deve retornar páginas indexadas)
  - `site:modify.com.br /product/` (verificar produtos indexados)

---

### 7. Semântica e Acessibilidade

**Verificar estrutura HTML:**

- [ ] **H1 único por página** (palavra-chave principal)
- [ ] **Hierarquia H1 > H2 > H3** respeitada (sem pulos)
- [ ] **Alt text** em todas as imagens de produto
- [ ] **Landmarks HTML5** (`<header>`, `<nav>`, `<main>`, `<footer>`, `<article>`)

**Ferramentas:**
- [WAVE Web Accessibility Evaluation Tool](https://wave.webaim.org/)
- DevTools > Lighthouse > Accessibility

---

### 8. Mobile-Friendly

- [ ] **Mobile-Friendly Test:** [Google Mobile-Friendly Test](https://search.google.com/test/mobile-friendly)
- [ ] **Meta viewport:** `<meta name="viewport" content="width=device-width, initial-scale=1.0">`
- [ ] **Responsive design:** Testar em diferentes tamanhos de tela (DevTools > Toggle device toolbar)
- [ ] **Touch targets:** Botões e links > 48x48px

---

## 🛠️ Ferramentas Úteis

### Validação de SEO
- **[Google Rich Results Test](https://search.google.com/test/rich-results)** - Validar JSON-LD
- **[Schema.org Validator](https://validator.schema.org/)** - Validar schemas
- **[Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/)** - Testar OG tags
- **[Twitter Card Validator](https://cards-dev.twitter.com/validator)** - Testar Twitter Cards
- **[Google Mobile-Friendly Test](https://search.google.com/test/mobile-friendly)** - Testar responsividade

### Performance
- **[PageSpeed Insights](https://pagespeed.web.dev/)** - Core Web Vitals
- **[GTmetrix](https://gtmetrix.com/)** - Performance detalhado
- **[WebPageTest](https://www.webpagetest.org/)** - Waterfall e filmstrip

### Monitoramento
- **[Google Search Console](https://search.google.com/search-console)** - Indexação e cobertura
- **[Google Analytics (GA4)](https://analytics.google.com/)** - Tráfego orgânico
- **[Ahrefs](https://ahrefs.com/)** ou **[SEMrush](https://www.semrush.com/)** - Keywords e backlinks (pago)

---

## 📝 Checklist Pós-Deploy

Após fazer deploy da versão com SEO completo:

1. **Dia 0-1:**
   - [ ] Submeter sitemap no Google Search Console
   - [ ] Verificar `robots.txt` acessível
   - [ ] Testar Rich Results Test para 3-5 páginas principais
   - [ ] Verificar PageSpeed Insights (desktop + mobile)

2. **Semana 1:**
   - [ ] Verificar indexação de páginas principais (`site:modify.com.br`)
   - [ ] Monitorar Coverage Report no GSC (esperar primeiras 10-20 páginas)

3. **Semana 2-4:**
   - [ ] Verificar se produtos estão aparecendo em rich results
   - [ ] Monitorar tráfego orgânico no GA4
   - [ ] Analisar queries no GSC (Performance Report)

4. **Mês 2-3:**
   - [ ] Otimizar páginas com baixo CTR (Click-Through Rate)
   - [ ] Criar conteúdo para keywords com alto potencial
   - [ ] Iniciar link building (parcerias, imprensa)

---

## 🚨 Problemas Comuns e Soluções

### Produtos não indexam
**Causa:** Google pode considerar "thin content" (pouco texto) ou duplicado.  
**Solução:**
- Adicionar descrições únicas de 150-300 palavras por produto
- Adicionar reviews/avaliações
- Enriquecer com "Materiais", "Guia de Medidas", "Cuidados"

### Páginas descobertas mas não indexadas
**Causa:** Google priorizou outras páginas ou detectou baixa qualidade.  
**Solução:**
- Aumentar internal linking (linkar produtos relacionados, categorias)
- Melhorar Core Web Vitals
- Adicionar mais conteúdo textual

### Rich results não aparecem
**Causa:** Schema válido mas Google pode levar semanas para processar.  
**Solução:**
- Verificar no Rich Results Test se está 100% válido
- Aguardar 2-4 semanas
- Solicitar re-crawl no GSC (URL Inspection Tool)

### Performance ruim (LCP > 4s)
**Causa:** Imagens grandes, fontes lentas, JavaScript pesado.  
**Solução:**
- Otimizar imagens (WebP, compressão, CDN)
- Lazy load de componentes
- Preconnect/preload de recursos críticos

---

## 🎯 Meta de SEO 100% Atingida

**Critérios para "SEO 100% otimizado":**

- ✅ **Meta tags dinâmicos** em todas as páginas
- ✅ **JSON-LD** (Product, Organization, WebSite, LocalBusiness) implementado
- ✅ **Sitemap dinâmico** gerando URLs de produtos/lojas automaticamente
- ✅ **robots.txt** configurado corretamente
- ⏳ **Core Web Vitals** em "Good" (>80% de URLs) - *Validar pós-deploy*
- ⏳ **80%+ de indexação** no GSC após 60 dias - *Monitorar*
- ⏳ **Rich results** para produtos aparecem na SERP - *Monitorar*

**Status atual:** **Implementação técnica 100% completa!** ✅  
Agora é monitorar, iterar e otimizar com base em dados reais.

---

**Última atualização:** 05/02/2026  
**Próxima revisão:** Após 30 dias de monitoramento no GSC
