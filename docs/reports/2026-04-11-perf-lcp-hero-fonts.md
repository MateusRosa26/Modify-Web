# Report: LCP Hero + Render-Blocking CSS/Fonts

**Branch:** `perf/lcp-hero-fonts`
**Data:** 2026-04-11
**Complexidade:** medium

## O que foi feito

1. **`index.html` — otimização de fontes:**
   - Inter (fonte principal): mantida como stylesheet crítico, mas o `<link rel="preload">` recebeu `fetchpriority="high"` para priorizar no navegador.
   - Cormorant Garamond (usada apenas em banners de cupom, fora do above-the-fold): migrada para o padrão `<link rel="preload" as="style" onload="this.onload=null;this.rel='stylesheet'">` com fallback `<noscript>`. Deixa de bloquear o render inicial.
   - Ambas as fontes já possuíam `&display=swap` — confirmado.
   - Preconnects (`fonts.googleapis.com` e `fonts.gstatic.com crossorigin`) já estavam corretos e foram preservados.

2. **`SellerBannerCarousel.tsx` — priorização do LCP:**
   - Adicionado `fetchPriority="high"` no `<img>` do primeiro slide (`i === 0`), o elemento LCP no mobile.
   - Slides subsequentes recebem `fetchPriority="low"` (não competem com o hero).
   - `loading="eager"/"lazy"` e `decoding="async"` já estavam corretos — mantidos.
   - Nenhuma lógica do carrossel foi alterada (estado, props, efeitos, navegação).

## Arquivos alterados

- `/mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/.claude/worktrees/agent-ae232f5c/index.html`
- `/mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/.claude/worktrees/agent-ae232f5c/src/components/marketplace/SellerBannerCarousel.tsx`

## Como testar no site

1. `npm run dev` → http://localhost:8080
2. DevTools → Network → filtrar por "Doc, Img, Font"
3. Hard reload (Ctrl+Shift+R) — observar ordem de carregamento
4. Confirmar que o primeiro banner aparece com prioridade **High** na coluna Priority
5. Confirmar que o CSS do Cormorant Garamond carrega com iniciador "preload" (não-bloqueante)
6. Confirmar que textos aparecem imediatamente (display=swap ativo)
7. Rodar Lighthouse local em mobile preset — comparar LCP antes/depois

## Testes automatizados

- **build:** PASS (`npm run build` compilou sem warnings relacionados às mudanças — 54s)
- **test:** 945/974 PASS (29 falhas pré-existentes em `db-security.test.ts` e `CheckoutPaymentStep3ds.test.tsx`, ambas não relacionadas a esta task)
- **lint (escopo):** PASS — nenhum erro em `SellerBannerCarousel.tsx` ou `Banners.css`. `index.html` não está no escopo ESLint (esperado).

## Antes / Depois

- **Render-blocking antes:** 810ms (relatório Lighthouse original)
- **LCP element:** primeiro slide do `SellerBannerCarousel` (`<img>` dentro do component)
- **Hero fetchpriority:** APLICADO — `fetchPriority="high"` apenas no primeiro slide
- **Fontes com display=swap:** CONFIRMADO (ambas Inter e Cormorant Garamond)
- **Preload de hero (imagem):** NÃO aplicado — a URL do banner é dinâmica (vem do hook `useStoreBanners`, Supabase query), então um preload estático em `index.html` é impossível. A priorização via `fetchPriority="high"` é o melhor ganho possível sem mudanças arquiteturais maiores.
- **Cormorant Garamond:** antes bloqueava render; agora carrega assíncrono via pattern `preload + onload swap`.

## Notas

- **Limitação conhecida:** o hero image URL não é estático, então `<link rel="preload" as="image">` em `index.html` não é aplicável. Para um ganho adicional de LCP, seria necessário:
  1. Pré-calcular/cachear o primeiro banner no SSR (mas o app é SPA, não SSR), ou
  2. Gerar um `<link rel="preload">` dinâmico via `react-helmet-async` assim que o hook `useStoreBanners` resolve — mas isso adicionaria preload tarde demais para ajudar o LCP.
  3. A melhor solução de longo prazo seria persistir a lista de banners em build-time via script (análogo ao `generate-sitemap.js`) e injetar o preload no HTML. Fora do escopo desta task.
- O pattern `onload="this.onload=null;this.rel='stylesheet'"` em `<link>` é seguro e amplamente suportado; adicionei fallback `<noscript>` para garantir funcionamento sem JS.
- Escopo preservado: `vercel.json`, `vite.config.ts`, `src/styles/*.css`, `src/utils/image-*.ts`, routes — nenhum tocado.
