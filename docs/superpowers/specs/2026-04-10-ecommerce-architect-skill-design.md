# E-commerce Architect Skill — Design Spec

> **Skill name:** `ecommerce-architect`
> **Location:** `~/.claude/skills/ecommerce-architect/`
> **Purpose:** Create complete e-commerce applications from reference URLs, with visual prototyping and approval before code generation.
> **Output:** Execution plan in worktree-swarm format.

---

## 1. Overview

The `ecommerce-architect` skill creates e-commerce applications from scratch by analyzing 2-3 reference websites. It extracts visual patterns, UX flows, and conversion strategies, then generates design tokens, database schema, component inventory, interactive prototypes, and a batched execution plan for `orchestrating-worktree-swarm`.

The skill is **specialized for e-commerce only**. Other project types (SaaS, landing pages) should have their own architect skills following the same structural pattern.

### Flow

```
INTAKE → ANALYZE → TOKENS → SCHEMA → [APPROVE] → INVENTORY → PROTOTYPE → [APPROVE] → PLAN
```

Two human checkpoints:
1. After SCHEMA — database is irreversible, user must verify
2. After PROTOTYPE — visual direction must be approved before generating the full plan

---

## 2. File Structure

```
ecommerce-architect/
├── SKILL.md                        (~200 lines — orchestrator)
├── intake-prompt.md                (structured briefing + stack confirmation)
├── reference-analyzer-prompt.md    (Playwright + Lighthouse + UX extraction)
├── token-extractor-prompt.md       (design tokens from analysis)
├── schema-generator-prompt.md      (Supabase migrations via MCP)
├── component-inventory-prompt.md   (component list + variants + dependencies)
├── prototype-scaffold-prompt.md    (project setup + shared components)
├── prototype-pages-prompt.md       (Tier 1/2/3 page generation)
├── plan-formatter-prompt.md        (convert to worktree-swarm batches)
└── references/
    ├── ecommerce-schemas.md        (base schemas: product, order, cart, etc.)
    ├── conversion-patterns.md      (trust signals, urgency, cross-sell, checkout UX)
    └── stack-defaults.md           (default config: React 19 + Supabase + Vite)
```

---

## 3. SKILL.md Frontmatter

```yaml
---
name: ecommerce-architect
description: >
  Use when creating a new e-commerce from scratch using reference URLs.
  Analyzes 2-3 reference sites, extracts visual and UX patterns, generates
  design tokens, database schema, component inventory, and interactive
  prototypes. Outputs execution plan for worktree-swarm.
allowed-tools: >
  Read Glob Grep Bash Write Edit
  mcp__playwright__browser_navigate
  mcp__playwright__browser_take_screenshot
  mcp__playwright__browser_snapshot
  mcp__supabase__list_tables
  mcp__supabase__list_migrations
  mcp__supabase__create_branch
  mcp__supabase__merge_branch
  mcp__supabase__delete_branch
  mcp__supabase__list_branches
  mcp__supabase__get_cost
  mcp__supabase__confirm_cost
  mcp__supabase__generate_typescript_types
effort: max
argument-hint: "[reference-url-1] [reference-url-2] [reference-url-3]"
---
```

---

## 4. Step Details

### 4.1 INTAKE (intake-prompt.md)

**Runs in main context** (not a subagent). Collects all inputs for subsequent steps.

**Input:** URLs via `$ARGUMENTS` + user Q&A

**Process:**

1. Receive 2-3 reference URLs
2. Present structured briefing checklist (single message):

```
Briefing rapido — responda o que se aplica:

CATÁLOGO
- [ ] <50 produtos  [ ] 50-500  [ ] 500+

CHECKOUT
- [ ] Guest checkout permitido  [ ] Login obrigatório

MULTI-SELLER
- [ ] Loja única  [ ] Marketplace (múltiplos sellers)

CONTEÚDO
- [ ] Só produtos  [ ] Blog/editorial  [ ] Lookbooks

IDIOMA
- [ ] pt-BR  [ ] en  [ ] Multi-idioma

FUNCIONALIDADES EXTRAS (marque o que quiser)
- [ ] Cupons/desconto  [ ] Wishlist  [ ] Reviews/avaliações
- [ ] Programa de fidelidade  [ ] Comparação de produtos
- [ ] Chat/suporte  [ ] Notificações (email/push)

Algo mais que não está listado?
```

