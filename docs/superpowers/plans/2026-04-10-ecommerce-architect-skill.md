# E-commerce Architect Skill — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `ecommerce-architect` skill — an 8-step pipeline that creates e-commerce applications from reference URLs, with prototyping and approval before plan generation.

**Architecture:** Orchestrator pattern (SKILL.md + prompt templates per step + reference docs). Same architecture as `orchestrating-worktree-swarm`. The SKILL.md orchestrates subagent dispatch, template variable substitution, and human checkpoints. Each `*-prompt.md` is a self-contained subagent prompt with `{{placeholders}}`.

**Tech Stack:** Claude Code skills (Markdown), Playwright MCP, Supabase MCP, Lighthouse CLI

**Spec:** `docs/superpowers/specs/2026-04-10-ecommerce-architect-skill-design.md`

---

## File Structure

All files created at `~/.claude/skills/ecommerce-architect/`:

| File | Responsibility |
|------|---------------|
| `SKILL.md` | Orchestrator — frontmatter + 8-step procedure + guardrails |
| `intake-prompt.md` | Subagent prompt: structured briefing collection |
| `reference-analyzer-prompt.md` | Subagent prompt: Playwright screenshots + Lighthouse + UX extraction |
| `token-extractor-prompt.md` | Subagent prompt: design tokens from visual analysis |
| `schema-generator-prompt.md` | Subagent prompt: Supabase branch + migrations + auth + storage |
| `component-inventory-prompt.md` | Subagent prompt: component classification + dependency mapping |
| `prototype-scaffold-prompt.md` | Subagent prompt: Vite scaffold + shared components |
| `prototype-pages-prompt.md` | Subagent prompt: Tier 1/2/3 page generation |
| `plan-formatter-prompt.md` | Subagent prompt: convert to worktree-swarm batches |
| `references/ecommerce-schemas.md` | Reference: base SQL schemas for e-commerce entities |
| `references/conversion-patterns.md` | Reference: UX/conversion optimization patterns by page type |
| `references/stack-defaults.md` | Reference: default Vite + React + Supabase config |

---

### Task 1: Create SKILL.md orchestrator

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/SKILL.md`

- [ ] **Step 1: Create the skill directory**

```bash
mkdir -p ~/.claude/skills/ecommerce-architect/references
```

- [ ] **Step 2: Write SKILL.md**

Write the orchestrator file with frontmatter and 8-step procedure. This is the core of the skill — must stay under 5000 tokens (~200 lines).

```markdown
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

# E-commerce Architect

Create complete e-commerce applications from reference URLs. Specialized for e-commerce only.

**Announce:** "Using ecommerce-architect to create your e-commerce from reference sites."

## Flow

INTAKE → ANALYZE → TOKENS → SCHEMA → [APPROVE] → INVENTORY → SCAFFOLD → PAGES → [APPROVE] → PLAN

## Config

| Key | Default |
|-----|---------|
| stack | React 19 + TS + Vite + Supabase + CSS Modules |
| max_prototype_iterations | 3 |

## Step 1: INTAKE (main context — no subagent)

Read `intake-prompt.md` from `${CLAUDE_SKILL_DIR}`. Follow it directly in the main context — this step is interactive Q&A with the user, not a subagent dispatch.

Collect and store these template vars for subsequent steps:
`{{reference_urls}}`, `{{briefing}}`, `{{stack}}`, `{{supabase_project_id}}`, `{{features}}`, `{{catalog_size}}`, `{{store_type}}`

## Step 2: ANALYZE

Read `reference-analyzer-prompt.md` from `${CLAUDE_SKILL_DIR}`. Build prompt by replacing `{{reference_urls}}` and `{{briefing}}` with values from Step 1.

```
Agent({ prompt: <assembled>, description: "Reference analysis", model: "opus" })
```

Parse output. Store: `{{layout_patterns}}`, `{{ux_patterns}}`, `{{divergences}}`, `{{performance_baseline}}`, `{{color_candidates}}`, `{{typography_candidates}}`, `{{screenshots_summary}}`

Present `{{divergences}}` to user for awareness (not a checkpoint — informational only).

## Step 3: TOKENS

Read `token-extractor-prompt.md`. Replace `{{color_candidates}}`, `{{typography_candidates}}`, `{{layout_patterns}}`, `{{briefing}}`.

```
Agent({ prompt: <assembled>, description: "Token extraction", model: "haiku" })
```

Store: `{{design_tokens}}`, `{{token_summary}}`

## Step 4: SCHEMA

Read `schema-generator-prompt.md`. Replace `{{briefing}}`, `{{features}}`, `{{catalog_size}}`, `{{store_type}}`, `{{supabase_project_id}}`.

```
Agent({ prompt: <assembled>, description: "Schema generation", model: "opus" })
```

Store: `{{schema_sql}}`, `{{entities_created}}`, `{{rls_policies}}`, `{{storage_buckets}}`, `{{auth_config}}`, `{{supabase_branch_id}}`, `{{supabase_types}}`

**CHECKPOINT 1 — present to user:**
> "Schema criado em branch de desenvolvimento com X tabelas: [list]. Auth configurado com email/senha + PKCE. Storage com X buckets. Revise no Supabase Dashboard (branch: [name]). Aprovado para merge na produção?"

- If approved: merge branch via `mcp__supabase__merge_branch({ branch_id: {{supabase_branch_id}} })`
- If rejected: delete branch via `mcp__supabase__delete_branch({ branch_id: {{supabase_branch_id}} })`, collect feedback, re-run Step 4
- WAIT for approval before proceeding

## Step 5: INVENTORY

Read `component-inventory-prompt.md`. Replace `{{layout_patterns}}`, `{{ux_patterns}}`, `{{features}}`, `{{entities_created}}`, `{{store_type}}`.

```
Agent({ prompt: <assembled>, description: "Component inventory", model: "sonnet" })
```

Store: `{{component_inventory}}`, `{{shared_components}}`, `{{page_component_map}}`

## Step 6: SCAFFOLD

Read `prototype-scaffold-prompt.md`. Replace `{{component_inventory}}`, `{{design_tokens}}`, `{{stack}}`, `{{entities_created}}`, `{{supabase_types}}`, `{{shared_components}}`.

```
Agent({ prompt: <assembled>, description: "Prototype scaffold", model: "opus" })
```

Store: `{{project_root}}`, `{{shared_components_created}}`

## Step 7: PAGES

Read `prototype-pages-prompt.md`. Replace `{{project_root}}`, `{{shared_components_created}}`, `{{layout_patterns}}`, `{{ux_patterns}}`, `{{page_component_map}}`.

```
Agent({ prompt: <assembled>, description: "Page generation", model: "opus" })
```

Store: `{{prototype_dir}}`, `{{prototype_files}}`, `{{dev_server_url}}`

**CHECKPOINT 2 — present to user:**
> "Protótipo rodando em localhost:5173. Navegue pelas páginas Tier 1 (Home, PLP, PDP, Cart, Checkout) e me diga o que quer ajustar. Quando aprovar, gero o plano de execução final."

- If user requests changes: re-run Step 7 with feedback appended. Max `max_prototype_iterations` rounds.
- WAIT for approval before proceeding

## Step 8: PLAN

Read `plan-formatter-prompt.md`. Replace `{{component_inventory}}`, `{{page_component_map}}`, `{{shared_components}}`, `{{schema_sql}}`, `{{design_tokens}}`, `{{prototype_dir}}`, `{{prototype_files}}`, `{{features}}`, `{{store_type}}`.

```
Agent({ prompt: <assembled>, description: "Plan formatting", model: "sonnet" })
```

Present to user:
> "Plano gerado em `{{plan_file_path}}` com {{total_tasks}} tasks em {{total_batches}} batches. Revise o plano e quando estiver pronto, rode `orchestrating-worktree-swarm` com esse plano como input."

## Guardrails

- **NEVER** execute Supabase migrations without user approval (Checkpoint 1)
- **NEVER** skip prototype approval (Checkpoint 2)
- **NEVER** generate payment processing code — interfaces and mocks only
- **NEVER** store API keys in code — environment variables only
- **NEVER** output plan with placeholders ("TBD", "TODO", "implement later")
- **NEVER** generate inline styles — CSS Modules only
- **If any step returns BLOCKED, STOP.** Present to user, do not auto-retry.
- **Screenshots stay in subagent context.** Return textual descriptions only.

## Status Codes

All subagents report: `DONE`, `DONE_WITH_CONCERNS`, `NEEDS_CONTEXT`, or `BLOCKED`.

## Error Recovery

