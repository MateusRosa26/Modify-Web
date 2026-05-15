# Pinterest Rich Pins + Prerender Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Pinterest Rich Pins work end-to-end by extending the existing Vercel Edge Middleware to emit full Pinterest Product Rich Pin meta tags + Schema.org Product JSON-LD, detect Pinterest crawler UA, and fix the description truncation bug flagged in SEO audit 2026-05-14.

**Architecture:** A Vercel Edge Middleware (`middleware.ts` at repo root) already intercepts crawler requests on product/store routes and returns a minimal HTML with Open Graph tags. The middleware is the "prerender" the SEO audit flagged as broken. We extend (not replace) it to: (1) include Pinterest in the crawler UA regex, (2) add Pinterest `product:*` meta tags + Schema.org JSON-LD Product to the emitted HTML, (3) fix mid-word description truncation, (4) fetch inventory in the existing Supabase query so `product:availability` reflects real stock. To enable unit testing while keeping the entry file in repo root (Vercel requirement), pure helpers move to `src/middleware/og-helpers.ts` and the root `middleware.ts` re-imports them.

**Tech Stack:** Vercel Edge Middleware (`@vercel/edge` already in deps), Supabase REST API (direct fetch with PostgREST query string), Vitest + jsdom for unit tests, plain string templating for HTML (no SSR framework).

---

## File Structure

- **Modify:** `middleware.ts` (repo root) — keep as the edge entry point, but import pure helpers from `src/middleware/og-helpers.ts`. Add Pinterest UA to regex, pass `ProductMeta` to HTML builder, fetch inventory in product query.
- **Create:** `src/middleware/og-helpers.ts` — pure functions extracted from `middleware.ts` (escapeHtml, buildOGHtml, formatPrice, matchNewProductUrl, matchNewStoreUrl, toAbsoluteImageUrl, truncateAtWord, CRAWLER_UA, GENDER_SLUGS, BASE_URL, DEFAULT_IMAGE).
- **Create:** `src/middleware/__tests__/og-helpers.test.ts` — vitest tests for every pure helper. Co-located per project convention.
- **Modify:** `vitest.config.ts:9` — extend `include` pattern (already covers `src/**` so no change needed; verify in Task 1).
- **No change:** `vercel.json` — middleware matcher stays in `middleware.ts` `export const config`.

---

## Task 1: Verify Vitest picks up new test path + establish baseline

**Files:**
- Read only: `vitest.config.ts`

- [ ] **Step 1: Read current Vitest include pattern**

Run: `cat vitest.config.ts`

Expected output contains: `include: ['src/**/*.{test,spec}.{ts,tsx}']`. If yes, no config change needed — tests under `src/middleware/__tests__/` will be picked up. If different, stop and ask user.

- [ ] **Step 2: Run baseline test suite to confirm it's green before changes**

Run: `npm run test -- --reporter=verbose 2>&1 | tail -20`

Expected: All existing tests pass (or familiar pre-existing failures listed). Note the count.

- [ ] **Step 3: Confirm `@vercel/edge` is installed**

Run: `node -e "console.log(require('@vercel/edge/package.json').version)"`

Expected: prints a version like `1.2.2`.

- [ ] **Step 4: Commit baseline note (skip — read-only step)**

No commit; this task is verification only.

---

## Task 2: Extract pure helpers to `src/middleware/og-helpers.ts` (no behavior change)

**Files:**
- Create: `src/middleware/og-helpers.ts`
- Modify: `middleware.ts` (replace inline helpers with imports)

**Goal of this task:** Make helpers testable. No functional change. Same HTML output for crawlers.

- [ ] **Step 1: Create `src/middleware/og-helpers.ts` with pure functions**

```typescript
// src/middleware/og-helpers.ts
// Pure helpers used by the root middleware.ts. No I/O, no fetch.

export const BASE_URL = 'https://www.modifybr.com.br';
export const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg`;

export const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot/i;

export const GENDER_TO_SLUG: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',
};

export const GENDER_SLUGS = ['moda', 'moda-feminina', 'moda-masculina', 'moda-unisex'];

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatPrice(price: number): string {
  return `R$ ${price.toFixed(2).replace('.', ',')}`;
}

export function toAbsoluteImageUrl(url: string, supabaseUrl: string): string {
  if (!url) return DEFAULT_IMAGE;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/storage/')) return `${supabaseUrl}${url}`;
  return `${supabaseUrl}/storage/v1/object/public/${url}`;
}

export function matchNewProductUrl(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 4) return null;
  if (!GENDER_SLUGS.includes(parts[0])) return null;
  const productSlug = parts[3];
  const shortIdMatch = productSlug.match(/-([a-f0-9]{8})$/);
  return shortIdMatch ? shortIdMatch[1] : null;
}

export function matchNewStoreUrl(pathname: string): string | null {
  const match = pathname.match(/^\/loja\/([^/]+)$/);
  return match ? match[1] : null;
}