3. Confirm stack: "Stack padrão é React 19 + TS + Vite + Supabase + CSS Modules. Quer alterar algo?"
4. Collect Supabase project ID — ask user for their project ID (visible in Supabase Dashboard URL). The MCP is already authenticated via its own config; no API keys are passed through template vars.

**Output (template vars for next steps):**

| Variable | Description |
|----------|-------------|
| `{{reference_urls}}` | List of URLs |
| `{{briefing}}` | Checklist responses |
| `{{stack}}` | Confirmed or altered stack |
| `{{supabase_project_id}}` | Project ID (MCP handles auth separately) |
| `{{features}}` | Selected features list |
| `{{catalog_size}}` | small / medium / large |
| `{{store_type}}` | single / marketplace |

---

### 4.2 ANALYZE (reference-analyzer-prompt.md)

**Subagent (model: opus, effort: max).** Heavy analysis of reference URLs.

**Input:** `{{reference_urls}}`, `{{briefing}}`

**Process per URL:**

1. **Multi-device screenshots** via Playwright:
   - Desktop (1440px): home, PLP, PDP, cart, checkout
   - Mobile (375px): same 5 pages
   - ~10 screenshots per reference

2. **Layout extraction** per page:
   - Grid structure (columns, breakpoints)
   - Hero/banner position and style
   - Navigation (mega menu, sidebar, hamburger, breadcrumbs)
   - Product cards (layout, visible info, hover effects)
   - Footer (columns, links, newsletter)

3. **UX/conversion extraction:**
   - Purchase flow: clicks from home to checkout
   - Trust signals: reviews, badges, guarantees, free shipping placement
   - Urgency/scarcity: countdown, "last units", "X people viewing"
   - Cross-sell/upsell: "goes with", "also bought"
   - Filters: sidebar vs top bar, categories (color, size, price, brand)

4. **Performance baseline** via Bash (`npx lighthouse <url> --output=json --quiet`):
   - LCP, INP, CLS, Performance score
   - Serves as baseline: "reference X scores N/100, we aim to beat it"
   - Note: Lighthouse runs via CLI, not Playwright. The subagent uses Bash for this step.

5. **Comparative analysis** across references:
   - Common patterns (validated niche patterns)
   - Divergences (design decisions to make)
   - Recommendation per divergence: which approach and why

**Output:**

| Variable | Description |
|----------|-------------|
| `{{layout_patterns}}` | Grid, nav, hero, cards, footer (consensus) |
| `{{ux_patterns}}` | Purchase flow, trust signals, conversion |
| `{{divergences}}` | Differences between refs + recommendation |
| `{{performance_baseline}}` | Lighthouse scores + core metrics per ref |
| `{{color_candidates}}` | Extracted palettes (hex codes) |
| `{{typography_candidates}}` | Detected fonts + sizes |
| `{{screenshots_summary}}` | Textual descriptions of screenshots (no images returned) |

**Key:** `screenshots_summary` is text, not images. The subagent analyzes screenshots internally but returns descriptions. This saves tokens massively in the main context.

---

### 4.3 TOKENS (token-extractor-prompt.md)

**Lightweight subagent (model: haiku).** Converts visual analysis into concrete design tokens. Mechanical conversion task — haiku is sufficient.

**Input:** `{{color_candidates}}`, `{{typography_candidates}}`, `{{layout_patterns}}`, `{{briefing}}`

**Process:**

1. **Color palette** from candidates:
   - Primary, secondary, accent
   - Neutrals (5 shades: 50, 100, 300, 500, 900)
   - Semantic (success, warning, error, info)
   - Background, surface, text

2. **Typography** from detected fonts:
   - Font family (heading + body, max 2 fonts)
   - Scale: h1-h6, body, small, caption (rem values)
   - Weights: regular, medium, semibold, bold

3. **Spacing** scale from layout:
   - Base unit (4px or 8px)
   - Scale: xs(4), sm(8), md(16), lg(24), xl(32), 2xl(48), 3xl(64)

4. **Visual components:**
   - Border radius: cards, buttons, inputs, badges
   - Shadows: sm, md, lg, xl
   - Transitions: default duration and easing