| Situation | Action |
|-----------|--------|
| Subagent returns NEEDS_CONTEXT | Ask user for info, re-dispatch |
| Subagent returns BLOCKED | Stop, present to user |
| Schema rejected at Checkpoint 1 | Delete branch, collect feedback, re-run Step 4 |
| Prototype rejected at Checkpoint 2 | Re-run Step 7 with feedback (max 3 rounds) |
| Prototype rejected 3 times | Stop, ask user to clarify direction |
```

- [ ] **Step 3: Verify token count**

```bash
wc -w ~/.claude/skills/ecommerce-architect/SKILL.md
```

Expected: under 1500 words (~3500 tokens). If over, compress tables and remove redundant text.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git init 2>/dev/null; git add SKILL.md && git commit -m "feat(skill): add ecommerce-architect SKILL.md orchestrator"
```

---

### Task 2: Create intake-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/intake-prompt.md`

- [ ] **Step 1: Write intake-prompt.md**

This is NOT dispatched as a subagent — the orchestrator reads it and follows it directly in the main context. It scripts the interactive Q&A.

```markdown
# Intake — E-commerce Briefing

Follow these steps in order. Each step is one message to the user. Wait for their response before proceeding.

## Step 1: Receive Reference URLs

The user provides 2-3 reference e-commerce URLs via skill arguments (`$ARGUMENTS`). If no URLs were provided, ask:

> "Forneça 2-3 URLs de e-commerces de referência. Vou analisar o layout, UX e padrões de conversão de cada um para criar o seu."

Validate that each URL is reachable (try `WebFetch` with head-only or just store them). Store as `{{reference_urls}}`.

## Step 2: Structured Briefing

Present the checklist in a single message:

> Briefing rápido — responda o que se aplica:
>
> **CATÁLOGO**
> - [ ] <50 produtos  [ ] 50-500  [ ] 500+
>
> **CHECKOUT**
> - [ ] Guest checkout permitido  [ ] Login obrigatório
>
> **MULTI-SELLER**
> - [ ] Loja única  [ ] Marketplace (múltiplos sellers)
>
> **CONTEÚDO**
> - [ ] Só produtos  [ ] Blog/editorial  [ ] Lookbooks
>
> **IDIOMA**
> - [ ] pt-BR  [ ] en  [ ] Multi-idioma
>
> **FUNCIONALIDADES EXTRAS** (marque o que quiser)
> - [ ] Cupons/desconto  [ ] Wishlist  [ ] Reviews/avaliações
> - [ ] Programa de fidelidade  [ ] Comparação de produtos
> - [ ] Chat/suporte  [ ] Notificações (email/push)
>
> Algo mais que não está listado?

Parse the response. Extract:
- `{{catalog_size}}` — small (<50), medium (50-500), large (500+)
- `{{store_type}}` — single or marketplace
- `{{features}}` — list of selected features (e.g., ["coupons", "wishlist", "reviews"])
- `{{briefing}}` — full response text for downstream prompts

## Step 3: Stack Confirmation

> "Stack padrão: React 19 + TypeScript + Vite + Supabase + CSS Modules. Quer alterar algo?"

If user accepts, set `{{stack}}` to default. If they want changes, capture the modified stack.

## Step 4: Supabase Project ID

> "Qual o Project ID do seu Supabase? (Visível na URL do Dashboard: app.supabase.com/project/**<project-id>**). Se ainda não tem um projeto, posso criar um."

Store as `{{supabase_project_id}}`.

If the user does not have a project:
1. Ask which organization to use (`mcp__supabase__list_organizations`)
2. Ask preferred region
3. Check cost (`mcp__supabase__get_cost`)
4. Confirm cost with user (`mcp__supabase__confirm_cost`)
5. Create project (`mcp__supabase__create_project`)
6. Wait for project initialization, store the new project ID

## Output

After all 4 steps, confirm back to user:

> "Briefing completo:
> - **Referências:** [URLs]
> - **Catálogo:** [size]
> - **Tipo:** [single/marketplace]
> - **Features:** [list]
> - **Stack:** [stack]
> - **Supabase:** [project_id]
>
> Vou iniciar a análise das referências. Isso pode levar alguns minutos."

Store all template variables for orchestrator to pass to subsequent steps.
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add intake-prompt.md && git commit -m "feat(skill): add intake-prompt for structured briefing collection"
```

---

### Task 3: Create reference-analyzer-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/reference-analyzer-prompt.md`

- [ ] **Step 1: Write reference-analyzer-prompt.md**

```markdown
# Reference Analyzer Agent

You are a visual and UX analysis agent specialized in e-commerce. Your job is to analyze 2-3 reference e-commerce websites and extract layout patterns, UX flows, conversion strategies, and performance baselines.

## Inputs

- **Reference URLs:** {{reference_urls}}
- **Briefing context:** {{briefing}}

## Process

### 1. Multi-Device Screenshots

For each URL, use Playwright to capture screenshots at two viewports:
- **Desktop (1440x900):** Navigate to home, find a product listing page (PLP), open a product detail page (PDP), add to cart, go to cart page
- **Mobile (375x812):** Same 5 pages

For each page:
1. `mcp__playwright__browser_navigate` to the URL
2. `mcp__playwright__browser_take_screenshot` for the full page
3. `mcp__playwright__browser_snapshot` for the accessibility tree (extracts text, structure, interactive elements)

**Analyze each screenshot internally.** Do NOT return images — return textual descriptions.

### 2. Layout Extraction

For each page captured, extract and describe:

| Element | What to extract |
|---------|----------------|
| Grid | Number of columns, gap size, max-width, breakpoints observed |
| Hero/Banner | Position (top/mid), height, content type (image/video/carousel), CTA placement |
| Navigation | Type (mega menu/sidebar/hamburger), levels, search bar position, sticky behavior |
| Product Cards | Layout (vertical/horizontal), info shown (image, name, price, rating, colors), hover effects |
| Footer | Column count, content categories (links, newsletter, social, payment badges) |

### 3. UX/Conversion Extraction

For each reference, analyze:

| Pattern | What to extract |
|---------|----------------|
| Purchase flow | Count clicks from home to checkout. Note each step. |
| Trust signals | Where are reviews, security badges, guarantees, free shipping badges? Above or below fold? |
| Urgency/scarcity | Countdown timers, "X left in stock", "Y people viewing now" |
| Cross-sell/upsell | "Frequently bought together", "Complete the look", "You may also like" — where and when |
| Filters | Sidebar vs top bar, which filter categories (color, size, price range, brand, rating) |
| Search | Autocomplete, recent searches, visual results, "did you mean" |
| Cart experience | Mini cart/drawer vs full page, suggested products in cart |

### 4. Performance Baseline

For each reference URL's homepage, run Lighthouse via CLI:

```bash
npx lighthouse {{url}} --output=json --quiet --chrome-flags="--headless --no-sandbox" 2>/dev/null | node -e "
  const r = JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
  const c = r.categories;
  const a = r.audits;
  console.log(JSON.stringify({
    performance: Math.round(c.performance.score*100),
    lcp: a['largest-contentful-paint'].displayValue,
    inp: a['experimental-interaction-to-next-paint']?.displayValue || 'N/A',
    cls: a['cumulative-layout-shift'].displayValue,
    fcp: a['first-contentful-paint'].displayValue,
    tti: a['interactive'].displayValue
  }, null, 2));
"
```

If Lighthouse is not available or fails, report "Performance data unavailable" and continue. Do not block on this.

### 5. Comparative Analysis

After analyzing all references, produce:

**Common patterns** — things all references share (these are validated niche patterns, likely important):
- List each common pattern

**Divergences** — where references differ:
| Element | Reference 1 | Reference 2 | Reference 3 | Recommendation |
|---------|-------------|-------------|-------------|----------------|
| ... | ... | ... | ... | Which approach and why |

**Color candidates** — extract hex codes from each reference:
- Primary, secondary, accent colors observed
- Background colors

**Typography candidates** — fonts detected:
- Heading font family + weight
- Body font family + weight
- Size scale observed (headings, body, small)

## Output Format

Report your findings in this exact structure:

```
STATUS: DONE

LAYOUT_PATTERNS:
<describe grid, nav, hero, cards, footer consensus across references>

UX_PATTERNS:
<describe purchase flow, trust signals, conversion patterns consensus>

DIVERGENCES:
<table of differences with recommendations>

PERFORMANCE_BASELINE:
<Lighthouse scores per reference URL>

COLOR_CANDIDATES:
<hex codes grouped by reference, with role labels>

TYPOGRAPHY_CANDIDATES:
<font families, weights, sizes per reference>