export interface OGHtmlOpts {
  title: string;
  description: string;
  image: string;
  url: string;
  type?: string;
}

export function buildOGHtml(opts: OGHtmlOpts): string {
  const eTitle = escapeHtml(opts.title);
  const eDesc = escapeHtml(opts.description);
  const eImage = escapeHtml(opts.image);
  const eUrl = escapeHtml(opts.url);
  const ogType = opts.type || 'website';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${eTitle}</title>
  <meta name="description" content="${eDesc}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${eTitle}" />
  <meta property="og:description" content="${eDesc}" />
  <meta property="og:image" content="${eImage}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${eUrl}" />
  <meta property="og:site_name" content="Modify" />
  <meta property="og:locale" content="pt_BR" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${eTitle}" />
  <meta name="twitter:description" content="${eDesc}" />
  <meta name="twitter:image" content="${eImage}" />
  <link rel="canonical" href="${eUrl}" />
</head>
<body>
  <p><a href="${eUrl}">${eTitle}</a></p>
</body>
</html>`;
}
```

- [ ] **Step 2: Replace inline helpers in `middleware.ts` with imports**

Open `middleware.ts` and replace lines 1-89 (the constants + helper functions block — everything before `// ─── Resolve product URL nova ───`) with:

```typescript
import { next } from '@vercel/edge';
import {
  BASE_URL,
  DEFAULT_IMAGE,
  CRAWLER_UA,
  GENDER_TO_SLUG,
  GENDER_SLUGS,
  buildOGHtml,
  formatPrice,
  toAbsoluteImageUrl,
  matchNewProductUrl,
  matchNewStoreUrl,
} from './src/middleware/og-helpers';
```

Keep everything from `// ─── Resolve product URL nova ───` onwards unchanged.

- [ ] **Step 3: Run typecheck to confirm refactor is sound**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | head -20`

Expected: zero errors, or only pre-existing errors unrelated to middleware.

- [ ] **Step 4: Run build to confirm Vercel still finds middleware**

Run: `npm run build 2>&1 | tail -10`

Expected: build completes successfully, ends with `✓ built in ...`.

- [ ] **Step 5: Curl production-equivalent locally and confirm output is identical**

This is a refactor — output must be byte-identical to current production for crawler UAs. Quick sanity check (we cannot run `vercel dev` reliably in WSL; we trust the typecheck + build pass):

Run: `grep -c "buildOGHtml\|escapeHtml\|formatPrice" middleware.ts`

Expected: `0` (helpers are now imported, not redefined).

- [ ] **Step 6: Commit**

```bash
git add middleware.ts src/middleware/og-helpers.ts
git commit -m "refactor(middleware): extract pure helpers to src/middleware/og-helpers"
```

---

## Task 3: Baseline tests for pure helpers (TDD foundation)

**Files:**
- Create: `src/middleware/__tests__/og-helpers.test.ts`

- [ ] **Step 1: Write the baseline test file**

```typescript
// src/middleware/__tests__/og-helpers.test.ts
import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  formatPrice,
  toAbsoluteImageUrl,
  matchNewProductUrl,
  matchNewStoreUrl,
  buildOGHtml,
  CRAWLER_UA,
  DEFAULT_IMAGE,
} from '../og-helpers';

describe('escapeHtml', () => {
  it('escapes &, ", \', <, >', () => {
    expect(escapeHtml(`Tom & Jerry's "<best>"`)).toBe(
      'Tom &amp; Jerry&#039;s &quot;&lt;best&gt;&quot;'
    );
  });

  it('returns identical string when no special chars', () => {
    expect(escapeHtml('hello world')).toBe('hello world');
  });
});

describe('formatPrice', () => {
  it('formats integer to BRL with two decimals and comma', () => {
    expect(formatPrice(199)).toBe('R$ 199,00');
  });

  it('formats float with cents', () => {
    expect(formatPrice(199.9)).toBe('R$ 199,90');
  });
});

describe('toAbsoluteImageUrl', () => {
  const sb = 'https://abc.supabase.co';

  it('returns DEFAULT_IMAGE for empty input', () => {
    expect(toAbsoluteImageUrl('', sb)).toBe(DEFAULT_IMAGE);
  });

  it('passes through absolute https URLs', () => {
    expect(toAbsoluteImageUrl('https://cdn.example.com/x.webp', sb)).toBe(
      'https://cdn.example.com/x.webp'
    );
  });

  it('prefixes supabaseUrl to /storage/ paths', () => {
    expect(toAbsoluteImageUrl('/storage/v1/object/public/x.webp', sb)).toBe(
      'https://abc.supabase.co/storage/v1/object/public/x.webp'
    );
  });

  it('builds full storage URL for bare bucket paths', () => {
    expect(toAbsoluteImageUrl('bucket/x.webp', sb)).toBe(
      'https://abc.supabase.co/storage/v1/object/public/bucket/x.webp'
    );
  });
});

