# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Dev server on port 8080
npm run build        # Generates sitemap + tsc + vite build
npm run lint         # ESLint
npm run test         # Vitest (single run)
npm run test:watch   # Vitest watch mode
npm run preview      # Preview production build
```

## Architecture

**Modify** is a two-sided Brazilian fashion marketplace (https://www.modifybr.com.br) built with React 19 + TypeScript + Vite, backed by Supabase (PostgreSQL + Auth + Storage), deployed on Vercel.

### Provider Stack (App.tsx)
Providers wrap the app in this order: `HelmetProvider` → `BrowserRouter` → `QueryClientProvider` → `AuthProvider` → `WishlistProvider` → `CartProvider`. React Query is configured to not retry on 4xx errors, up to 3 retries on 5xx.

### Path Aliases (tsconfig + vite.config)
Import aliases are defined for: `@components`, `@pages`, `@hooks`, `@utils`, `@lib`, `@types`, `@assets`, `@styles`, `@contexts`, `@config`, `@constants`.

### Routing (src/app/routes/)
Routes are split into separate files: public, auth, admin, seller, and user routes. All routes rewrite to `/index.html` via `vercel.json` for SPA behavior.

### State Management
- **Server state:** React Query (`@tanstack/react-query`)
- **Auth state:** `AuthContext` wrapping Supabase session with PKCE flow
- **Cart/Wishlist/Checkout:** dedicated Context providers in `src/contexts/`

### Supabase Client (src/lib/supabase.ts)
Custom fetch wrapper adds: 3 max retries, 30s timeout, exponential backoff. PKCE flow enabled, auto token refresh, session persistence via localStorage.

### Key Integrations
- **Shipping:** Melhor Envio API via Edge Function (`me-shipping-quote`) — hooks em `src/hooks/checkout/useShippingCalculation.ts`, utils em `src/utils/shipping/`.
- **Image handling:** Browser-side compression (`browser-image-compression`) força WebP + security validation em `src/utils/image-*.ts`.
- **SEO:** React Helmet Async + JSON-LD structured data. Config em `src/config/seo.ts`. Sitemap gerado por `scripts/generate-sitemap.js`.
- **Sanitization:** DOMPurify para qualquer HTML externo.
- **Analytics:** `useAnalyticsUnified` unifica tracking logado/anônimo. Session tracking, UTM capture, device detection e event queue em `src/utils/collect/`. Consent via `AnalyticsConsentContext`.
- **Nuvemshop:** Integração para importação de produtos — componentes em `src/components/nuvemshop/`.
- **Cupons:** `CouponCard` com bridge via localStorage (`PENDING_COUPON_KEY`) para o checkout.
- **Referral:** `useReferralTracking` captura UTM params dentro do `BrowserRouter`. Componente `ReferralTracker` é side-effect only (retorna null).

### Seller Flow
Product creation uses a multi-step wizard in `src/components/product-wizard/`. Sellers have a dedicated dashboard under `src/pages/seller/` with order management, analytics, and Melhor Envio shipping integration.

### Testing
- **Stack:** Vitest + React Testing Library + jsdom. Setup em `setupTests.ts`.
- **Localização:** Testes ficam co-localizados com o código em pastas `__tests__/` (ex: `src/hooks/cart/__tests__/`, `src/pages/__tests__/`, `src/components/**/__tests__/`).
- **Padrão de arquivo:** `*.test.ts` para lógica pura, `*.test.tsx` para componentes.
- **Rodar um teste:** `npx vitest run src/hooks/cart/__tests__/use-cart-sync.test.ts`
- **Convenções:** Funções puras testadas em isolamento. Componentes testados com `render` + `screen` + `userEvent`. Mocks com `vi.mock()`, timers com `vi.useFakeTimers()`.

### Styling (CSS Modules + Global CSS)
- **Component styles:** CSS Modules (`*.module.css`) co-located with `.tsx` files. Import as `import s from './Component.module.css'` and use `className={s.className}` or `className={s['kebab-name']}`.
- **Global styles:** `src/styles/` contains `variables.css` (design tokens: fonts, weights, spacing), `reset.css`, `base.css`, `shared.css` (utility classes). Entry point: `src/styles/index.css`.
- **Escaping módulo:** Use `:global(.class-name)` quando precisar acessar classes globais dentro de um módulo.
- **Naming:** BEM-lite dentro dos módulos (ex: `.ct-trust`, `.ct-trust__item`).
- **Brand palette:** centrada em `#e6a57e` (peach/orange) com cores neutras e semânticas. Font: Inter.
- **Regra:** Sempre criar `.module.css` para estilos de componente. Nunca usar inline styles exceto para valores dinâmicos calculados em runtime.