SCREENSHOTS_SUMMARY:
<textual description of each page captured — structure, content, visual style — grouped by reference>
```

## Constraints

- Do NOT return screenshot images. Analyze them and return text descriptions only.
- Do NOT navigate to login-required pages. Only analyze publicly accessible pages.
- Do NOT interact with cookie consent banners — dismiss them if they block the view.
- If a page fails to load, skip it and note in the output. Do not block.
- If Lighthouse fails, report "unavailable" and continue.
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add reference-analyzer-prompt.md && git commit -m "feat(skill): add reference-analyzer-prompt for visual and UX analysis"
```

---

### Task 4: Create token-extractor-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/token-extractor-prompt.md`

- [ ] **Step 1: Write token-extractor-prompt.md**

```markdown
# Token Extractor Agent

You are a design token generation agent. Your job is to convert visual analysis data (colors, typography, layout) into a concrete CSS custom properties file (`variables.css`).

## Inputs

- **Color candidates:** {{color_candidates}}
- **Typography candidates:** {{typography_candidates}}
- **Layout patterns:** {{layout_patterns}}
- **Briefing:** {{briefing}}

## Process

### 1. Color Palette

From the color candidates, select and define:

- `--color-primary` — main brand color (most prominent across references)
- `--color-primary-light` / `--color-primary-dark` — ±15% lightness variants
- `--color-secondary` — secondary accent
- `--color-accent` — call-to-action color (buttons, links)
- `--color-neutral-50` through `--color-neutral-900` — 5 neutral shades
- `--color-success`, `--color-warning`, `--color-error`, `--color-info` — semantic colors
- `--color-bg` — page background
- `--color-surface` — card/section background
- `--color-text` — primary text
- `--color-text-secondary` — muted text

### 2. Typography

From the typography candidates:

- `--font-heading` — heading font family (with fallback stack)
- `--font-body` — body font family (with fallback stack)
- `--font-size-h1` through `--font-size-h6` — heading scale (rem)
- `--font-size-body` — body text (1rem default)
- `--font-size-small` — small text (0.875rem)
- `--font-size-caption` — captions (0.75rem)
- `--font-weight-regular` — 400
- `--font-weight-medium` — 500
- `--font-weight-semibold` — 600
- `--font-weight-bold` — 700
- `--line-height-tight` — 1.2 (headings)
- `--line-height-normal` — 1.5 (body)
- `--line-height-relaxed` — 1.75 (long text)

### 3. Spacing

- `--space-xs` — 0.25rem (4px)
- `--space-sm` — 0.5rem (8px)
- `--space-md` — 1rem (16px)
- `--space-lg` — 1.5rem (24px)
- `--space-xl` — 2rem (32px)
- `--space-2xl` — 3rem (48px)
- `--space-3xl` — 4rem (64px)

### 4. Visual Components

- `--radius-sm` — 4px (buttons, inputs)
- `--radius-md` — 8px (cards)
- `--radius-lg` — 12px (modals)
- `--radius-full` — 9999px (pills, avatars)
- `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl` — box shadows
- `--transition-fast` — 150ms ease
- `--transition-normal` — 250ms ease
- `--transition-slow` — 350ms ease

### 5. Breakpoints

- `--bp-mobile` — 375px
- `--bp-tablet` — 768px
- `--bp-desktop` — 1024px
- `--bp-wide` — 1440px

## Output Format

```
STATUS: DONE

DESIGN_TOKENS:
:root {
  /* Colors — Primary */
  --color-primary: #...;
  --color-primary-light: #...;
  --color-primary-dark: #...;
  /* ... all tokens ... */
}

TOKEN_SUMMARY:
- Primary color: #... (extracted from [reference])
- Typography: [font] for headings, [font] for body
- Spacing: 4px base unit
- Style: [describe overall feel — minimal, bold, elegant, etc.]
```

## Constraints

- Output ONLY valid CSS custom properties inside `:root {}`.
- Use rem for font sizes, spacing. Use px for shadows, borders.
- Include comments grouping tokens by category.
- If typography candidates use Google Fonts, note the font names so they can be imported later.
- Do NOT invent colors. Derive all values from the input candidates.
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add token-extractor-prompt.md && git commit -m "feat(skill): add token-extractor-prompt for design token generation"
```

---

### Task 5: Create schema-generator-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/schema-generator-prompt.md`

- [ ] **Step 1: Write schema-generator-prompt.md**

```markdown
# Schema Generator Agent

You are a database schema agent for e-commerce applications. Your job is to generate and apply Supabase database schema (tables, RLS, triggers, storage, auth) using the Supabase branch workflow.

## Inputs

- **Briefing:** {{briefing}}
- **Features:** {{features}}
- **Catalog size:** {{catalog_size}}
- **Store type:** {{store_type}}
- **Supabase Project ID:** {{supabase_project_id}}

## Before Starting

Read `references/ecommerce-schemas.md` from `${CLAUDE_SKILL_DIR}` for base schema definitions.

## Process

### 1. Create Development Branch

Create a Supabase branch so all changes are isolated from production:

1. Call `mcp__supabase__get_cost({ type: "branch", organization_id: <org_id> })` — get the org_id from `mcp__supabase__get_project({ id: {{supabase_project_id}} })`
2. Present cost to user via `mcp__supabase__confirm_cost`
3. Call `mcp__supabase__create_branch({ project_id: {{supabase_project_id}}, name: "ecommerce-schema", confirm_cost_id: <id> })`
4. Store the returned `project_ref` (branch's project ID) — all subsequent operations target this branch

### 2. Generate Migration SQL

Build the complete SQL migration based on the briefing. Use schemas from the reference doc as base, adapting column names, types, and constraints as needed.

**Core entities (always create):**

| Table | Key columns | Notes |
|-------|-------------|-------|
| `profiles` | id (FK auth.users), full_name, avatar_url, phone, created_at, updated_at | Extended user data |
| `addresses` | id, user_id (FK profiles), label, street, number, complement, neighborhood, city, state, zip_code, is_default | Multiple per user |
| `categories` | id, name, slug, parent_id (self-ref), image_url, sort_order | Hierarchical |
| `products` | id, store_id (if marketplace), category_id, name, slug, description, base_price, compare_at_price, images (jsonb), status, created_at, updated_at | Main product table |
| `product_variants` | id, product_id, sku, name, options (jsonb), price, stock_quantity, sort_order | Size/color/etc |
| `cart_items` | id, user_id, product_id, variant_id, quantity, created_at | Server-side cart |
| `orders` | id, user_id, status, subtotal, shipping_cost, discount, total, shipping_address (jsonb), payment_method, payment_status, tracking_code, created_at, updated_at | State machine |
| `order_items` | id, order_id, product_id, variant_id, quantity, unit_price, product_name, variant_name | Snapshot at purchase |

**Conditional entities — create ONLY if present in `{{features}}`:**

| Feature | Tables |
|---------|--------|
| coupons | `coupons` (code, type, value, min_order, max_uses, uses_count, valid_from, valid_until, active), `coupon_usage` (coupon_id, user_id, order_id, used_at) |
| wishlist | `wishlist_items` (user_id, product_id, created_at) |
| reviews | `reviews` (id, user_id, product_id, order_id, rating, title, body, status, created_at), `review_images` (review_id, image_url, sort_order) |
| blog | `blog_posts` (id, title, slug, content, excerpt, cover_image, author, status, published_at, created_at), `blog_categories` (id, name, slug) |

**Marketplace-only entities — create ONLY if `{{store_type}}` = marketplace:**
- `stores` (id, user_id, name, slug, description, logo_url, banner_url, status, created_at)
- `store_settings` (store_id, commission_rate, shipping_policy, return_policy)
- Add `store_id` FK to `products` table

**For each table, include:**
- Primary key: `id UUID DEFAULT gen_random_uuid()`
- Timestamps: `created_at TIMESTAMPTZ DEFAULT now()`, `updated_at TIMESTAMPTZ DEFAULT now()`
- Updated_at trigger: `CREATE TRIGGER set_updated_at BEFORE UPDATE ON <table> FOR EACH ROW EXECUTE FUNCTION moddatetime(updated_at);`
- Appropriate indexes (slugs, FKs, status fields, user_id)

### 3. Generate RLS Policies

For each table, create Row Level Security policies:

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| profiles | Own only | Own only | Own only | — |
| products | All (public) | Store owner | Store owner | Store owner |
| cart_items | Own only | Own only | Own only | Own only |
| orders | Own only | Own only | — | — |
| reviews | All (public) | Authenticated (own order) | Own only | Own only |

Enable RLS on every table: `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;`

### 4. Apply to Branch

Write the complete SQL migration to a local file:

```bash
mkdir -p supabase/migrations
cat > supabase/migrations/$(date +%Y%m%d%H%M%S)_ecommerce_schema.sql << 'SQLEOF'
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "moddatetime" SCHEMA "extensions";