5. **Breakpoints:**
   - Mobile: 375px, Tablet: 768px, Desktop: 1024px, Wide: 1440px

**Output:** Complete `variables.css` file + textual summary.

| Variable | Description |
|----------|-------------|
| `{{design_tokens}}` | Full variables.css content |
| `{{token_summary}}` | Textual summary of decisions |

No approval checkpoint — tokens are derived from user-provided references.

---

### 4.4 SCHEMA (schema-generator-prompt.md)

**Subagent (model: opus) with side effects.** Generates database schema and applies via Supabase branch workflow.

**Input:** `{{briefing}}`, `{{features}}`, `{{catalog_size}}`, `{{store_type}}`, `{{supabase_project_id}}`

**Process:**

1. **Create Supabase branch** via MCP (`create_branch`) — all schema changes happen on a dev branch, never directly on production. This enables clean rollback: if user rejects, delete the branch. If approved, merge to production.

2. **Read reference doc** `references/ecommerce-schemas.md` and adapt per briefing:

   **Core entities (always present):**
   - `profiles` — user data, addresses
   - `products` — name, description, price, images, status
   - `product_variants` — size, color, SKU, stock, price per variant
   - `categories` — hierarchical (parent_id)
   - `orders` — state machine (pending → paid → shipped → delivered → cancelled)
   - `order_items` — product, variant, quantity, price at purchase time
   - `cart_items` — server-side cart
   - `addresses` — multiple per user, default flag

   **Conditional entities (based on briefing):**
   - coupons → `coupons` + `coupon_usage`
   - wishlist → `wishlists` + `wishlist_items`
   - reviews → `reviews` + `review_images`
   - marketplace → `stores` + `store_settings` + commissions
   - blog → `blog_posts` + `blog_categories`

3. **Generate SQL migrations** per entity:
   - `CREATE TABLE` with correct types
   - Indexes on search fields and FKs
   - RLS policies (user sees/edits own data, products public for all)
   - Triggers (auto updated_at, stock decrement on order)

4. **Apply migrations to branch** — write migration files locally, then push to branch via Supabase CLI (`supabase db push --linked`). The branch's `project_ref` (returned by `create_branch`) is used for targeting.

5. **Configure Auth** on the branch:
   - Email/password enabled (PKCE flow)
   - Trigger `on_auth_user_created` → insert into `profiles`
   - Auth RLS policies

6. **Configure Storage** — buckets:
   - `product-images` — public, max 5MB, WebP/JPEG/PNG
   - `avatars` — public, max 2MB
   - `store-assets` — public (if marketplace)

7. **Generate TypeScript types** via MCP (`generate_typescript_types`) from the branch schema.

**Output:**

| Variable | Description |
|----------|-------------|
| `{{schema_sql}}` | Complete migration SQL (for reference) |
| `{{entities_created}}` | List of tables created |
| `{{rls_policies}}` | Summary of applied policies |
| `{{storage_buckets}}` | Created buckets |
| `{{auth_config}}` | Auth configuration applied |
| `{{supabase_branch_id}}` | Branch ID (for merge or delete) |
| `{{supabase_types}}` | Generated TypeScript types |

**CHECKPOINT 1 — User approval:**
> "Schema criado em branch de desenvolvimento com X tabelas: [list]. Auth configurado com email/senha + PKCE. Storage com X buckets. Revise no Supabase Dashboard (branch: [name]). Aprovado para merge na produção?"

- **If approved:** merge branch via MCP (`merge_branch`)
- **If rejected:** delete branch via MCP (`delete_branch`), adjust schema, create new branch, reapply
- Only proceed to INVENTORY after merge is complete

---

### 4.5 INVENTORY (component-inventory-prompt.md)

**Subagent.** Generates complete component list based on analysis + schema.

**Input:** `{{layout_patterns}}`, `{{ux_patterns}}`, `{{features}}`, `{{entities_created}}`, `{{store_type}}`

**Process:**