describe('matchNewProductUrl', () => {
  it('returns short id for valid product URL', () => {
    expect(
      matchNewProductUrl(
        '/moda-masculina/shorts-bermudas/bermuda-esportivo/shorts-tag-tactel-preto-mo1xdik7-1b43fa90'
      )
    ).toBe('1b43fa90');
  });

  it('returns null when gender slug is unknown', () => {
    expect(matchNewProductUrl('/random/x/y/slug-12345678')).toBeNull();
  });

  it('returns null when path depth != 4', () => {
    expect(matchNewProductUrl('/moda-feminina/cat/slug-12345678')).toBeNull();
  });

  it('returns null when short-id suffix missing', () => {
    expect(
      matchNewProductUrl('/moda-feminina/cat/sub/no-shortid')
    ).toBeNull();
  });
});

describe('matchNewStoreUrl', () => {
  it('returns slug for /loja/:slug', () => {
    expect(matchNewStoreUrl('/loja/crosswalk')).toBe('crosswalk');
  });

  it('returns null for nested store paths', () => {
    expect(matchNewStoreUrl('/loja/crosswalk/categoria')).toBeNull();
  });

  it('returns null for non-store path', () => {
    expect(matchNewStoreUrl('/produto/x')).toBeNull();
  });
});

describe('CRAWLER_UA', () => {
  it('matches Googlebot', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
  });

  it('matches facebookexternalhit', () => {
    expect(CRAWLER_UA.test('facebookexternalhit/1.1')).toBe(true);
  });

  it('does NOT match plain Mozilla browser UA', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')).toBe(false);
  });
});