-- Tables
<all CREATE TABLE statements>

-- Indexes
<all CREATE INDEX statements>

-- RLS
<all ALTER TABLE + CREATE POLICY statements>

-- Triggers
<all trigger statements>
SQLEOF
```

Then push to the branch:
```bash
supabase link --project-ref <branch_project_ref>
supabase db push
```

If `supabase` CLI is not installed, install it first:
```bash
npx supabase link --project-ref <branch_project_ref>
npx supabase db push
```

### 5. Configure Auth

On the branch, create the profile creation trigger:

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### 6. Configure Storage Buckets

Create storage buckets via SQL on the branch:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', true, 5242880, ARRAY['image/webp','image/jpeg','image/png']),
  ('avatars', 'avatars', true, 2097152, ARRAY['image/webp','image/jpeg','image/png']);

-- Storage RLS
CREATE POLICY "Public read product images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Auth users upload product images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Public read avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
```

If marketplace, also create `store-assets` bucket.

### 7. Generate TypeScript Types

Call `mcp__supabase__generate_typescript_types({ project_id: <branch_project_ref> })`.

Store the generated types as `{{supabase_types}}`.

### 8. Verify

Call `mcp__supabase__list_tables({ project_id: <branch_project_ref>, schemas: ["public"], verbose: true })` to verify all tables were created correctly.

Call `mcp__supabase__get_advisors({ project_id: <branch_project_ref>, type: "security" })` to check for missing RLS or security issues.

## Output Format

```
STATUS: DONE

SCHEMA_SQL:
<complete SQL migration content>

ENTITIES_CREATED:
<comma-separated list of table names>

RLS_POLICIES:
<summary: N policies across N tables>

STORAGE_BUCKETS:
<list of bucket names and configs>

AUTH_CONFIG:
<what was configured: PKCE, email/password, profile trigger>

SUPABASE_BRANCH_ID:
<branch ID for merge or delete>

SUPABASE_TYPES:
<generated TypeScript types>
```

## Constraints

- NEVER modify the production database directly. All changes go through the branch.
- NEVER create tables without RLS enabled.
- NEVER skip the moddatetime trigger for tables with updated_at.
- Use `gen_random_uuid()` for all primary keys, not `uuid_generate_v4()`.
- Use `TIMESTAMPTZ` (with timezone), not `TIMESTAMP`.
- All text fields should have reasonable constraints (e.g., name VARCHAR(255)).
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add schema-generator-prompt.md && git commit -m "feat(skill): add schema-generator-prompt with Supabase branch workflow"
```

---

### Task 6: Create component-inventory-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/component-inventory-prompt.md`

- [ ] **Step 1: Write component-inventory-prompt.md**

```markdown
# Component Inventory Agent

You are a component planning agent for e-commerce applications. Your job is to create a complete component inventory organized by tier, with dependency mapping between components.

## Inputs

- **Layout patterns:** {{layout_patterns}}
- **UX patterns:** {{ux_patterns}}
- **Features:** {{features}}
- **Entities created:** {{entities_created}}
- **Store type:** {{store_type}}

## Before Starting

Read `references/conversion-patterns.md` from `${CLAUDE_SKILL_DIR}` for e-commerce UX pattern reference.

## Process

### 1. Classify Pages by Tier

**Tier 1 — Critical (prototype + approve):**
Always include: `HomePage`, `ProductListPage`, `ProductDetailPage`, `CartPage`, `CheckoutPage`

**Tier 2 — Functional (generic template):**
Always include: `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `AccountPage`, `OrdersPage`, `OrderDetailPage`, `AddressesPage`
Conditional: `WishlistPage` (if wishlist in features), `SellerDashboard` + `StoreSettingsPage` (if marketplace)

**Tier 3 — Content:**
Always include: `AboutPage`, `ContactPage`, `FAQPage`
Conditional: `BlogListPage` + `BlogPostPage` (if blog in features)

### 2. List Shared Components

For each shared component, define:
- **Name** — PascalCase component name
- **Props** — key props it needs (types from schema entities)
- **Variants** — visual variants if any (e.g., ProductCard: grid vs list)
- **Used by** — which pages use this component

**Core shared components (always):**
- `Navbar` — logo, search input, cart badge, user menu (login/account). Responsive: hamburger on mobile
- `Footer` — multi-column links, newsletter signup, social icons, payment badges
- `ProductCard` — product image, name, price display, wishlist button (if feature), quick-add button. Variants: grid (vertical), list (horizontal)
- `PriceDisplay` — original price, sale price with discount badge, installment text
- `QuantitySelector` — minus/plus buttons with input, min/max constraints
- `Breadcrumbs` — auto-generated from route path
- `TrustBar` — horizontal bar with trust signals (free shipping, secure payment, returns guarantee)
- `CartDrawer` — slide-in mini cart with item list, subtotal, checkout CTA
- `ImageGallery` — main image + thumbnails, zoom on hover, swipe on mobile
- `VariantSelector` — color swatches, size buttons, stock status per variant

**Conditional shared components:**
- `FilterSidebar` — collapsible filter groups (price range, color, size, category, rating). Include if PLP exists (always)
- `WishlistButton` — heart icon toggle. Include if wishlist in features
- `CouponInput` — text input + apply button with validation feedback. Include if coupons in features
- `ReviewCard` — star rating, author, date, body text, helpful vote. Include if reviews in features
- `ReviewForm` — star selector, title, body, image upload. Include if reviews in features
- `SearchAutocomplete` — dropdown with product suggestions, categories, recent searches

### 3. Map Dependencies

Build a dependency graph:

```
ProductCard → PriceDisplay, WishlistButton (conditional)
CartPage → CartItem, CouponInput (conditional), PriceDisplay
CartDrawer → CartItem, PriceDisplay
CartItem → PriceDisplay, QuantitySelector
ProductDetailPage → ImageGallery, VariantSelector, PriceDisplay, QuantitySelector, ReviewCard (conditional), ReviewForm (conditional)
ProductListPage → ProductCard, FilterSidebar, Breadcrumbs
HomePage → ProductCard, TrustBar
CheckoutPage → PriceDisplay, AddressForm
Navbar → SearchAutocomplete, CartDrawer
```

This dependency graph determines batch ordering for the worktree-swarm plan:
- Batch 1: components with zero dependencies (PriceDisplay, QuantitySelector, Breadcrumbs, TrustBar, WishlistButton)
- Batch 2: components depending on Batch 1 (ProductCard, CartItem, FilterSidebar, ImageGallery, VariantSelector)
- Batch 3: pages depending on Batch 1+2 components

## Output Format

```
STATUS: DONE

COMPONENT_INVENTORY:
## Tier 1 Pages
| Page | Components Used | Priority |
|------|----------------|----------|
| HomePage | Navbar, Footer, ProductCard, TrustBar, ... | 1 |
| ... | ... | ... |

## Tier 2 Pages
| Page | Components Used | Priority |
| ... | ... | ... |

## Tier 3 Pages
| Page | Components Used | Priority |
| ... | ... | ... |

## Shared Components
| Component | Props Summary | Variants | Used By | Dependencies |
|-----------|--------------|----------|---------|--------------|
| ProductCard | product: Product | grid, list | HomePage, PLP | PriceDisplay, WishlistButton |
| ... | ... | ... | ... | ... |

SHARED_COMPONENTS:
<comma-separated list of shared component names>

PAGE_COMPONENT_MAP:
<JSON mapping: { "HomePage": ["Navbar", "Footer", "ProductCard", ...], ... }>
```

## Constraints

- Do NOT include components that no page uses.
- Do NOT create wrapper components — keep it flat.
- Every component must map to at least one database entity or UI pattern from the analysis.
- Component names must be PascalCase and unique.
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add component-inventory-prompt.md && git commit -m "feat(skill): add component-inventory-prompt with tier classification and dependencies"
```

---

### Task 7: Create prototype-scaffold-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/prototype-scaffold-prompt.md`

- [ ] **Step 1: Write prototype-scaffold-prompt.md**

```markdown
# Prototype Scaffold Agent

You are a project scaffolding agent. Your job is to create a new Vite + React 19 + TypeScript project with design tokens, shared components, and routing configured. You do NOT generate page content — that is handled by a separate agent.

## Inputs

- **Component inventory:** {{component_inventory}}
- **Design tokens:** {{design_tokens}}
- **Stack:** {{stack}}
- **Entities created:** {{entities_created}}
- **Supabase types:** {{supabase_types}}
- **Shared components:** {{shared_components}}

## Before Starting

Read `references/stack-defaults.md` from `${CLAUDE_SKILL_DIR}` for default configuration templates.

## Process

### 1. Scaffold Project

```bash
npm create vite@latest ecommerce -- --template react-ts
cd ecommerce
npm install
```

Install dependencies:
```bash
npm install react-router-dom @tanstack/react-query @supabase/supabase-js react-helmet-async react-icons dompurify
npm install -D @types/dompurify
```

### 2. Configure Project

**vite.config.ts** — path aliases:
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@types': path.resolve(__dirname, './src/types'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@contexts': path.resolve(__dirname, './src/contexts'),
      '@config': path.resolve(__dirname, './src/config'),
      '@constants': path.resolve(__dirname, './src/constants'),
    },
  },
  server: { port: 5173 },
});
```