1. **Classify components by tier:**

   **Tier 1 — Critical pages (prototype and approve):**
   - `HomePage` — hero, featured products, categories, trust bar
   - `ProductListPage` (PLP) — grid, filters, sort, pagination
   - `ProductDetailPage` (PDP) — gallery, variants, add to cart, reviews
   - `CartPage` — items, summary, coupon, shipping
   - `CheckoutPage` — steps or single page, address, payment (mock)

   **Tier 2 — Functional pages (generic template):**
   - `LoginPage`, `RegisterPage`, `ForgotPasswordPage`
   - `AccountPage`, `OrdersPage`, `OrderDetailPage`
   - `AddressesPage`, `WishlistPage`
   - If marketplace: `SellerDashboard`, `StoreSettingsPage`

   **Tier 3 — Content pages:**
   - `AboutPage`, `ContactPage`, `FAQPage`
   - If blog: `BlogListPage`, `BlogPostPage`

2. **List shared components:**
   - `Navbar` (search, cart badge, user menu)
   - `Footer` (links, newsletter, social)
   - `ProductCard` (image, name, price, wishlist, quick-add)
   - `FilterSidebar` / `FilterBar`
   - `CartDrawer` (mini cart)
   - `Breadcrumbs`
   - `TrustBar` (badges, guarantees, free shipping)
   - `PriceDisplay` (price, discount, installments)
   - `QuantitySelector`
   - `ImageGallery` (PDP)
   - `VariantSelector` (color, size)
   - `ReviewCard` + `ReviewForm` (if reviews feature)
   - `CouponInput` (if coupons feature)

3. **Map dependencies between components:**
   - `ProductCard` depends on `PriceDisplay`, `WishlistButton`
   - `CartPage` depends on `CartItem`, `CouponInput`, `PriceDisplay`
   - Dependencies feed worktree-swarm batches

**Output:**

| Variable | Description |
|----------|-------------|
| `{{component_inventory}}` | Full list with tier, dependencies, variants |
| `{{shared_components}}` | Components used by 2+ pages |
| `{{page_component_map}}` | Which page uses which components |

---

### 4.6 PROTOTYPE (two subagents)

Split into two subagents to avoid context overload. Each runs sequentially.

#### 4.6a SCAFFOLD (prototype-scaffold-prompt.md)

**Subagent (model: opus).** Project setup + shared components.

**Input:** `{{component_inventory}}`, `{{design_tokens}}`, `{{stack}}`, `{{entities_created}}`, `{{supabase_types}}`

**Process:**

1. **Project setup** (if not exists):
   - Scaffold Vite + React 19 + TS
   - Apply `variables.css` with design tokens
   - Configure path aliases, Supabase client
   - Install dependencies (react-router, tanstack-query, etc.)
   - Copy generated TypeScript types from SCHEMA step

2. **Generate shared components:**
   - Each component in its own file + `.module.css`
   - Props typed with local interfaces
   - Inline mocked data (no API dependency yet)
   - All components from `{{shared_components}}` list

3. **Configure routing** — base routes for all Tier 1/2/3 pages (placeholder pages ok)

**Output:**

| Variable | Description |
|----------|-------------|
| `{{project_root}}` | Path to scaffolded project |
| `{{shared_components_created}}` | List of shared components generated |

#### 4.6b PAGES (prototype-pages-prompt.md)

**Subagent (model: opus).** Generates page code using the shared components from 4.6a.

**Input:** `{{project_root}}`, `{{shared_components_created}}`, `{{layout_patterns}}`, `{{ux_patterns}}`, `{{page_component_map}}`

**Process:**

1. **Generate Tier 1 pages:**
   - Composition of shared components (already exist from 4.6a)
   - Responsive layout (mobile-first)
   - Mocked data reflecting real schema
   - Connect to routing

2. **Generate Tier 2 and 3 pages:**
   - Generic functional templates without polish
   - Correct structure, mocked data fetching

3. **Start dev server** — user views at `localhost:5173`

**Output:**

| Variable | Description |
|----------|-------------|
| `{{prototype_dir}}` | Project root path |
| `{{prototype_files}}` | List of all created files (from both 4.6a and 4.6b) |
| `{{dev_server_url}}` | Dev server URL |

**CHECKPOINT 2 — User approval:**
> "Protótipo rodando em localhost:5173. Navegue pelas páginas Tier 1 (Home, PLP, PDP, Cart, Checkout) e me diga o que quer ajustar. Quando aprovar, gero o plano de execução final."

