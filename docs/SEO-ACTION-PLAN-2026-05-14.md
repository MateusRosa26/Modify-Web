# Plano de Ação SEO — Modify

**Data:** 2026-05-14 | **Score atual:** 46/100 | **Meta 90 dias:** 75/100

---

## 🔴 CRÍTICO — Esta semana (bloqueia indexação)

### 1. Fix canonical em todas as rotas (2h)
**Arquivos:**
- `index.html` linha 33 — remover `<link rel="canonical" href="https://www.modifybr.com.br/" />` hardcoded
- `src/hooks/seo/usePageSEO.ts` — já modificado no working tree, validar lógica
- `src/components/seo/PageHelmet.tsx` — garantir que `usePageSEO` propague canonical correto

**Validação:** `curl -s URL | grep canonical` → deve refletir URL atual.

### 2. Investigar e corrigir prerender pra Googlebot (4h)
- Localizar middleware/serviço (Prerender.io? Edge Function? Rendertron?)
- Verificar por que descrição truncada no meio da palavra
- Fix soft-404 em `/explorar` (deve retornar 404 real, não 200)
- Teste: `curl -A "Googlebot" URL` → comparar com Chrome

### 3. Adicionar security headers em vercel.json (1h)
```json
{
  "headers": [{
    "source": "/(.*)",
    "headers": [
      { "key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains; preload" },
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "X-Frame-Options", "value": "SAMEORIGIN" },
      { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
      { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
    ]
  }]
}
```

### 4. Filtrar categorias vazias do sitemap (1h)
**Arquivo:** `scripts/generate-sitemap.js` linhas 99-149
- Query atual gera todas as combinações categoria/sub/sub3
- Adicionar JOIN ou EXISTS check com tabela `products` (where status = 'active')
- De 127 categorias → ~10-15 reais

### 5. Fix links quebrados no blog (1h)
**Arquivo:** todos em `public/blog/*.md` (15 posts)
- Find/replace `modify.com.br` → `www.modifybr.com.br`
- Validar com `grep -r "modify.com.br" public/blog/`

### 6. Remover Organization+WebSite duplicado em index.html (15min)
**Arquivo:** `index.html` linhas 36-41
- `GlobalSchemas.tsx` já injeta — remover do shell

### 7. Remover FAQPage de /sobre (15min)
- Manter HTML, remover JSON-LD `@type: FAQPage`
- Google só permite em sites de governo/saúde desde 2023

### 8. Unificar email de contato (30min)
- `contato@modifybr.com.br` em todo o site
- Validar: rodapé, posts blog, política, /contato

**Total CRÍTICO: ~10h. Resolve indexação básica.**

---

## 🟠 ALTO — Próximas 2 semanas (impacto em tráfego e retenção)

### 9. Banner LGPD → bottom bar fina (3h)
- Trocar overlay full-screen por barra 60px no rodapé
- Não bloquear above-the-fold mobile
- Manter botões "Aceitar" e "Configurar" acessíveis

### 10. LCP da home: hero como `<img>` com fetchpriority (2h)
- Substituir background-image CSS por `<img src srcset sizes width height fetchpriority="high">`
- Preload no head
- Target: LCP <2.5s mobile

### 11. CLS no produto: aspect-ratio na galeria (1h)
- `aspect-ratio: 3/4` + width/height explícitos no wrapper
- Reservar espaço pro bloco de frete antes do carregamento

### 12. Imagens seller-profiles: forçar render/image + WebP (2h)
- `src/utils/image-*.ts` — adicionar transform na URL do Supabase
- 1394 KB → ~120 KB por imagem
- Validar: lojas, vendedores, banners

### 13. Backfill product.slug + trigger (3h)
- Query SQL: gerar slug humano dos 15 produtos com UUID
- Função trigger `BEFORE INSERT` que gera slug se NULL
- Pode rodar via Supabase Management API ou edge function

### 14. noindex em rotas protegidas (1h)
- `/minha-conta/*`, `/vendedor/*`, `/admin/*`, `/finalizar-compra`, `/pedido/*`
- `<meta name="robots" content="noindex, nofollow">` via PageHelmet
- Ou expandir Disallow no robots.txt (já tem alguns)

### 15. Product schema: aggregateRating + review[] (4h)
- Adicionar review system no banco (se já existe, expor no schema)
- Mesmo com 1-2 reviews por produto, estrelas aparecem no SERP
- CTR +20-30% comprovado em e-commerce

### 16. BreadcrumbList em categorias (1h)
- `src/pages/category/*` — adicionar JSON-LD
- Aparece no SERP como "Modify > Moda Feminina > Pijama"

### 17. Pre-rendering das rotas-chave (8h) 🔥
- Instalar `vite-plugin-prerender` ou `react-snap`
- Pre-renderizar: home, /sobre, /lojas, /blog, /faq, /moda-feminina, /moda-masculina
- AI crawlers (GPTBot, ClaudeBot) passam a ver conteúdo
- Resolve 70% do problema GEO

### 18. Newsletter signup (4h)
- Footer + popup discreto após 30s ou exit-intent
- Bridge com Resend/Brevo/Mailchimp
- Trigger de retenção #1 do site

### 19. llms-full.txt real (3h)
- URL hoje retorna HTML do SPA — criar arquivo real em `public/llms-full.txt`
- Conteúdo: FAQ expandida + glossário de tecidos + dados quantitativos
- Crawlers de IA registram corretamente

### 20. Touch targets mobile + tipografia 16px (3h)
- Breadcrumbs, bullets, logos: mínimo 44x44px
- Body mobile: 13px → 16px
- WCAG AA compliance + UX

**Total ALTO: ~35h. Score esperado: 60/100.**

---