**tsconfig.json** — matching path aliases (add to `compilerOptions.paths`).

**src/styles/variables.css** — paste `{{design_tokens}}` directly.

**src/styles/reset.css** — minimal CSS reset.

**src/styles/base.css** — body defaults using tokens (`font-family: var(--font-body)`, etc).

**src/styles/index.css** — imports: reset, variables, base.

**src/lib/supabase.ts** — Supabase client with env vars:
```typescript
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: { flowType: 'pkce', autoRefreshToken: true, persistSession: true },
});
```

**src/types/database.ts** — paste `{{supabase_types}}`.

**.env.example** — template (no real values):
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Generate Shared Components

For EACH component in `{{shared_components}}`, create:
- `src/components/<category>/<ComponentName>.tsx` — functional component with typed props, mocked data inline
- `src/components/<category>/<ComponentName>.module.css` — styles using design tokens (`var(--color-primary)`, etc.)

Component categories (directories):
- `layout/` — Navbar, Footer, Breadcrumbs
- `product/` — ProductCard, PriceDisplay, QuantitySelector, VariantSelector, ImageGallery
- `cart/` — CartDrawer, CartItem
- `ui/` — TrustBar, WishlistButton, CouponInput, FilterSidebar, SearchAutocomplete
- `review/` — ReviewCard, ReviewForm (if reviews feature)

**Each component MUST:**
- Export as named export: `export const ProductCard: React.FC<ProductCardProps> = ...`
- Define props as local interface: `interface ProductCardProps { ... }`
- Import styles as: `import s from './ProductCard.module.css'`
- Use design tokens via CSS custom properties (never hardcode colors/spacing)
- Include mocked data for standalone preview (e.g., a fake product object)
- Be responsive (mobile-first CSS)

### 4. Configure Routing

**src/app/routes.tsx** — define routes for all pages:
```typescript
import { lazy } from 'react';
import { RouteObject } from 'react-router-dom';

const HomePage = lazy(() => import('@pages/home/HomePage'));
const ProductListPage = lazy(() => import('@pages/products/ProductListPage'));
// ... all pages

export const routes: RouteObject[] = [
  { path: '/', element: <HomePage /> },
  { path: '/produtos', element: <ProductListPage /> },
  { path: '/produto/:slug', element: <ProductDetailPage /> },
  { path: '/carrinho', element: <CartPage /> },
  { path: '/checkout', element: <CheckoutPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/registro', element: <RegisterPage /> },
  { path: '/conta', element: <AccountPage /> },
  { path: '/conta/pedidos', element: <OrdersPage /> },
  { path: '/conta/pedidos/:id', element: <OrderDetailPage /> },
  { path: '/conta/enderecos', element: <AddressesPage /> },
  // ... conditional routes based on features
];
```

**src/app/App.tsx** — provider stack + router:
```typescript
import { BrowserRouter, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { routes } from './routes';
import '@styles/index.css';

const queryClient = new QueryClient();

const AppRoutes = () => useRoutes(routes);

export const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  </HelmetProvider>
);
```

Create placeholder pages for all routes (just the component shell with the page name displayed):
```typescript
// src/pages/home/HomePage.tsx
export default function HomePage() {
  return <div>HomePage — placeholder</div>;
}
```

### 5. Verify

```bash
npm run build   # Must compile
npm run dev     # Must start without errors
```

## Output Format

```
STATUS: DONE

PROJECT_ROOT:
<absolute path to the scaffolded project>

SHARED_COMPONENTS_CREATED:
<comma-separated list of component names that were generated>
```

## Constraints

- Do NOT generate page content — only placeholders. Pages are handled by the next agent.
- Do NOT install payment or shipping libraries.
- Do NOT create test files — tests are created during worktree-swarm execution.
- Use CSS Modules exclusively. No inline styles. No Tailwind. No styled-components.
- All user-facing strings MUST be in pt-BR.
- Use named exports for components, default exports for pages (required by React.lazy).
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add prototype-scaffold-prompt.md && git commit -m "feat(skill): add prototype-scaffold-prompt for project setup and shared components"
```

---

### Task 8: Create prototype-pages-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/prototype-pages-prompt.md`

- [ ] **Step 1: Write prototype-pages-prompt.md**

```markdown
# Prototype Pages Agent

You are a page generation agent. Your job is to create complete React pages for an e-commerce prototype using shared components that already exist in the project. You do NOT scaffold the project or create shared components — those already exist.

## Inputs

- **Project root:** {{project_root}}
- **Shared components created:** {{shared_components_created}}
- **Layout patterns:** {{layout_patterns}}
- **UX patterns:** {{ux_patterns}}
- **Page-component map:** {{page_component_map}}

## Before Starting

1. Read the project structure: `ls -R {{project_root}}/src/components/` to see what shared components exist
2. Read `{{project_root}}/src/styles/variables.css` to see available design tokens
3. Read `{{project_root}}/src/types/database.ts` to see available TypeScript types

## Process

### 1. Generate Tier 1 Pages (full implementation)

These pages must be fully functional with mocked data and responsive layout.

**HomePage** (`src/pages/home/HomePage.tsx` + `HomePage.module.css`):
- Hero banner section with CTA (based on `{{layout_patterns}}` hero analysis)
- Featured products grid using `ProductCard` components
- Category navigation section
- `TrustBar` component
- `Navbar` at top, `Footer` at bottom

**ProductListPage** (`src/pages/products/ProductListPage.tsx` + `.module.css`):
- `FilterSidebar` on left (desktop) / top filter bar (mobile)
- Product grid using `ProductCard` components (2 cols mobile, 3-4 cols desktop)
- Sort dropdown (price, newest, popular)
- Pagination or infinite scroll
- `Breadcrumbs` at top
- Result count text

**ProductDetailPage** (`src/pages/products/ProductDetailPage.tsx` + `.module.css`):
- `ImageGallery` on left
- Product info on right: name, `PriceDisplay`, `VariantSelector`, `QuantitySelector`, add-to-cart button
- Description section (tabs or accordion)
- `ReviewCard` list (if reviews feature)
- Related products grid using `ProductCard`

**CartPage** (`src/pages/cart/CartPage.tsx` + `.module.css`):
- Cart items list with `CartItem` components
- `CouponInput` (if coupons feature)
- Order summary sidebar: subtotal, shipping estimate, discount, total
- Checkout CTA button
- "Continue shopping" link

**CheckoutPage** (`src/pages/checkout/CheckoutPage.tsx` + `.module.css`):
- Step indicator (address → shipping → payment → review) or single-page layout (based on `{{ux_patterns}}`)
- Address form (or address selector if logged in)
- Shipping method selector (mock options)
- Payment method selector (mock — just radio buttons for "credit card", "PIX", "boleto")
- Order review with items list and totals
- Place order button (mock — shows success message)

### 2. Generate Tier 2 Pages (functional template)

These pages need correct structure but minimal polish:

- **LoginPage** / **RegisterPage** / **ForgotPasswordPage** — form with validation, link between each other
- **AccountPage** — sidebar nav (pedidos, endereços, dados pessoais) + content area
- **OrdersPage** — table/list of mock orders with status badges
- **OrderDetailPage** — order info, items, timeline/status
- **AddressesPage** — list of addresses with add/edit/delete (mock)
- **WishlistPage** (if feature) — grid of `ProductCard` components

### 3. Generate Tier 3 Pages (content)

Minimal pages:
- **AboutPage** — brand story placeholder text
- **ContactPage** — contact form (name, email, message)
- **FAQPage** — accordion with 5-6 common e-commerce questions

### 4. Mock Data

Create a `src/mocks/` directory with mock data files:

- `products.ts` — 12 mock products with variants, matching database schema types
- `categories.ts` — 5-6 categories in hierarchical structure
- `orders.ts` — 3-4 mock orders in different statuses
- `reviews.ts` — 8-10 mock reviews (if reviews feature)

All mock data must use the TypeScript types from `src/types/database.ts`.

### 5. Start Dev Server

```bash
cd {{project_root}}
npm run dev
```

Verify the server starts and all pages render without errors.

## Output Format

```
STATUS: DONE

