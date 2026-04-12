# Report: Fix Render-Blocking CSS

**Branch:** `perf/css-code-splitting`
**Data:** 2026-04-12
**Complexidade:** medium

## O que foi feito

### Root Cause
O `manualChunks` no vite.config.ts forçava módulos de app (dashboard, seller-admin, blog) em chunks nomeados. Módulos compartilhados (supabase client, hooks de auth, ROUTES, validações, ícones) eram usados tanto pelo bundle principal quanto por esses chunks. Quando o `manualChunks` atribuía esses módulos compartilhados aos chunks nomeados, o bundle principal passava a depender diretamente deles, fazendo o Vite incluir `<link rel="stylesheet">` para todos no index.html — tornando-os render-blocking.

Adicionalmente, os arquivos de rotas (seller.routes.tsx, admin.routes.tsx) eram importados de forma eager no routes/index.tsx, puxando layouts (SellerLayout, AdminLayout) e seus CSS para o grafo de dependências estáticas.

### Fix aplicado
1. **Removidos os app-level `manualChunks`** (dashboard, seller-admin, blog) do vite.config.ts. O Vite agora faz code-splitting automaticamente via React.lazy().
2. **Lazy-loaded seller e admin route modules** inteiros via React.lazy() no routes/index.tsx, com `<Route path="/vendedor/*">` e `<Route path="/admin/*">` como parents.
3. **Lazy-loaded BlogErrorBoundary** em public.routes.tsx para remover a dependência estática no chunk blog.
4. **Criados wrapper components** (`SellerRoutesComponent`, `AdminRoutesComponent`) nos route files para renderizar `<Routes>` com paths relativos dentro do lazy boundary.

### Resultado
- **Antes:** index.html tinha 4 CSS render-blocking (index 31KB + seller-admin 79.3KB + dashboard 6.6KB + blog 2.2KB)
- **Depois:** index.html tem 1 CSS (index ~31KB). Economia estimada: ~590ms de render-blocking time.
- CSS de seller/admin/dashboard/blog agora carrega sob demanda quando o usuário navega para essas rotas.
- Vendor chunks (manualChunks) mantidos inalterados.

## Arquivos alterados
- `vite.config.ts` — removidos app-level manualChunks (dashboard, seller-admin, blog)
- `src/app/routes/index.tsx` — lazy-load de seller.routes e admin.routes via React.lazy()
- `src/app/routes/seller.routes.tsx` — adicionado `SellerRoutesComponent` wrapper com Routes + paths relativos
- `src/app/routes/admin.routes.tsx` — adicionado `AdminRoutesComponent` wrapper com Routes + paths relativos
- `src/app/routes/public.routes.tsx` — BlogErrorBoundary convertido para lazy import

## Como testar no site
1. Rodar Lighthouse na homepage
2. "Render blocking requests" não deve mais incluir dashboard, blog ou seller-admin CSS
3. Navegar para /vendedor — verificar que CSS carrega corretamente sob demanda e layout funciona
4. Navegar para /admin — verificar que CSS carrega corretamente sob demanda e layout funciona
5. Navegar para /blog — verificar que posts carregam com estilos corretos
6. Verificar que estilos não quebram em nenhuma página

## Notas
- Os vendor chunks (`@supabase`, `@tanstack`, `react-vendor`, `react-icons`, `recharts`, `image-tools`) foram mantidos no manualChunks pois não causam problemas de CSS render-blocking.
- O index.js aumentou de 152KB para 206KB porque módulos compartilhados que antes eram forçados nos chunks nomeados agora ficam corretamente no bundle principal. Isso é esperado e correto — esses módulos são necessários na inicialização da app.
- Os módulos que são exclusivos do seller/admin/dashboard/blog agora ficam em chunks individuais por página, carregados sob demanda.