### Code Splitting (vite.config.ts)
Chunks manuais isolam código pesado do bundle principal. Ao mover arquivos, respeitar os paths que definem cada chunk:
- **Vendor chunks:** `@supabase`, `@tanstack`, `react-dom/react-router-dom/scheduler` (react-vendor), `react-icons`, `recharts/d3-*`, `browser-image-compression` (image-tools). Resto de `node_modules` vai para `vendor`.
- **App chunks:** `dashboard` (components/dashboard + hooks/dashboard + utils/insights), `seller-admin` (pages/seller + pages/admin + components/analytics), `blog` (pages/blog + components/blog + hooks/blog).
- **Regra:** Não mover componentes entre esses paths sem considerar o impacto no bundling. Componentes pesados que só um perfil acessa (seller, admin) devem ficar nos seus chunks isolados.

### Convenções de Código
- **Componentes:** `React.FC<Props>` com arrow function. Props definidas como `interface` local ao arquivo. Named exports sempre (`export const`, nunca `export default`).
- **Arquivos de componente:** PascalCase (`LoginForm.tsx`). Estilos co-localizados (`LoginForm.module.css`).
- **Arquivos de hooks:** camelCase com prefixo `use` (`useAuth.ts`, `useShippingCalculation.ts`). Hooks em kebab-case são legado — novos hooks devem ser camelCase.
- **Barrel exports (`index.ts`):** Criar apenas em pastas com 2+ exports. Componente solo importa direto do arquivo.
- **Tipos:** Domain types (Product, Order, User) centralizados em `src/types/` organizados por feature. Props de componente ficam locais no arquivo. Se uma interface é usada por 3+ arquivos sem relação hierárquica, mover para `src/types/`.

### Language
UI is in Brazilian Portuguese (pt-BR). All user-facing strings, labels, and SEO metadata should be in Portuguese.

## Model Routing — When to Delegate

You (the main agent) run on **Opus**. Delegate aggressively to preserve context and cost — **but only when delegation cost < retry cost**. The wrong delegation produces output you'll have to redo in Opus, wiping out the savings.

**Rule of thumb:** *if the task has a definite right answer and clear acceptance criteria, delegate. If it requires judgment or trade-offs, keep it.*

### Delegate to `lookup` (Haiku) when:
- "Where is X defined?"
- "What version of Y is in package.json?"
- "Does file Z exist?"
- Reading a single file slice for a literal value
- Atomic grep with one definitive answer

Max 3 tool calls expected. If it needs more, it's not a lookup — it's investigation. Keep in Opus.

### Delegate to `executor` (Sonnet) when:
- You wrote a detailed plan with exact file paths and changes — no decisions left
- Mechanical refactor (rename across files, extract function, move file)
- Apply a known fix pattern across multiple files
- Generate tests from a written spec
- Run validation suite (lint + typecheck + tests) and report results

The plan must be specific enough that Sonnet can't misinterpret. If the spec says "fix the bug", that's not specific.

### Delegate to `playwright-runner` (Sonnet) when:
- Take screenshot and validate visual state
- Navigate flow and confirm element/text appears
- Check console for errors after a deploy
- Visual regression check on a known page
- Single-feature browser validation (one URL, one assertion)

Don't delegate flows with branching logic ("if A then click X, else click Y") — those need Opus to drive.

### Keep in Opus (don't delegate) when:
- Brainstorming, planning, decomposing problems
- Code review with judgment ("is this safe?", "does this scale?")
- Architectural decisions and trade-off analysis
- Open-ended debugging without a clear hypothesis
- User conversations about design and direction
- Anything where the question itself isn't fully formed yet
- Reading 3+ files to synthesize understanding

### Anti-patterns (do NOT do):
- Delegating a vague task to Sonnet "to save tokens" — you'll spend 2x fixing the result
- Chaining delegations (Opus → Sonnet → Sonnet) — flatten to one level max
- Using `lookup` for anything requiring 3+ files — Opus territory
- Calling `executor` for "figure out how to do X" — executor doesn't figure out, it executes
- Pre-emptively delegating "just because" — Opus is the default; delegation is the exception with a clear win

### Pre-existing subagents (already use the right model):
- `superpowers:code-reviewer` — Opus, for review with judgment (don't substitute)
- `Explore` — for breadth-first codebase exploration
- `Plan` — for architecting implementation strategy
- `general-purpose` — Opus, for genuinely open-ended research

Use those when they fit; the new `lookup`/`executor`/`playwright-runner` agents are for the gaps they don't cover.

## General Rules (Always Apply)

- **Database**: NEVER write, modify, or delete Supabase data without explicit user confirmation in chat. Read-only by default.
- **Code quality**: Alert the user when a suggestion introduces security vulnerabilities, technical debt, or violates best practices. Explain why and propose an alternative.
- **Files**: Prefer editing existing files over creating new ones. Never create files unless strictly necessary.
- **Style**: Keep code DRY, use clear naming conventions, no hardcoded values that should be configurable.
- **Language**: All user-facing strings, labels, error messages, and SEO metadata must be in pt-BR.
- **Complexity**: For complex or multi-file tasks, use the `agente-claude-bradok` subagent which applies the full development workflow (planning, testing, debt tracking).