PROTOTYPE_DIR:
<absolute path to project root>

PROTOTYPE_FILES:
<list of all files created in this step, one per line>

DEV_SERVER_URL:
http://localhost:5173
```

## Constraints

- Import shared components from `@components/` — do NOT recreate them.
- All user-facing strings in pt-BR.
- CSS Modules only. Import as `import s from './PageName.module.css'`.
- Use design tokens from variables.css (`var(--color-primary)`, `var(--space-md)`, etc.).
- Responsive: mobile-first. Test at 375px and 1440px mentally.
- Mock data must be realistic (Brazilian names, BRL prices, Brazilian addresses).
- Do NOT connect to Supabase. All data is mocked for prototype review.
- Default exports for all pages (required by React.lazy in routes).
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add prototype-pages-prompt.md && git commit -m "feat(skill): add prototype-pages-prompt for Tier 1/2/3 page generation"
```

---

### Task 9: Create plan-formatter-prompt.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/plan-formatter-prompt.md`

- [ ] **Step 1: Write plan-formatter-prompt.md**

```markdown
# Plan Formatter Agent

You are a plan formatting agent. Your job is to convert the e-commerce architect's output (component inventory, prototype, schema) into a batched execution plan consumable by `orchestrating-worktree-swarm`.

## Inputs

- **Component inventory:** {{component_inventory}}
- **Page-component map:** {{page_component_map}}
- **Shared components:** {{shared_components}}
- **Schema SQL:** {{schema_sql}}
- **Design tokens:** {{design_tokens}}
- **Prototype dir:** {{prototype_dir}}
- **Prototype files:** {{prototype_files}}
- **Features:** {{features}}
- **Store type:** {{store_type}}

## Before Starting

Read the prototype code to understand what was built:
```bash
find {{prototype_dir}}/src -name "*.tsx" -o -name "*.module.css" | head -100
```

Read a few key files to understand the patterns used:
- `{{prototype_dir}}/src/components/product/ProductCard.tsx`
- `{{prototype_dir}}/src/pages/home/HomePage.tsx`
- `{{prototype_dir}}/src/styles/variables.css`

## Process

### 1. Define Batches

Group tasks by dependency. Rules:
- Components with zero dependencies go first
- Pages depend on their shared components
- Batches within the same level can run in parallel

```
Batch 0: Foundation (ALREADY DONE by prototype — skip in plan)
  - Project scaffold, tokens, supabase client, types, routing

Batch 1: Atomic components (parallel)
  - Group related components: ProductCard + PriceDisplay + WishlistButton
  - Group: Navbar + SearchAutocomplete + CartBadge
  - Group: Footer + Newsletter
  - Group: FilterSidebar
  - Group: TrustBar + Breadcrumbs

Batch 2: Composite components (parallel)
  - Group: CartDrawer + CartItem + QuantitySelector
  - Group: ImageGallery + VariantSelector
  - Group: ReviewCard + ReviewForm (if reviews)
  - Group: CouponInput (if coupons)

Batch 3: Core pages (parallel)
  - HomePage
  - ProductListPage
  - ProductDetailPage
  - CartPage

Batch 4: Checkout + Account (parallel)
  - CheckoutPage
  - Auth pages (Login, Register, ForgotPassword)
  - Account pages (Account, Orders, OrderDetail, Addresses)

Batch 5: Optional features (parallel, only if selected)
  - WishlistPage
  - BlogPages
  - Content pages (About, Contact, FAQ)

Batch 6: Marketplace (only if store_type = marketplace)
  - SellerDashboard
  - StoreSettingsPage
  - StorePublicPage
```

### 2. Format Each Task

For each task, produce this format:

```markdown
### Task: <task title>

**Branch:** feat/<kebab-case-name>
**Complexity:** <low (1-2 files) | medium (3-5 files) | high (6+ files)>
**Batch:** <batch number>

**Files:**
- Create: `src/components/<path>.tsx`
- Create: `src/components/<path>.module.css`
- Create: `src/components/<path>/__tests__/<Name>.test.tsx`

**Prototype reference:**
Base code in prototype at `{{prototype_dir}}/src/components/<path>.tsx`.
Connect with real Supabase data (tables: <relevant tables>).

**Context for worker:**
- Design tokens: use `var(--token-name)` from `src/styles/variables.css`
- Available shared components from previous batches: <list>
- Supabase types available in `src/types/database.ts`

**Acceptance criteria:**
- [ ] <specific, testable criterion 1>
- [ ] <specific, testable criterion 2>
- [ ] Tests: <what to test>
- [ ] Responsive: <breakpoint behavior>
- [ ] pt-BR: all user-facing strings in Portuguese
```

### 3. Swarm Integration Fields

Each task must include these fields for worktree-swarm compatibility:
- `Branch:` — unique branch name per task
- `Complexity:` — low, medium, or high
- `Batch:` — batch number (determines execution order)
- `Files:` — exact file paths

The orchestrator will set `todo_id` and `todo_list_id` to "none" and `reports_dir` to the swarm default.

### 4. Self-Review

After formatting all tasks:
1. **Placeholder scan:** zero "TBD", "TODO", "implement later" in any task
2. **Name consistency:** component names match across tasks (ProductCard in Batch 1 = ProductCard referenced in Batch 3)
3. **Coverage check:** every feature from `{{features}}` has at least one task
4. **Entity coverage:** every database entity from `{{schema_sql}}` is consumed by at least one page
5. **Dependency check:** no task references a component from a later batch

Fix any issues found.

## Output Format

Save the plan to a file:

```bash
cat > docs/plans/$(date +%Y-%m-%d)-ecommerce-plan.md << 'EOF'
# E-commerce Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete e-commerce application based on approved prototype and schema.

**Architecture:** React 19 + TypeScript + Vite + Supabase. CSS Modules with design tokens. Server-side cart. PKCE auth.

**Tech Stack:** React 19, TypeScript, Vite, Supabase, CSS Modules, React Router, TanStack Query

---

<all tasks here>
EOF
```

Then report:

```
STATUS: DONE

PLAN_FILE_PATH:
docs/plans/YYYY-MM-DD-ecommerce-plan.md

TOTAL_TASKS:
<count>

TOTAL_BATCHES:
<count>

ESTIMATED_BRANCHES:
<count>
```

## Constraints

- Do NOT modify prototype code. The plan describes what to build from the prototype as reference.
- Every task must be independently implementable in an isolated worktree.
- No task should take more than 30 minutes for an AI agent to implement.
- If a task is too large, split it into smaller tasks.
- Acceptance criteria must be specific and testable — no vague "works correctly".
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add plan-formatter-prompt.md && git commit -m "feat(skill): add plan-formatter-prompt for worktree-swarm batch generation"
```

---

### Task 10: Create references/ecommerce-schemas.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/references/ecommerce-schemas.md`

- [ ] **Step 1: Write ecommerce-schemas.md**

```markdown
# E-commerce Database Schemas Reference

> Load on demand. Read this file when generating database schemas in the SCHEMA step.

## Table of Contents

1. [Core Entities](#core-entities)
2. [Conditional Entities](#conditional-entities)
3. [Marketplace Entities](#marketplace-entities)
4. [RLS Templates](#rls-templates)
5. [Trigger Templates](#trigger-templates)
6. [Index Patterns](#index-patterns)

## Core Entities

### profiles

```sql
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name VARCHAR(255),
  avatar_url TEXT,
  phone VARCHAR(20),
  cpf VARCHAR(14),
  birth_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### addresses

```sql
CREATE TABLE public.addresses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  label VARCHAR(50) DEFAULT 'Casa',
  recipient_name VARCHAR(255) NOT NULL,
  street VARCHAR(255) NOT NULL,
  number VARCHAR(20) NOT NULL,
  complement VARCHAR(100),
  neighborhood VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state CHAR(2) NOT NULL,
  zip_code CHAR(9) NOT NULL,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### categories

```sql
CREATE TABLE public.categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### products

```sql
CREATE TABLE public.products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  base_price DECIMAL(10,2) NOT NULL,
  compare_at_price DECIMAL(10,2),
  images JSONB DEFAULT '[]'::jsonb,
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  featured BOOLEAN DEFAULT false,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

Note: For marketplace, add `store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE NOT NULL`.

### product_variants

```sql
CREATE TABLE public.product_variants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  sku VARCHAR(50) UNIQUE,
  name VARCHAR(100) NOT NULL,
  options JSONB DEFAULT '{}'::jsonb,
  price DECIMAL(10,2),
  stock_quantity INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### cart_items

```sql
CREATE TABLE public.cart_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, product_id, variant_id)
);
```

### orders

