# Carrier Filter Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the carrier blocking filter in the `me-shipping-quote` edge function so blocked carriers never leak through to checkout.

**Architecture:** Three surgical changes to one filter block in the edge function: guard against empty company names, switch from exact match to `startsWith`, and add debug logging. No frontend, database, or API contract changes.

**Tech Stack:** Deno (Supabase Edge Function), TypeScript

**Spec:** `docs/superpowers/specs/2026-04-09-carrier-filter-fix-design.md`

---

### Task 1: Backup current edge function

**Files:**
- Read: `supabase/functions/me-shipping-quote/index.ts`
- Create: `supabase/functions/me-shipping-quote/index.ts.backup-v47`

- [ ] **Step 1: Create backup of the current version**

```bash
cp supabase/functions/me-shipping-quote/index.ts supabase/functions/me-shipping-quote/index.ts.backup-v47
```

- [ ] **Step 2: Verify backup matches original**

```bash
diff supabase/functions/me-shipping-quote/index.ts supabase/functions/me-shipping-quote/index.ts.backup-v47
```

Expected: no output (files are identical).

- [ ] **Step 3: Commit backup**

```bash
git add supabase/functions/me-shipping-quote/index.ts.backup-v47
git commit -m "chore: backup me-shipping-quote v47 before carrier filter fix"
```

---

### Task 2: Add debug logging for carrier names received from ME

**Files:**
- Modify: `supabase/functions/me-shipping-quote/index.ts` (after line 385, before the filter block)

- [ ] **Step 1: Add log of all company names from ME response**

Insert immediately after the `withTotalPrice` map (after line 385, before line 386 `// 14.1.`):

```typescript
    // 14.0. Log das transportadoras recebidas do ME (debug)
    if (blockedCarriers.length > 0) {
      const companyNames = withTotalPrice.map((svc: Record<string, unknown>) => {
        const c = svc.company as { name?: string } | string | null;
        return typeof c === 'string' ? c : (c as { name?: string })?.name ?? '(vazio)';
      });
      console.log('📦 Transportadoras recebidas do ME:', [...new Set(companyNames)]);
    }
```

- [ ] **Step 2: Verify the file still has valid syntax**

```bash
npx tsc --noEmit --skipLibCheck supabase/functions/me-shipping-quote/index.ts 2>&1 || echo "Edge functions use Deno types - syntax check via visual inspection"
```

Note: Edge functions run in Deno, not Node. Verify by reading the modified section and confirming syntax is correct.

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/me-shipping-quote/index.ts
git commit -m "feat(shipping): add debug log for carrier names from ME API"
```

---

### Task 3: Fix the carrier filter — empty company guard + startsWith

**Files:**
- Modify: `supabase/functions/me-shipping-quote/index.ts` (the filter block, currently lines ~386-399)

- [ ] **Step 1: Replace the filter block**

Find this exact block:

```typescript
    // 14.1. Filtrar transportadoras bloqueadas pelo vendedor
    const afterCarrierFilter = withTotalPrice.filter((svc: Record<string, unknown>) => {
      if (blockedCarriers.length === 0) return true;
      const company = svc.company as { name?: string } | string | null;
      const companyName = typeof company === 'string'
        ? company
        : (company as { name?: string })?.name ?? '';
      const normalized = companyName.toLowerCase().trim();
      const isBlocked = blockedCarriers.includes(normalized);
      if (isBlocked) {
        console.log(`🚫 Serviço ${svc.name} (${companyName}) bloqueado pelo vendedor`);
      }
      return !isBlocked;
    });
```

Replace with:

```typescript
    // 14.1. Filtrar transportadoras bloqueadas pelo vendedor
    const afterCarrierFilter = withTotalPrice.filter((svc: Record<string, unknown>) => {
      if (blockedCarriers.length === 0) return true;
      const company = svc.company as { name?: string } | string | null;
      const companyName = typeof company === 'string'
        ? company
        : (company as { name?: string })?.name ?? '';
      const normalized = companyName.toLowerCase().trim();
      if (!normalized) {
        console.log(`🚫 Serviço ${svc.name} bloqueado: empresa não identificada`);
        return false;
      }
      const isBlocked = blockedCarriers.some(b => normalized.startsWith(b));
      if (isBlocked) {
        console.log(`🚫 Serviço ${svc.name} (${companyName}) bloqueado pelo vendedor`);
      }
      return !isBlocked;
    });
```

Changes:
1. Added `if (!normalized) return false` — blocks services with no company when filter is active
2. Changed `blockedCarriers.includes(normalized)` to `blockedCarriers.some(b => normalized.startsWith(b))` — covers name variations

- [ ] **Step 2: Verify the changes by reading the modified block**

```bash
grep -n -A 15 "14.1. Filtrar" supabase/functions/me-shipping-quote/index.ts
```

Expected: the new filter block with `!normalized` guard and `startsWith`.

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/me-shipping-quote/index.ts
git commit -m "fix(shipping): harden carrier filter — guard empty company + startsWith match"
```

---

### Task 4: Verify full edge function integrity

**Files:**
- Read: `supabase/functions/me-shipping-quote/index.ts`

- [ ] **Step 1: Read the full file and verify structure**

Read `supabase/functions/me-shipping-quote/index.ts` from top to bottom. Verify:
1. The debug log (Task 2) appears before the filter block (Task 3)
2. The filter block has the `!normalized` guard and `startsWith`
3. The `||` operator (not `??`) is used in the `sortedByTime` sort (this was already correct in local)
4. The rest of the function (cheapest/fastest selection, response format) is unchanged
5. No syntax errors (balanced braces, proper arrow functions)

- [ ] **Step 2: Run the existing shipping tests to check for regressions**

```bash
npx vitest run src/hooks/checkout/__tests__/ 2>&1 | tail -20
```

Expected: all existing tests pass (the edge function code is not directly tested by vitest, but hooks that consume its response are).

- [ ] **Step 3: Run full test suite**

```bash
npm run test 2>&1 | tail -30
```

Expected: no new failures introduced.

---

### Task 5: Deploy and verify

**Files:**
- None modified (deploy only)

- [ ] **Step 1: Deploy the edge function**

```bash
supabase functions deploy me-shipping-quote --project-ref ubbihsxoyvkprmtaqile
```

Expected: deploy success message.

- [ ] **Step 2: Verify via Supabase logs**

After deploy, trigger a test shipping quote (via the checkout flow in staging/prod) and check the Supabase function logs for:
- `📦 Transportadoras recebidas do ME:` — confirms debug log is active
- `🚫 Serviço ... bloqueado` — confirms filter is working (if seller has blocked carriers)

- [ ] **Step 3: If anything breaks — rollback**

```bash
cp supabase/functions/me-shipping-quote/index.ts.backup-v47 supabase/functions/me-shipping-quote/index.ts
supabase functions deploy me-shipping-quote --project-ref ubbihsxoyvkprmtaqile
```

- [ ] **Step 4: Clean up backup file after confirming success**

```bash
rm supabase/functions/me-shipping-quote/index.ts.backup-v47
git add -A supabase/functions/me-shipping-quote/
git commit -m "chore: remove backup after successful carrier filter deploy"
```