If user requests changes, re-run prototype-pages with feedback (shared components from 4.6a persist). May iterate 2-3 times.

---

### 4.7 PLAN (plan-formatter-prompt.md)

**Subagent.** Converts all generated artifacts into worktree-swarm tasks.

**Input:** `{{component_inventory}}`, `{{page_component_map}}`, `{{shared_components}}`, `{{schema_sql}}`, `{{design_tokens}}`, `{{prototype_files}}`, `{{features}}`, `{{store_type}}`

**Process:**

1. **Define batches by dependency:**

   ```
   Batch 0 (foundation — already done by PROTOTYPE):
   └── Scaffold, tokens, supabase client, auth, types

   Batch 1 (atomic components — parallel):
   ├── ProductCard + PriceDisplay + WishlistButton
   ├── Navbar + SearchBar + CartBadge + UserMenu
   ├── Footer + Newsletter
   ├── FilterSidebar + FilterBar
   └── TrustBar + Breadcrumbs

   Batch 2 (core pages — parallel):
   ├── HomePage (hero, featured grid, categories)
   ├── ProductListPage (grid + filters + sort + pagination)
   ├── ProductDetailPage (gallery + variants + reviews)
   └── CartPage + CartDrawer

   Batch 3 (checkout + account — parallel):
   ├── CheckoutPage (steps, address, payment mock)
   ├── AccountPage + OrdersPage + OrderDetailPage
   └── AddressesPage

   Batch 4 (optional features — parallel):
   ├── WishlistPage (if selected)
   ├── ReviewSystem (if selected)
   ├── CouponSystem (if selected)
   └── BlogPages (if selected)

   Batch 5 (if marketplace — parallel):
   ├── SellerDashboard
   ├── StoreSettingsPage
   └── StorePublicPage
   ```

2. **Format each task in writing-plans standard:**

   ```markdown
   ### Task: ProductCard + PriceDisplay + WishlistButton

   **Branch:** feat/product-card
   **Complexity:** low
   **Batch:** 1

   **Files:**
   - Create: `src/components/product/ProductCard.tsx`
   - Create: `src/components/product/ProductCard.module.css`
   - Create: `src/components/product/PriceDisplay.tsx`
   - Create: `src/components/product/WishlistButton.tsx`
   - Create: `src/components/product/__tests__/ProductCard.test.tsx`

   **Prototype reference:**
   Base code generated in prototype at `{{prototype_dir}}/src/components/product/ProductCard.tsx`.
   Connect with real Supabase data (tables: products + product_variants).

   **Acceptance criteria:**
   - [ ] Renders image, name, price (with discount if present)
   - [ ] PriceDisplay shows installments if price > threshold
   - [ ] WishlistButton toggles state (requires auth)
   - [ ] Responsive: 2 columns mobile, 4 desktop
   - [ ] Tests: render with/without discount, click wishlist
   ```

3. **Include handoff per task:**
   - Textual screenshot from approved prototype as reference
   - Design tokens to use (ref to `variables.css`)
   - Shared components already available (from previous batch)
   - Supabase types generated from schema

4. **Self-review of plan:**
   - Placeholder scan (zero "TBD" or "implement later")
   - Name consistency (ProductCard in batch 1 = ProductCard in batch 2)
   - Coverage: every briefing feature has a corresponding task
   - Every schema entity has at least one page consuming it

**Output:** Markdown file saved to `docs/plans/YYYY-MM-DD-ecommerce-<name>.md`

| Variable | Description |
|----------|-------------|
| `{{plan_file_path}}` | Path to generated plan |
| `{{total_tasks}}` | Task count |
| `{{total_batches}}` | Batch count |
| `{{estimated_branches}}` | Branch count for worktree-swarm |

**Handoff to user:**
> "Plano gerado em `{{plan_file_path}}` com {{total_tasks}} tasks em {{total_batches}} batches. Revise o plano e quando estiver pronto, rode `orchestrating-worktree-swarm` com esse plano como input."

---

## 5. Reference Documents

### 5.1 references/ecommerce-schemas.md

Base SQL schemas for each e-commerce entity. Contains:
- Table definitions with columns, types, constraints
- Standard indexes
- RLS policy templates
- Trigger templates (updated_at, stock management)
- Organized by: core entities, conditional entities