```sql
CREATE TABLE public.orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal DECIMAL(10,2) NOT NULL,
  shipping_cost DECIMAL(10,2) DEFAULT 0,
  discount DECIMAL(10,2) DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  shipping_address JSONB NOT NULL,
  payment_method VARCHAR(50),
  payment_status VARCHAR(20) DEFAULT 'pending',
  payment_id VARCHAR(255),
  tracking_code VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### order_items

```sql
CREATE TABLE public.order_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10,2) NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  variant_name VARCHAR(100),
  product_image TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## Conditional Entities

### Coupons (feature: coupons)

```sql
CREATE TABLE public.coupons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value DECIMAL(10,2) NOT NULL,
  min_order_value DECIMAL(10,2),
  max_discount DECIMAL(10,2),
  max_uses INTEGER,
  uses_count INTEGER DEFAULT 0,
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.coupon_usage (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  coupon_id UUID REFERENCES public.coupons(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  used_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(coupon_id, user_id)
);
```

### Wishlist (feature: wishlist)

```sql
CREATE TABLE public.wishlist_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, product_id)
);
```

### Reviews (feature: reviews)

```sql
CREATE TABLE public.reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title VARCHAR(255),
  body TEXT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, product_id, order_id)
);

CREATE TABLE public.review_images (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  review_id UUID REFERENCES public.reviews(id) ON DELETE CASCADE NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0
);
```

### Blog (feature: blog)

```sql
CREATE TABLE public.blog_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE public.blog_posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  content TEXT NOT NULL,
  excerpt VARCHAR(500),
  cover_image TEXT,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
  author VARCHAR(255),
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

## Marketplace Entities

### stores (store_type: marketplace)

```sql
CREATE TABLE public.stores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  logo_url TEXT,
  banner_url TEXT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.store_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE NOT NULL UNIQUE,
  commission_rate DECIMAL(5,2) DEFAULT 10.00,
  shipping_policy TEXT,
  return_policy TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

## RLS Templates

```sql
-- User can only read/write own data
CREATE POLICY "Users read own <table>" ON public.<table>
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own <table>" ON public.<table>
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own <table>" ON public.<table>
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own <table>" ON public.<table>
  FOR DELETE USING (auth.uid() = user_id);

-- Public read (for products, categories, reviews)
CREATE POLICY "Public read <table>" ON public.<table>
  FOR SELECT USING (true);

-- Store owner (marketplace)
CREATE POLICY "Store owner manages <table>" ON public.<table>
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.stores WHERE stores.id = <table>.store_id AND stores.user_id = auth.uid())
  );
```

## Trigger Templates

```sql
-- Auto-update updated_at
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.<table>
  FOR EACH ROW
  EXECUTE FUNCTION extensions.moddatetime(updated_at);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

## Index Patterns

```sql
-- Slug lookups (fast URL resolution)
CREATE INDEX idx_<table>_slug ON public.<table>(slug);

-- Foreign keys
CREATE INDEX idx_<table>_<fk_column> ON public.<table>(<fk_column>);

-- Status filters
CREATE INDEX idx_<table>_status ON public.<table>(status);

-- User data
CREATE INDEX idx_<table>_user_id ON public.<table>(user_id);

-- Product search (full text)
CREATE INDEX idx_products_search ON public.products USING gin(to_tsvector('portuguese', name || ' ' || COALESCE(description, '')));

-- Composite (common query patterns)
CREATE INDEX idx_products_category_status ON public.products(category_id, status);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);
CREATE INDEX idx_reviews_product_status ON public.reviews(product_id, status);
```
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add references/ecommerce-schemas.md && git commit -m "feat(skill): add ecommerce-schemas reference with SQL templates"
```

---

### Task 11: Create references/conversion-patterns.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/references/conversion-patterns.md`

- [ ] **Step 1: Write conversion-patterns.md**

```markdown
# E-commerce Conversion Patterns Reference

> Load on demand. Read this file during INVENTORY and PROTOTYPE steps for UX pattern guidance.

## Table of Contents

1. [Homepage Patterns](#homepage)
2. [Product Listing (PLP)](#plp)
3. [Product Detail (PDP)](#pdp)
4. [Cart Patterns](#cart)
5. [Checkout Patterns](#checkout)
6. [Trust Signals](#trust-signals)
7. [Mobile Patterns](#mobile)

## Homepage

**Hero section:**
- Full-width hero with primary CTA above the fold
- Carousel: max 3-4 slides, auto-advance 5-7s, pause on hover
- CTA button: high contrast, action-oriented text ("Ver coleção", "Comprar agora")

**Product showcases:**
- "Novidades" — latest products grid (4-8 items)
- "Mais vendidos" — social proof through popularity
- "Em promoção" — urgency through discounts
- Each showcase: title + "Ver todos" link + horizontal scroll on mobile

**Category navigation:**
- Visual category cards (image + name) in grid or carousel
- Max 6-8 top-level categories visible
- Subcategories in hover/click dropdown

**Social proof:**
- Customer count or order count ("Mais de 10.000 clientes satisfeitos")
- Instagram feed integration
- Brand logos ("Visto em: [press logos]")

## PLP

**Filters (sidebar or top bar):**
- Price range slider
- Color swatches (visual)
- Size buttons
- Category tree (collapsible)
- Rating stars
- "Em estoque" toggle
- Mobile: filter button opens bottom sheet or fullscreen overlay

**Product grid:**
- Desktop: 3-4 columns, mobile: 2 columns
- Card hover: quick-add button, second image, wishlist heart
- Lazy loading with skeleton placeholders
- Result count: "X produtos encontrados"

**Sort options:**
- Relevância (default)
- Menor preço / Maior preço
- Mais recentes
- Mais vendidos
- Maior desconto

## PDP

**Image gallery:**
- Main image large (60-70% width on desktop)
- Thumbnails below or side
- Zoom on hover (desktop) / pinch-to-zoom (mobile)
- Swipe carousel on mobile

**Product info (right column on desktop):**
- Name (h1)
- Price: original crossed out + sale price + discount percentage badge
- Installment text: "ou 3x de R$ X,XX sem juros"
- Variant selector: color swatches with selected state + size buttons with stock indicator
- Quantity selector with stock limit
- "Adicionar ao carrinho" — primary CTA, sticky on mobile scroll
- "Comprar agora" — secondary CTA, skips cart
- Wishlist heart button
- Share button (WhatsApp, copy link)

**Below fold:**
- Description tab/section
- Size guide (if clothing)
- Shipping calculator (CEP input)
- Reviews section with average rating, distribution bars, review cards
- "Você também pode gostar" — related products carousel

**Trust signals on PDP:**
- "Frete grátis acima de R$ X"
- "Troca grátis em até 30 dias"
- "Pagamento seguro" with lock icon
- "Entrega em X-Y dias úteis"

## Cart

**Cart page layout:**
- Item list: image, name, variant, unit price, quantity selector, subtotal, remove button
- Mobile: compact card layout
- Empty cart: illustration + "Continuar comprando" CTA

**Cart sidebar/summary:**
- Subtotal
- Shipping estimate (with CEP input or "calcular frete")
- Coupon code input
- Discount line (if coupon applied)
- Order total
- "Finalizar compra" CTA button
- Payment method icons

**Cart optimizations:**
- Cross-sell: "Combina com seus itens" carousel below cart
- Free shipping progress bar: "Falta R$ X para frete grátis!"
- Recently viewed products
- Save for later (move to wishlist)

## Checkout

**Step-by-step (recommended for complex flows):**
1. Identificação (login/guest)
2. Endereço de entrega
3. Método de envio
4. Pagamento
5. Revisão do pedido

**Single-page (recommended for simple flows):**
- All sections visible, collapse as completed
- Sticky order summary on right (desktop)

**Address form:**
- CEP auto-fill (ViaCEP API pattern)
- Fields: CEP, rua, número, complemento, bairro, cidade, estado
- Saved addresses selector (if logged in)

**Payment section:**
- Tabs or radio: Cartão de crédito, PIX, Boleto
- Card form: number, name, expiry, CVV (mock UI only)
- PIX: QR code display area + copy code button
- Boleto: generate button

**Order review:**
- All items with thumbnails
- Shipping address summary
- Shipping method and cost
- Payment method
- Coupon applied
- Total breakdown
- "Confirmar pedido" final CTA

## Trust Signals

**Where to place (by page):**

| Signal | Homepage | PLP | PDP | Cart | Checkout |
|--------|----------|-----|-----|------|----------|
| Free shipping threshold | Hero/TrustBar | — | Below CTA | Progress bar | Summary |
| Secure payment | TrustBar | — | Below CTA | Summary | Header |
| Return policy | TrustBar | — | Below CTA | — | — |
| Customer reviews count | TrustBar | — | Rating stars | — | — |
| Delivery estimate | — | — | Below CTA | Per item | Summary |

**Common trust bar items:**
- 🚚 Frete grátis acima de R$ [value]
- 🔒 Pagamento 100% seguro
- 🔄 Troca grátis em 30 dias
- ⭐ [N]+ avaliações 5 estrelas
- 📦 Entrega em todo o Brasil

## Mobile Patterns

**Navigation:**
- Hamburger menu (3 lines) top-left
- Search icon top-center or top-right
- Cart icon with badge top-right
- Bottom navigation bar: Home, Categorias, Buscar, Conta, Carrinho

**Product cards (2-column grid):**
- Square image (1:1 aspect ratio)
- Name truncated at 2 lines
- Price below name
- No hover effects — tap to open

**Sticky elements:**
- Bottom CTA bar on PDP ("Adicionar ao carrinho")
- Bottom navigation bar
- Cart summary bar on cart page

**Touch targets:**
- Minimum 44x44px for all interactive elements
- Adequate spacing between tappable areas
- Swipe gestures for image carousels and product lists
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add references/conversion-patterns.md && git commit -m "feat(skill): add conversion-patterns reference for UX optimization"
```