## 🟡 MÉDIO — Próximo mês

### 21. Sitemap-images.xml (4h)
- Estender `generate-sitemap.js` com namespace `image:image`
- Inclui imagens principais de produtos + lojas
- Tráfego Google Images = 15-25% adicional

### 22. Conteúdo SEO programático: páginas de marca (8h)
- Cada loja vira landing rica: /marca/[slug]
- Schema Store + ItemList dos produtos
- Conteúdo único: história, sobre, produtos featured

### 23. Blog: autor humano identificado (4h)
- Substituir "Modify" Organization por "Mateus" Person com bio
- Adicionar foto, credenciais, links sociais
- Redistribuir datas dos posts (não todos em 2026-02-05)

### 24. Página /contato pública e indexável (3h)
- Schema ContactPoint
- Formulário funcional
- Hoje provavelmente é só mailto

### 25. Reviews ratings nos cards de listagem (4h)
- Mostrar estrelas e contagem nos cards de produto + loja
- Trust signal forte que aumenta CTR

### 26. Page speed: shared.css refactor (8h)
- Documentado em memory `project_shared_css_refactor.md`
- Splitar por chunk (admin, seller, wizard, public)
- ~100KB removido do mobile home

### 27. Comparativos e tabelas em mais posts do blog (6h)
- AI gosta de tabelas (passage-level citability)
- Expandir formato `poliamida-vs-poliester` pra outros materiais

### 28. Páginas hub temáticas (8h)
- /moda-praia-brasileira, /moda-fitness-brasileira, /alternativas-shein
- Cada hub: 800+ palavras + lista curada de produtos + comparativos
- Atinge as queries identificadas pelo agente GEO

### 29. Schema upgrade: OnlineStore em vez de Organization (1h)
- Mais específico, melhora classificação

### 30. Hreflang: confirmar pt-BR only (30min)
- Site é só Brasil — adicionar `<link rel="alternate" hreflang="pt-br">` e `x-default`

**Total MÉDIO: ~45h. Score esperado: 70/100.**

---

## 🟢 BAIXO — Backlog

### 31. PR campaign em 8-10 veículos de moda BR (externo, 4 semanas)
- Vogue, Elle, Glamour, Glamurama, Harper's Bazaar
- Pitch: "Dados originais sobre transparência na moda BR + guia curado"
- Alvo: 3-5 menções com link

### 32. Reddit + Wikipedia entry (externo, 2 semanas)
- r/moda_brasil, r/desabafos: comentários úteis sem spam
- Wikipedia: criar página da Modify se atingir notoriedade

### 33. Canal YouTube com os 15 posts do blog (8h/vídeo × 15)
- Correlação 0.737 com rankings de IA generativa
- Transcrição auto-incluída como SEO bonus

### 34. Sitemap submetido em GSC + Bing Webmaster (1h)
- Confirmar submissão e monitorar coverage

### 35. Glossário de tecidos (página dedicada)
- /glossario com 50+ termos
- AI citation magnet

### 36. Glossário visual de medidas
- Como medir busto, cintura, quadril
- Vídeo curto + diagramas

### 37. Avaliações verificadas (sistema)
- Pós-compra: trigger de review request
- Carrega `aggregateRating` no Product schema

### 38. Conteúdo gerado por vendedores (UGC)
- Cada loja pode contar sua história
- Multiplica conteúdo único sem custo de redação

### 39. Páginas de comparação (vs Shein, vs ML, vs NuvemShop)
- Comparativos honestos com tabela
- Skill `seo-competitor-pages` disponível pra gerar

### 40. Snippets de FAQ na home
- "Como funciona a Modify?", "É seguro comprar?", "Quanto custa vender?"
- Não como JSON-LD FAQPage (proibido) mas como HTML rico

---

## 📈 Projeção realista (90 dias)

| Milestone | Score | Ações concluídas | Ganho esperado tráfego orgânico |
|---|---|---|---|
| Hoje | 46 | — | baseline |
| Sprint 1 (2 sem) | 58 | Crítico (#1-8) | +25% (indexação destravada) |
| Sprint 2 (4 sem) | 65 | + Alto (#9-20) | +60% (UX mobile + retenção) |
| Sprint 3 (8 sem) | 72 | + Médio (#21-30) | +120% (long-tail + AI) |
| 90 dias | 75-78 | + Backlog selecionado | +180% (PR + autoridade) |

---

## 🚦 Ordem sugerida de execução

**Semana 1:** #1, #2, #3, #4, #5, #6, #7, #8 (todos os P0)
**Semana 2:** #9, #10, #11, #12 (UX mobile + LCP)
**Semana 3:** #13, #14, #15, #16, #17 (slug, schema, prerender)
**Semana 4:** #18, #19, #20 (retenção + GEO)
**Sprint 2-3:** itens médios em paralelo, priorizando #21 (Google Images) e #28 (hubs temáticos)
**Background:** #31 (PR) começa agora — leva semanas pra render

---

## 🎯 Métricas para monitorar

- **GSC:**
  - Páginas indexadas (de 233 → meta: 200+)
  - Cliques orgânicos (baseline + 7-30-90)
  - CTR médio (esperar subir com schemas)
  - Core Web Vitals (campos: LCP, INP, CLS)

- **Lighthouse:**
  - Rodar antes/depois de cada sprint
  - Comparar `lh-*.json` em `/tmp/seo-audit-modify/`

- **AI Visibility:**
  - Mensal: testar as 14 queries do relatório GEO em ChatGPT, Perplexity, Google AI Overview
  - Rastrear se Modify é citada

- **CrUX:**
  - `https://chromeuxreport.googleapis.com/v1/records:queryRecord` com a URL
  - Field data > Lab data