describe('buildOGHtml', () => {
  const baseOpts = {
    title: 'Test Product',
    description: 'A nice product',
    image: 'https://example.com/img.webp',
    url: 'https://www.modifybr.com.br/x',
    type: 'product',
  };

  it('emits valid HTML5 doctype and pt-BR lang', () => {
    const html = buildOGHtml(baseOpts);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
  });

  it('includes og:type, og:title, og:description, og:image', () => {
    const html = buildOGHtml(baseOpts);
    expect(html).toContain('<meta property="og:type" content="product" />');
    expect(html).toContain('<meta property="og:title" content="Test Product" />');
    expect(html).toContain('<meta property="og:description" content="A nice product" />');
    expect(html).toContain('<meta property="og:image" content="https://example.com/img.webp" />');
  });

  it('escapes user-provided strings to prevent injection', () => {
    const html = buildOGHtml({ ...baseOpts, title: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('defaults og:type to website when type is omitted', () => {
    const { type, ...rest } = baseOpts;
    const html = buildOGHtml(rest);
    expect(html).toContain('<meta property="og:type" content="website" />');
  });
});
```

- [ ] **Step 2: Run the new tests, expect all to pass (these test current behavior, no new code yet)**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts`

Expected: all tests PASS. If any fail, it means the refactor in Task 2 was not byte-faithful — stop and reconcile before continuing.

- [ ] **Step 3: Commit**

```bash
git add src/middleware/__tests__/og-helpers.test.ts
git commit -m "test(middleware): baseline unit tests for og-helpers pure functions"
```

---

## Task 4: Add Pinterest to CRAWLER_UA (TDD)

**Files:**
- Modify: `src/middleware/og-helpers.ts:5-6` (CRAWLER_UA regex)
- Modify: `src/middleware/__tests__/og-helpers.test.ts` (add Pinterest assertion)

- [ ] **Step 1: Write the failing test**

Add to `describe('CRAWLER_UA', ...)` block in `src/middleware/__tests__/og-helpers.test.ts`:

```typescript
  it('matches Pinterest bot', () => {
    expect(CRAWLER_UA.test('Pinterest/0.2 (+https://www.pinterest.com/bot.html)')).toBe(true);
  });

  it('matches Pinterestbot', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (compatible; Pinterestbot/1.0; +https://www.pinterest.com/bot.html)')).toBe(true);
  });
```

- [ ] **Step 2: Run test, expect FAIL**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts -t "Pinterest"`

Expected: 2 tests fail with `expected false to be true`.

- [ ] **Step 3: Update CRAWLER_UA regex**

In `src/middleware/og-helpers.ts`, replace lines 5-6:

```typescript
export const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot/i;
```

with:

```typescript
export const CRAWLER_UA =
  /facebookexternalhit|facebookcatalog|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|googlebot|bingbot|applebot|pinterest/i;
```

The single token `pinterest` (case-insensitive flag already on) matches both `Pinterest/0.2` and `Pinterestbot/1.0`.

- [ ] **Step 4: Run tests, expect PASS**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts`

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/middleware/og-helpers.ts src/middleware/__tests__/og-helpers.test.ts
git commit -m "feat(middleware): detect Pinterest crawler UA for prerender flow"
```

---

## Task 5: Fix description truncation to respect word boundaries (TDD)

**Files:**
- Modify: `src/middleware/og-helpers.ts` (add `truncateAtWord` helper)
- Modify: `src/middleware/__tests__/og-helpers.test.ts` (add tests)
- Modify: `middleware.ts:227` (use `truncateAtWord` instead of `substring(0, 120)`)

**Why:** SEO audit 2026-05-14 reported the prerender returns descriptions truncated mid-word ("blusa possui d"). Current code at `middleware.ts:227` does `product.description.substring(0, 120)` — naive cut.

- [ ] **Step 1: Write failing tests**

Add to `src/middleware/__tests__/og-helpers.test.ts`:

```typescript
import { truncateAtWord } from '../og-helpers';

describe('truncateAtWord', () => {
  it('returns input unchanged when shorter than max', () => {
    expect(truncateAtWord('short text', 100)).toBe('short text');
  });

  it('truncates at last space before max length and appends ellipsis', () => {
    expect(truncateAtWord('blusa possui detalhes incriveis em algodao', 17))
      .toBe('blusa possui...');
  });

  it('appends ellipsis directly when no space exists before max', () => {
    expect(truncateAtWord('superlongunbrokenword', 10)).toBe('superlongu...');
  });

  it('handles empty string', () => {
    expect(truncateAtWord('', 10)).toBe('');
  });

  it('preserves word boundary exactly at the limit', () => {
    expect(truncateAtWord('one two three', 7)).toBe('one two...');
  });
});
```

- [ ] **Step 2: Run tests, expect FAIL with `truncateAtWord is not a function`**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts -t "truncateAtWord"`

Expected: 5 tests fail with import error.

- [ ] **Step 3: Implement `truncateAtWord` in `src/middleware/og-helpers.ts`**

Add this export below `formatPrice`:

```typescript
export function truncateAtWord(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  const sub = s.slice(0, maxLen);
  const lastSpace = sub.lastIndexOf(' ');
  if (lastSpace === -1) return sub + '...';
  return sub.slice(0, lastSpace) + '...';
}
```

- [ ] **Step 4: Run tests, expect PASS**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts -t "truncateAtWord"`

Expected: all 5 truncateAtWord tests pass.

- [ ] **Step 5: Wire `truncateAtWord` into `middleware.ts` `handleProductCrawler`**

In `middleware.ts`, add `truncateAtWord` to the import list at the top:

```typescript
import {
  BASE_URL,
  DEFAULT_IMAGE,
  CRAWLER_UA,
  GENDER_TO_SLUG,
  GENDER_SLUGS,
  buildOGHtml,
  formatPrice,
  toAbsoluteImageUrl,
  matchNewProductUrl,
  matchNewStoreUrl,
  truncateAtWord,
} from './src/middleware/og-helpers';
```

Then locate `handleProductCrawler` (currently around line 184) and change:

```typescript
  if (product.description) descParts.push(product.description.substring(0, 120));
```

to:

```typescript
  if (product.description) descParts.push(truncateAtWord(product.description, 120));
```

- [ ] **Step 6: Run typecheck**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep "middleware\|og-helpers" | head -5`

Expected: zero errors related to middleware/og-helpers.

- [ ] **Step 7: Commit**

```bash
git add src/middleware/og-helpers.ts src/middleware/__tests__/og-helpers.test.ts middleware.ts
git commit -m "fix(middleware): truncate product description at word boundary (SEO audit P0)"
```

---

## Task 6: Add `buildProductOGHtml` with Pinterest Rich Pin tags + Schema.org JSON-LD

**Files:**
- Modify: `src/middleware/og-helpers.ts` (add `ProductMeta` type + `buildProductOGHtml` function)
- Modify: `src/middleware/__tests__/og-helpers.test.ts` (add tests)

**Why:** Pinterest Product Rich Pins require `product:price:amount`, `product:price:currency`, `product:availability`, `product:condition`, `product:brand`, `product:retailer_item_id`. We also emit `og:price:*` duplicates (for crawlers that prefer `og:` namespace) and a `<script type="application/ld+json">` with Schema.org Product as a backup signal.

- [ ] **Step 1: Write failing tests**

Add to `src/middleware/__tests__/og-helpers.test.ts`:

```typescript
import { buildProductOGHtml, type ProductMeta } from '../og-helpers';

describe('buildProductOGHtml', () => {
  const baseMeta: ProductMeta = {
    name: 'Shorts Tactel Preto',
    description: 'Shorts esportivo em tecido tactel respiravel',
    image: 'https://cdn.example.com/shorts.webp',
    url: 'https://www.modifybr.com.br/moda-masculina/shorts/short-id/shorts-mo1xdik7-1b43fa90',
    brand: 'CROSSWALK',
    price: 89.9,
    currency: 'BRL',
    availability: 'in stock',
    condition: 'new',
    retailerItemId: '1b43fa90',
  };

  it('includes product:price:amount with 2 decimals', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:price:amount" content="89.90" />');
  });

  it('includes product:price:currency BRL', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:price:currency" content="BRL" />');
  });

  it('includes product:availability', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:availability" content="in stock" />');
  });

  it('includes product:brand', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:brand" content="CROSSWALK" />');
  });

  it('includes product:retailer_item_id', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:retailer_item_id" content="1b43fa90" />');
  });

  it('includes product:condition', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="product:condition" content="new" />');
  });

  it('includes og:price duplicates', () => {
    const html = buildProductOGHtml(baseMeta);
    expect(html).toContain('<meta property="og:price:amount" content="89.90" />');
    expect(html).toContain('<meta property="og:price:currency" content="BRL" />');
    expect(html).toContain('<meta property="og:availability" content="in stock" />');
  });

  it('emits Schema.org Product JSON-LD', () => {
    const html = buildProductOGHtml(baseMeta);
    const match = html.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
    );
    expect(match).not.toBeNull();
    const data = JSON.parse(match![1]);
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('Product');
    expect(data.name).toBe('Shorts Tactel Preto');
    expect(data.offers.price).toBe(89.9);
    expect(data.offers.priceCurrency).toBe('BRL');
    expect(data.offers.availability).toBe('https://schema.org/InStock');
    expect(data.offers.itemCondition).toBe('https://schema.org/NewCondition');
    expect(data.brand.name).toBe('CROSSWALK');
  });

  it('maps availability "out of stock" to schema OutOfStock', () => {
    const html = buildProductOGHtml({ ...baseMeta, availability: 'out of stock' });
    expect(html).toContain('<meta property="product:availability" content="out of stock" />');
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const data = JSON.parse(match![1]);
    expect(data.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('omits brand block when brand is absent', () => {
    const { brand, ...rest } = baseMeta;
    const html = buildProductOGHtml(rest);
    expect(html).not.toContain('product:brand');
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const data = JSON.parse(match![1]);
    expect(data.brand).toBeUndefined();
  });

  it('escapes JSON-LD strings to prevent injection', () => {
    const html = buildProductOGHtml({
      ...baseMeta,
      name: 'Evil </script><script>alert(1)</script>',
    });
    expect(html).not.toMatch(/<script>alert/);
  });
});
```

- [ ] **Step 2: Run tests, expect FAIL with import error**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts -t "buildProductOGHtml"`

Expected: 11 tests fail with `buildProductOGHtml is not exported` or similar.

- [ ] **Step 3: Implement `ProductMeta` + `buildProductOGHtml` in `src/middleware/og-helpers.ts`**

Add to the bottom of `src/middleware/og-helpers.ts`:

```typescript
export type ProductAvailability = 'in stock' | 'out of stock' | 'preorder';
export type ProductCondition = 'new' | 'used' | 'refurbished';

export interface ProductMeta {
  name: string;
  description: string;
  image: string;
  url: string;
  price: number;
  currency: string;
  availability: ProductAvailability;
  condition: ProductCondition;
  brand?: string;
  retailerItemId?: string;
}

const SCHEMA_AVAILABILITY: Record<ProductAvailability, string> = {
  'in stock': 'https://schema.org/InStock',
  'out of stock': 'https://schema.org/OutOfStock',
  preorder: 'https://schema.org/PreOrder',
};

const SCHEMA_CONDITION: Record<ProductCondition, string> = {
  new: 'https://schema.org/NewCondition',
  used: 'https://schema.org/UsedCondition',
  refurbished: 'https://schema.org/RefurbishedCondition',
};

function jsonLdEscape(v: string): string {
  // JSON.stringify handles quotes/backslashes; we further escape </ to prevent
  // breaking out of the <script> block.
  return JSON.stringify(v).slice(1, -1).replace(/<\//g, '<\\/');
}

export function buildProductOGHtml(meta: ProductMeta): string {
  const e = escapeHtml;
  const priceStr = meta.price.toFixed(2);
  const title = meta.brand ? `${meta.name} | ${meta.brand} - Modify` : `${meta.name} - Modify`;

  const brandBlock = meta.brand
    ? `\n  <meta property="product:brand" content="${e(meta.brand)}" />`
    : '';
  const retailerBlock = meta.retailerItemId
    ? `\n  <meta property="product:retailer_item_id" content="${e(meta.retailerItemId)}" />`
    : '';

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: meta.name,
    description: meta.description,
    image: meta.image,
    url: meta.url,
    offers: {
      '@type': 'Offer',
      url: meta.url,
      priceCurrency: meta.currency,
      price: meta.price,
      availability: SCHEMA_AVAILABILITY[meta.availability],
      itemCondition: SCHEMA_CONDITION[meta.condition],
    },
  };
  if (meta.brand) {
    jsonLd.brand = { '@type': 'Brand', name: meta.brand };
  }
  if (meta.retailerItemId) {
    jsonLd.sku = meta.retailerItemId;
  }

  // Serialize JSON-LD with </ escaping baked in to prevent script-block escape.
  const jsonLdStr = JSON.stringify(jsonLd).replace(/<\//g, '<\\/');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${e(title)}</title>
  <meta name="description" content="${e(meta.description)}" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${e(title)}" />
  <meta property="og:description" content="${e(meta.description)}" />
  <meta property="og:image" content="${e(meta.image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${e(meta.url)}" />
  <meta property="og:site_name" content="Modify" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="product:price:amount" content="${priceStr}" />
  <meta property="product:price:currency" content="${e(meta.currency)}" />
  <meta property="product:availability" content="${e(meta.availability)}" />
  <meta property="product:condition" content="${e(meta.condition)}" />${brandBlock}${retailerBlock}
  <meta property="og:price:amount" content="${priceStr}" />
  <meta property="og:price:currency" content="${e(meta.currency)}" />
  <meta property="og:availability" content="${e(meta.availability)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${e(title)}" />
  <meta name="twitter:description" content="${e(meta.description)}" />
  <meta name="twitter:image" content="${e(meta.image)}" />
  <link rel="canonical" href="${e(meta.url)}" />
  <script type="application/ld+json">${jsonLdStr}</script>
</head>
<body>
  <p><a href="${e(meta.url)}">${e(title)}</a></p>
</body>
</html>`;
}
```

Remove `jsonLdEscape` (it was a draft; we use inline `replace` for `<\/` instead).

- [ ] **Step 4: Run tests, expect PASS**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts -t "buildProductOGHtml"`

Expected: all 11 tests pass.

- [ ] **Step 5: Run full test suite to confirm no regression**

Run: `npx vitest run src/middleware/__tests__/og-helpers.test.ts`

Expected: all tests pass (baseline + Pinterest UA + truncate + buildProductOGHtml).

- [ ] **Step 6: Commit**

```bash
git add src/middleware/og-helpers.ts src/middleware/__tests__/og-helpers.test.ts
git commit -m "feat(middleware): emit Pinterest Rich Pin tags + Schema.org Product JSON-LD"
```

---

## Task 7: Fetch inventory in product query and pass ProductMeta to HTML

**Files:**
- Modify: `middleware.ts` (extend `resolveProductNewUrl` select, derive availability, call `buildProductOGHtml`)

**Why:** Today `handleProductCrawler` only emits generic OG. To populate `product:availability` we need real stock. The simplest change: add `inventory:product_inventory(available_quantity)` to the join in the existing Supabase select (no new round-trip).

- [ ] **Step 1: Read current `resolveProductNewUrl` select string**

Run: `grep -n "select=" middleware.ts | head -5`

Expected: shows the select clause on the product query (currently `?...select=id,name,slug,short_id,gender,price,sale_price,description,seller_id,category_id,subcategory_id,seller:seller_profiles(brand_name),categories:category_id(slug),subcategories:product_subcategories!subcategory_id(slug)`).

- [ ] **Step 2: Append inventory to the select**

In `middleware.ts`, locate the `select=` query string inside `resolveProductNewUrl` (around line 109) and append `,inventory:product_inventory(available_quantity)` to the end of the select list, before the closing backtick. The new line should read:

```typescript
    `${filter}&select=id,name,slug,short_id,gender,price,sale_price,description,seller_id,category_id,subcategory_id,seller:seller_profiles(brand_name),categories:category_id(slug),subcategories:product_subcategories!subcategory_id(slug),inventory:product_inventory(available_quantity)`,
```

- [ ] **Step 3: Replace `handleProductCrawler` body to use `buildProductOGHtml`**

In `middleware.ts`, locate `handleProductCrawler` (currently around line 184-241) and replace its full body (everything between the function's `{` and its closing `}`) with:

```typescript
async function handleProductCrawler(
  product: any,
  canonicalUrl: string,
  supabaseUrl: string,
  supabaseKey: string,
  signal: AbortSignal
): Promise<Response> {
  let imageUrl = DEFAULT_IMAGE;

  // Image: primary first, then any image as fallback
  const imgResp = await supabaseFetch(
    supabaseUrl,
    supabaseKey,
    'product_images',
    `product_id=eq.${encodeURIComponent(product.id)}&is_primary=eq.true&select=image`,
    signal
  );
  const imgData = await imgResp.json();
  const primaryImg = Array.isArray(imgData) ? (imgData[0] ?? null) : null;

  if (primaryImg?.image) {
    imageUrl = toAbsoluteImageUrl(primaryImg.image, supabaseUrl);
  } else {
    const imgResp2 = await supabaseFetch(
      supabaseUrl,
      supabaseKey,
      'product_images',
      `product_id=eq.${encodeURIComponent(product.id)}&select=image&order=order.asc`,
      signal
    );
    const imgData2 = await imgResp2.json();
    const anyImg = Array.isArray(imgData2) ? (imgData2[0] ?? null) : null;
    if (anyImg?.image) imageUrl = toAbsoluteImageUrl(anyImg.image, supabaseUrl);
  }

  const brandName: string | undefined = product.seller?.brand_name || undefined;
  const displayPrice: number = product.sale_price || product.price;

  // Availability from inventory join
  const inventory: Array<{ available_quantity: number }> = Array.isArray(product.inventory)
    ? product.inventory
    : [];
  const inStock = inventory.some((inv) => (inv?.available_quantity ?? 0) > 0);

  // Description with word-boundary truncation
  const truncatedDesc = product.description
    ? truncateAtWord(product.description, 120)
    : '';
  const descParts: string[] = [];
  if (displayPrice) descParts.push(formatPrice(displayPrice));
  if (truncatedDesc) descParts.push(truncatedDesc);
  const description = descParts.length > 0
    ? descParts.join(' — ')
    : 'Compre moda independente brasileira na Modify. Peças únicas com transparência total.';

  return new Response(
    buildProductOGHtml({
      name: product.name,
      description,
      image: imageUrl,
      url: canonicalUrl,
      price: Number(displayPrice) || 0,
      currency: 'BRL',
      availability: inStock ? 'in stock' : 'out of stock',
      condition: 'new',
      brand: brandName,
      retailerItemId: product.short_id || String(product.id).slice(0, 8),
    }),
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, max-age=3600, stale-while-revalidate=86400',
      },
    }
  );
}
```

Note: `Cache-Control` gains `stale-while-revalidate=86400` to protect against a Meta-style crawler invocation burst (search pesquisa flagged Meta crawler causing Vercel bill spikes; SWR lets stale HTML serve while a background refresh runs).

- [ ] **Step 4: Add `buildProductOGHtml` to the import list at the top of `middleware.ts`**

Update the import block in `middleware.ts`:

```typescript
import {
  BASE_URL,
  DEFAULT_IMAGE,
  CRAWLER_UA,
  GENDER_TO_SLUG,
  GENDER_SLUGS,
  buildOGHtml,
  buildProductOGHtml,
  formatPrice,
  toAbsoluteImageUrl,
  matchNewProductUrl,
  matchNewStoreUrl,
  truncateAtWord,
} from './src/middleware/og-helpers';
```

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -E "middleware\.ts|og-helpers" | head -10`

Expected: zero errors related to these files.

- [ ] **Step 6: Run full test suite**

Run: `npm run test 2>&1 | tail -15`

Expected: all tests pass. No new failures.

- [ ] **Step 7: Run build to ensure Vercel still finds middleware**

Run: `npm run build 2>&1 | tail -5`

Expected: build completes with `✓ built in ...`.

- [ ] **Step 8: Commit**

```bash
git add middleware.ts
git commit -m "feat(middleware): emit Pinterest Rich Pin HTML with real inventory availability"
```

---

## Task 8: Pre-deploy curl validation against built dist

**Files:**
- Read only: `dist/index.html` (built output)

We cannot run `vercel dev` reliably in WSL. Instead, we trust unit tests for HTML correctness and rely on production curl after deploy. This task is a sanity check that the build artifact exists and the helpers compile correctly.

- [ ] **Step 1: Confirm dist contains current index.html with Pinterest domain verify tag**

Run: `grep -c "p:domain_verify" dist/index.html`

Expected: `1`.

- [ ] **Step 2: Confirm middleware is bundled by Vercel (check `.vercel/output` if available, otherwise trust matcher)**

Run: `ls .vercel/output/functions 2>/dev/null || echo "no .vercel/output, will rely on Vercel build"`

Expected: either the functions dir exists (local `vercel build` ran) or the fallback message. Both are OK — we trust the Vercel CI build.

- [ ] **Step 3: No commit (read-only task)**

---

## Task 9: Push, wait for Vercel deploy, validate production

**Files:** None (deployment + validation only).

- [ ] **Step 1: Push to origin**

Important: the user must run `git push origin main` themselves (per project policy — Claude does not push without explicit confirmation). Stop here and ask the user to push. After they confirm push completed:

- [ ] **Step 2: Wait for Vercel deploy to promote** (90-120s typical)

Run: `sleep 90`

(Or use ScheduleWakeup with delay 90s if running async.)

- [ ] **Step 3: Validate production HTML for Pinterest crawler**

Run:

```bash
URL="https://www.modifybr.com.br/moda-masculina/shorts-bermudas/bermuda-esportivo/shorts-tag-tactel-preto-mo1xdik7-1b43fa90"
curl -s -A "Pinterest/0.2 (+https://www.pinterest.com/bot.html)" "$URL" -o /tmp/pin-prod.html -w "size: %{size_download}\n"
echo "--- Pinterest Product tags ---"
grep -oE '<meta property="product:[^"]+"[^>]+>' /tmp/pin-prod.html
echo "--- og:type ---"
grep -oE '<meta property="og:type"[^>]+>' /tmp/pin-prod.html
echo "--- JSON-LD ---"
grep -c "application/ld+json" /tmp/pin-prod.html
```

Expected output:
- `size:` greater than 2174 (current generic prerender) and less than 10000
- 7 lines of `product:*` tags (`price:amount`, `price:currency`, `availability`, `condition`, `brand`, `retailer_item_id`, and the og:price duplicates show in another grep)
- `og:type=product`
- `1` (JSON-LD script tag present)

- [ ] **Step 4: Validate Googlebot still gets product prerender (no regression)**

Run:

```bash
curl -s -A "Googlebot/2.1 (+http://www.google.com/bot.html)" "$URL" -o /tmp/gbot-prod.html -w "size: %{size_download}\n"
grep -oE '<title>[^<]+</title>' /tmp/gbot-prod.html
grep -c "application/ld+json" /tmp/gbot-prod.html
```

Expected: title contains product name + brand (e.g. `SHORTS TAG TACTEL PRETO | CROSSWALK - Modify`), JSON-LD count is `1`.

- [ ] **Step 5: Validate normal user gets the SPA (no regression)**

Run:

```bash
curl -s -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" "$URL" -o /tmp/user-prod.html -w "size: %{size_download}\n"
grep -c "id=\"root\"" /tmp/user-prod.html
grep -c "product:price" /tmp/user-prod.html
```

Expected: size around 5878 (the SPA index.html), `id="root"` count is `1` (React mounts here), `product:price` count is `0` (no prerender for humans).

- [ ] **Step 6: Validate description does NOT end mid-word**

Run:

```bash
grep -oE '<meta name="description" content="[^"]+"' /tmp/pin-prod.html | head -1
```

Expected: description ends with `...` after a complete word (not mid-word like "blusa possui d").

- [ ] **Step 7: If all checks pass, do not commit anything new (validation only)**

---

## Task 10: Update project memory

**Files:**
- Modify: `/home/mateus/.claude/projects/-mnt-c-Users-mateu-OneDrive-Desktop-ModifyWeb-Modify-Web/memory/project_pinterest_integration.md`
- Modify (if relevant): `project_seo_audit_2026-05-14.md` to mark "prerender quebrado" as fixed.

- [ ] **Step 1: Update Pinterest memory with current state**

Open `memory/project_pinterest_integration.md` and update the "Pendências de Sprint 1" section: mark item 3 (Validate Rich Pins) as done with note "Implementado via Edge Middleware em <commit-hash>". Add note that URL Debugger foi descontinuado, validação é via salvar pin de teste.

Add a new section "Implementação técnica":
```
Pinterest Rich Pins são servidos pelo Edge Middleware (middleware.ts + src/middleware/og-helpers.ts) quando UA bate na regex CRAWLER_UA. Pinterest detectado adiciona ao prerender existente (que já servia Google/Facebook) as tags product:price:*, product:availability, product:brand, product:retailer_item_id, og:price:* e Schema.org Product JSON-LD. Availability vem do join product_inventory(available_quantity) na query Supabase.
```

- [ ] **Step 2: Update SEO audit memory to mark prerender bug resolved**

Open `memory/project_seo_audit_2026-05-14.md` and append a line: "**Status update YYYY-MM-DD:** P0 item 'prerender quebrado / descrição truncada no meio da palavra' foi corrigido — middleware.ts agora trunca em word boundary + emite Schema.org Product. Commit: <hash>."

(Replace YYYY-MM-DD with the current date and <hash> with `git rev-parse --short HEAD`.)

- [ ] **Step 3: No git commit (memory is outside repo)**

---

## Self-Review

**1. Spec coverage:**
- Pinterest UA detection → Task 4 ✓
- Pinterest Rich Pin tags (`product:*`, og:price duplicates) → Task 6 ✓
- Schema.org Product JSON-LD → Task 6 ✓
- Description word-boundary truncation (audit P0) → Task 5 ✓
- Inventory-based availability → Task 7 ✓
- No regression for Googlebot/Facebook → Task 7 reuses same code path, Task 9 step 4 verifies ✓
- No regression for normal users → Task 9 step 5 verifies ✓
- Performance / cache → Task 7 adds `stale-while-revalidate` ✓

**2. Placeholder scan:**
- All steps have concrete code or concrete commands ✓
- Test code is real, not "write tests for the above" ✓
- File paths absolute or relative to repo root, no `<TBD>` ✓

**3. Type consistency:**
- `ProductMeta` type defined in Task 6, used in Task 7 — fields match: `name, description, image, url, price, currency, availability, condition, brand?, retailerItemId?` ✓
- `truncateAtWord` defined Task 5, used Task 7 — signature `(s, maxLen) => string` consistent ✓
- `CRAWLER_UA` regex extended Task 4, used Task 7 indirectly via main middleware UA check (no rename) ✓
- `buildProductOGHtml` defined Task 6, called Task 7 — argument shape matches `ProductMeta` ✓
- Import list in `middleware.ts` updated in Task 5 (`truncateAtWord`) and Task 7 (`buildProductOGHtml`) — both additions, no removal ✓