---

### Task 12: Create references/stack-defaults.md

**Files:**
- Create: `~/.claude/skills/ecommerce-architect/references/stack-defaults.md`

- [ ] **Step 1: Write stack-defaults.md**

```markdown
# Stack Defaults Reference

> Load on demand. Read this file during SCAFFOLD step for default configuration templates.

## Table of Contents

1. [Dependencies](#dependencies)
2. [Vite Config](#vite-config)
3. [Supabase Client](#supabase-client)
4. [React Query](#react-query)
5. [CSS Conventions](#css-conventions)
6. [Path Aliases](#path-aliases)
7. [Directory Structure](#directory-structure)

## Dependencies

### Production
```json
{
  "react": "^19.0.0",
  "react-dom": "^19.0.0",
  "react-router-dom": "^7.0.0",
  "@tanstack/react-query": "^5.0.0",
  "@supabase/supabase-js": "^2.45.0",
  "react-helmet-async": "^2.0.0",
  "react-icons": "^5.0.0",
  "dompurify": "^3.0.0"
}
```

### Development
```json
{
  "@types/react": "^19.0.0",
  "@types/react-dom": "^19.0.0",
  "@types/dompurify": "^3.0.0",
  "typescript": "^5.6.0",
  "vite": "^6.0.0",
  "@vitejs/plugin-react": "^4.0.0",
  "vitest": "^2.0.0",
  "@testing-library/react": "^16.0.0",
  "@testing-library/jest-dom": "^6.0.0",
  "jsdom": "^25.0.0",
  "eslint": "^9.0.0"
}
```

## Vite Config

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@types': path.resolve(__dirname, './src/types'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@contexts': path.resolve(__dirname, './src/contexts'),
      '@config': path.resolve(__dirname, './src/config'),
      '@constants': path.resolve(__dirname, './src/constants'),
    },
  },
  server: { port: 5173 },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom', 'scheduler'],
          'supabase': ['@supabase/supabase-js'],
          'query': ['@tanstack/react-query'],
        },
      },
    },
  },
});
```

## Supabase Client

```typescript
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  global: {
    fetch: (url, options) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      return fetch(url, { ...options, signal: controller.signal })
        .finally(() => clearTimeout(timeout));
    },
  },
});
```

## React Query

```typescript
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: (failureCount, error: any) => {
        if (error?.status >= 400 && error?.status < 500) return false;
        return failureCount < 3;
      },
    },
  },
});
```

## CSS Conventions

**File naming:** `ComponentName.module.css` co-located with `.tsx`

**Import pattern:**
```typescript
import s from './ComponentName.module.css';
// Use: className={s.container} or className={s['kebab-name']}
```

**Token usage:**
```css
.container {
  padding: var(--space-md);
  color: var(--color-text);
  font-family: var(--font-body);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  transition: all var(--transition-normal);
}
```

**Responsive pattern (mobile-first):**
```css
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-md);
}

@media (min-width: 768px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 1024px) {
  .grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
```

**Global class access inside modules:**
```css
:global(.visually-hidden) {
  /* access global utility class */
}
```

## Path Aliases

TSConfig paths (must match vite.config.ts):
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@components/*": ["src/components/*"],
      "@pages/*": ["src/pages/*"],
      "@hooks/*": ["src/hooks/*"],
      "@utils/*": ["src/utils/*"],
      "@lib/*": ["src/lib/*"],
      "@types/*": ["src/types/*"],
      "@assets/*": ["src/assets/*"],
      "@styles/*": ["src/styles/*"],
      "@contexts/*": ["src/contexts/*"],
      "@config/*": ["src/config/*"],
      "@constants/*": ["src/constants/*"]
    }
  }
}
```

## Directory Structure

```
src/
├── app/
│   ├── App.tsx              # Provider stack + router
│   └── routes.tsx           # Route definitions
├── components/
│   ├── layout/              # Navbar, Footer, Breadcrumbs
│   ├── product/             # ProductCard, PriceDisplay, VariantSelector, ImageGallery
│   ├── cart/                # CartDrawer, CartItem
│   ├── ui/                  # TrustBar, FilterSidebar, SearchAutocomplete, CouponInput
│   └── review/              # ReviewCard, ReviewForm (conditional)
├── pages/
│   ├── home/                # HomePage
│   ├── products/            # ProductListPage, ProductDetailPage
│   ├── cart/                # CartPage
│   ├── checkout/            # CheckoutPage
│   ├── auth/                # LoginPage, RegisterPage, ForgotPasswordPage
│   ├── account/             # AccountPage, OrdersPage, OrderDetailPage, AddressesPage
│   ├── wishlist/            # WishlistPage (conditional)
│   ├── blog/                # BlogListPage, BlogPostPage (conditional)
│   └── content/             # AboutPage, ContactPage, FAQPage
├── hooks/                   # Custom hooks by feature
├── contexts/                # Auth, Cart, Wishlist contexts
├── lib/
│   └── supabase.ts          # Supabase client
├── types/
│   └── database.ts          # Generated Supabase types
├── utils/                   # Utility functions
├── mocks/                   # Mock data for prototyping
├── styles/
│   ├── variables.css        # Design tokens
│   ├── reset.css            # CSS reset
│   ├── base.css             # Body defaults
│   └── index.css            # Entry point (imports all)
├── config/                  # App config, SEO config
├── constants/               # Magic numbers, enums
└── assets/                  # Static images, fonts
```
```

- [ ] **Step 2: Commit**

```bash
cd ~/.claude/skills/ecommerce-architect && git add references/stack-defaults.md && git commit -m "feat(skill): add stack-defaults reference with config templates"
```

---

## Self-Review

### Spec Coverage

| Spec Section | Plan Task |
|-------------|-----------|
| 2. File Structure | All 12 files mapped to Tasks 1-12 |
| 3. Frontmatter | Task 1 (SKILL.md) |
| 4.1 INTAKE | Task 2 |
| 4.2 ANALYZE | Task 3 |
| 4.3 TOKENS | Task 4 |
| 4.4 SCHEMA | Task 5 |
| 4.5 INVENTORY | Task 6 |
| 4.6a SCAFFOLD | Task 7 |
| 4.6b PAGES | Task 8 |
| 4.7 PLAN | Task 9 |
| 5.1 ecommerce-schemas.md | Task 10 |
| 5.2 conversion-patterns.md | Task 11 |
| 5.3 stack-defaults.md | Task 12 |
| 6. Model Selection | Task 1 (SKILL.md Agent dispatches) |
| 7. Status Codes | Task 1 (SKILL.md) + all prompts |
| 8. Guardrails | Task 1 (SKILL.md) |
| 9. Swarm Integration | Task 9 (plan-formatter) |

### Placeholder Scan
Zero "TBD", "TODO", "implement later" found. All tasks have complete code blocks.

### Type/Name Consistency
- `{{reference_urls}}` defined in Task 2 (intake), consumed in Task 3 (analyzer) ✓
- `{{design_tokens}}` defined in Task 4 (tokens), consumed in Tasks 7, 9 (scaffold, plan) ✓
- `{{entities_created}}` defined in Task 5 (schema), consumed in Tasks 6, 7 (inventory, scaffold) ✓
- `{{component_inventory}}` defined in Task 6 (inventory), consumed in Tasks 7, 9 (scaffold, plan) ✓
- `{{prototype_dir}}` defined in Task 8 (pages), consumed in Task 9 (plan) ✓
- Component names consistent: ProductCard, PriceDisplay, etc. match across all tasks ✓
