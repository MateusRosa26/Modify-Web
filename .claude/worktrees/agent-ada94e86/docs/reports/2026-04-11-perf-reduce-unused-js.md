# Report: Reduce Unused JavaScript

**Branch:** `perf/reduce-unused-js`
**Data:** 2026-04-11
**Complexidade:** medium

## O que foi feito

- Convertido para `React.lazy` (import dinâmico) todas as rotas que não são a landing:
  - `public.routes.tsx`: HomePage, LoginPage, UserSignupPage, UserVerifyEmailPage, FAQPage, ExchangePolicyPage, ContactPage, EmailPreviewPage, CheckoutPreviewPage, CheckoutLayoutMockup
  - `auth.routes.tsx`: SellerSignUp, SellerSignUpV2, MercadoPagoCallback, VerifyEmail
  - `admin.routes.tsx`: AdminDashboard, AdminProductsPage, AdminSalesPage, AdminSellersPage, AdminUsersPage, AdminCouponsPage, AdminAffiliatesPage, AdminWithdrawalsPage, AdminAffiliateTiersPage
  - `user.routes.tsx`: todas as páginas do perfil do usuário
- `MarketplacePage` permanece eager (rota `/`, landing e LCP)
- `seller.routes.tsx` já era lazy — mantido
- `routes/index.tsx` agora envelopa todas as `Routes` em `<Suspense fallback={<RouteFallback />}>` de topo

## Arquivos alterados

- `src/app/routes/public.routes.tsx`
- `src/app/routes/auth.routes.tsx`
- `src/app/routes/admin.routes.tsx`
- `src/app/routes/user.routes.tsx`
- `src/app/routes/index.tsx`

## Como testar no site

1. `npm run dev` → http://localhost:8080
2. DevTools → Network → filtrar por **JS**
3. Carregar `/` — confirmar que carregam apenas: `index.*.js` (entry), `react-vendor`, `vendor`, `supabase`, `tanstack`, `icons`, `MarketplacePage.*.js`
4. Navegar para `/login` — confirmar que um novo chunk `LoginPage-*.js` é baixado sob demanda
5. Idem para `/faq`, `/trocas`, `/contato` — cada um gera chunk próprio
6. Verificar que o fallback "Carregando..." aparece brevemente durante a navegação

## Testes automatizados

- **lint:** erros pré-existentes permanecem (794 errors em arquivos não-relacionados: supabase/functions, checkout, etc.); nenhum erro introduzido pelas mudanças desta branch. Uma ocorrência em `public.routes.tsx` foi **removida** ao mover `PageFallback` para `index.tsx`.
- **test:** 945 pass / 29 fail. Todas as 29 falhas são em `src/pages/__tests__/security/db-security.test.ts` fazendo chamadas live à API Supabase (401 Unauthorized) — problema de ambiente, não de código desta branch.
- **build:** PASS ✓ em 1m 21s

### Bundle stats (gzip)

| Chunk | Tamanho gzip |
|---|---|
| `index-*.js` (entry) | **42.27 KB** |
| `react-vendor` | 60.86 KB |
| `vendor` | 84.46 KB |
| `supabase` | 39.93 KB |
| `MarketplacePage-*.js` | lazy ✓ |
| `LoginPage-*.js` | lazy ✓ |
| `FAQPage-*.js` | lazy ✓ |
| `ContactPage-*.js` | 1.73 KB (lazy) |
| `ExchangePolicyPage-*.js` | 2.45 KB (lazy) |
| `EmailPreviewPage-*.js` | 2.76 KB (lazy) |
| `CheckoutPreviewPage-*.js` | 4.25 KB (lazy) |
| `CheckoutLayoutMockup-*.js` | 4.16 KB (lazy) |
| `SignupPage-*.js` (seller) | 13.20 KB (lazy) |
| `SignupV2Page-*.js` (seller) | 7.50 KB (lazy) |
| `admin/*` pages | lazy em `seller-admin` chunk (341 KB gzip, só carrega para admins/sellers) |

## Notas

- O chunk `seller-admin` continua grande (341 KB gzip) mas já estava isolado via `manualChunks` no `vite.config.ts` — só é baixado em rotas protegidas de admin/seller, então não afeta o LCP do mobile público.
- Não alterei `vite.config.ts` — a configuração de chunks já está bem dimensionada para este escopo.
- Próximas reduções de JS exigem atacar o chunk `recharts` (322 KB gzip) e `seller-admin`, mas isso fica fora do escopo desta task.