### 5.2 references/conversion-patterns.md

E-commerce conversion optimization patterns. Contains:
- Trust signal placement (reviews, badges, guarantees)
- Urgency/scarcity patterns (countdown, stock indicators)
- Cross-sell/upsell strategies
- Checkout optimization (progress indicators, guest checkout, saved addresses)
- Mobile conversion patterns
- Organized by: page type (PLP, PDP, Cart, Checkout)

### 5.3 references/stack-defaults.md

Default stack configuration. Contains:
- Vite config (aliases, chunks, build settings)
- Supabase client setup (retry, timeout, PKCE)
- React Query config (retry logic, stale time)
- CSS Modules conventions
- Path alias definitions
- Dependencies list with versions

---

## 6. Subagent Model Selection

| Step | Model | Effort | Rationale |
|------|-------|--------|-----------|
| INTAKE | Main context | — | Interactive Q&A, no subagent |
| ANALYZE | opus | max | Complex visual + UX analysis |
| TOKENS | haiku | — | Mechanical conversion, low complexity |
| SCHEMA | opus | high | Database design requires deep reasoning |
| INVENTORY | sonnet | — | Classification task, moderate complexity |
| SCAFFOLD | opus | high | Project setup + component generation |
| PAGES | opus | max | Full page code generation |
| PLAN | sonnet | — | Formatting and organizing, pattern-based |

---

## 7. Status Codes

All subagents report one of:

| Status | Meaning | Action |
|--------|---------|--------|
| `DONE` | Step completed successfully | Proceed to next step |
| `DONE_WITH_CONCERNS` | Completed but with notes | Present concerns to user, proceed |
| `NEEDS_CONTEXT` | Missing information | Ask user, re-dispatch |
| `BLOCKED` | Cannot proceed | Stop, present to user, do not retry |

---

## 8. Guardrails

- **NEVER** execute Supabase migrations without explicit user approval (Checkpoint 1)
- **NEVER** skip the prototype approval checkpoint (Checkpoint 2)
- **NEVER** generate payment processing code — only interfaces and mocks
- **NEVER** store API keys in generated code — use environment variables
- **NEVER** output a plan with placeholders ("TBD", "TODO", "implement later")
- **NEVER** generate inline styles — always CSS Modules
- **If any step returns BLOCKED, STOP.** Present to user, do not auto-retry.
- **Screenshots stay in subagent context.** Return textual descriptions only.

---

## 9. Integration with worktree-swarm

The plan output is designed to be directly consumable by `orchestrating-worktree-swarm`:

| Plan field | Swarm field | Notes |
|------------|-------------|-------|
| `Branch:` per task | `{{branch_name}}` | |
| `Complexity:` per task | `{{complexity}}` | |
| `Files:` per task | `{{impacted_files}}` | |
| `Batch:` per task | Batch ordering | |
| Task title | `{{task_title}}` | |
| Task body | `{{task_description}}` | |
| (not applicable) | `{{todo_id}}` | Set to `"none"` — architect does not use To-Do |
| (not applicable) | `{{todo_list_id}}` | Set to `"none"` |
| (from config) | `{{reports_dir}}` | Uses swarm default: `docs/reports/` |

The swarm's dependency-analyzer step can be **skipped** when using architect output, since batches and dependencies are already resolved. This is only valid for greenfield projects. If adding to an existing codebase, run the analyzer to validate file paths against existing files.

---

## 10. Decisions Log

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Scope | E-commerce only | Specialized skills outperform generic ones |
| Reference analysis | Visual + UX/business | Half the value is conversion patterns |
| Prototype visualization | Dev server (localhost) | Most token-efficient, interactive |
| Default stack | React 19 + TS + Vite + Supabase | Proven stack, configurable at intake |
| Payment/shipping | Interfaces + mocks only | Each e-commerce uses different providers |
| Database schema | Supabase branch workflow (create → apply → merge) | Safe rollback via branch delete |
| Auth | Included by default (PKCE + email) | Every e-commerce needs auth |
| Approval checkpoints | 2: after SCHEMA and PROTOTYPE | Critical decisions only |
| Plan output | writing-plans format, batched for swarm | Direct consumption, no intermediary |
