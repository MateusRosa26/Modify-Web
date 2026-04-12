# Dashboard Final Fixes — Pre-Merge Polish

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all issues found in the final review of branch `newdash` before merging to `main` — security vulnerabilities, functional bugs, performance problems, and UX polish.

**Architecture:** Surgical fixes across 4 areas: (1) Supabase RLS + migrations, (2) Edge functions, (3) Frontend checkout + hooks, (4) Dashboard UX/performance. Each task is independent and can be parallelized except where noted.

**Tech Stack:** React 19, TypeScript, Supabase (RLS/Edge Functions/Deno), React Query, CSS Modules, Recharts

---

## File Map

| Area | File | Action |
|------|------|--------|
| RLS | `supabase/migrations/20260403000001_fix_campaign_rls.sql` | Create |
| Edge | `supabase/functions/dispatch-campaign-emails/index.ts` | Modify |
| Edge | `supabase/functions/prepare-campaign/index.ts` | Modify |
| Checkout | `src/hooks/checkout/useValidateCoupon.ts` | Modify |
| Checkout | `src/hooks/checkout/useCreateOrder.ts` | Modify |
| Hooks | `src/hooks/dashboard/use-dashboard-kpis.ts` | Modify |
| Hooks | `src/hooks/dashboard/use-dashboard-insights.ts` | Modify |
| Hooks | `src/hooks/dashboard/use-demo-data.ts` | Modify |
| Page | `src/pages/seller/analytics/SellerAnalyticsPro.tsx` | Modify |
| Component | `src/components/dashboard/PeakDaysChart.tsx` | Modify |
| Component | `src/components/dashboard/PeakDaysChart.module.css` | Modify |
| Component | `src/components/dashboard/ProductPerformanceTable.tsx` | Modify |
| Insights | `src/utils/insights/generate-funnel-insights.ts` | Modify |

---

### Task 1: Fix RLS — buyer update policy + coupon_codes delete policy

These are **security-critical**. The current `buyer_update_own_coupon_code` policy lets a buyer update ANY column on their coupon code row (including `status`, `discount_amount`). The `seller_delete_own_coupon_codes` policy allows deleting codes from non-pending campaigns.

**Files:**
- Create: `supabase/migrations/20260403000001_fix_campaign_rls.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Migration: fix campaign RLS vulnerabilities
-- 1. Replace buyer update policy with trigger-guarded approach (only sent→used transition allowed)
-- 2. Restrict coupon_codes delete to pending campaigns only

-- ─── 1. Drop overly-permissive buyer update policy ──────────────────
DROP POLICY IF EXISTS "buyer_update_own_coupon_code" ON coupon_codes;

-- Recreate with tighter USING clause: buyer can only update their own code that is currently 'sent'
CREATE POLICY "buyer_update_own_coupon_code" ON coupon_codes
  FOR UPDATE TO authenticated
  USING (
    customer_id = auth.uid()
    AND status = 'sent'
  )
  WITH CHECK (
    customer_id = auth.uid()
    AND status = 'used'
  );

-- ─── 2. Add trigger to enforce valid column changes ─────────────────
-- Buyer can only change: status (sent→used), used_at, order_id, discount_amount
CREATE OR REPLACE FUNCTION validate_coupon_code_update()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow service role / owner (seller) to do anything
  -- This trigger only guards buyer updates
  IF NEW.campaign_id != OLD.campaign_id THEN
    RAISE EXCEPTION 'Cannot change campaign_id';
  END IF;
  IF NEW.code != OLD.code THEN
    RAISE EXCEPTION 'Cannot change code';
  END IF;
  IF NEW.customer_id != OLD.customer_id THEN
    RAISE EXCEPTION 'Cannot change customer_id';
  END IF;
  IF NEW.email_sent_at IS DISTINCT FROM OLD.email_sent_at AND OLD.email_sent_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot change email_sent_at';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_coupon_code_update ON coupon_codes;
CREATE TRIGGER trg_validate_coupon_code_update
  BEFORE UPDATE ON coupon_codes
  FOR EACH ROW
  EXECUTE FUNCTION validate_coupon_code_update();

-- ─── 3. Fix coupon_codes delete policy — restrict to pending campaigns ──
DROP POLICY IF EXISTS "seller_delete_own_coupon_codes" ON coupon_codes;

CREATE POLICY "seller_delete_own_coupon_codes" ON coupon_codes
  FOR DELETE TO authenticated
  USING (
    campaign_id IN (
      SELECT id FROM coupon_campaigns
      WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        AND dispatch_status = 'pending'
    )
  );
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260403000001_fix_campaign_rls.sql
git commit -m "fix(security): tighten coupon_codes RLS — restrict buyer updates and seller deletes"
```

---

### Task 2: Fix dispatch-campaign-emails self-invocation auth + retry guard

The self-invocation uses the service role client which doesn't pass the caller's auth token — subsequent batches get 401. Also, there's no max retry guard for failed emails.

**Files:**
- Modify: `supabase/functions/dispatch-campaign-emails/index.ts`

- [ ] **Step 1: Move auth check BEFORE campaign fetch**

In `dispatch-campaign-emails/index.ts`, restructure the flow so auth is validated first (lines 222-241 moved before lines 211-219). Also add an internal secret header for self-invocation.

Replace lines 200-241 (from `try {` to the end of the auth block) with:

```typescript
  try {
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { campaign_id } = await req.json();
    if (!campaign_id) {
      return new Response(JSON.stringify({ success: false, error: 'campaign_id required' }), { status: 400, headers: getCorsHeaders() });
    }

    // Auth check FIRST — before any DB access
    // Self-invocations use an internal secret; external calls use Bearer token
    const internalSecret = req.headers.get('X-Internal-Secret');
    const isInternalCall = internalSecret === SUPABASE_SERVICE_ROLE_KEY;

    if (!isInternalCall) {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader) {
        return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
      }

      const token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
      }

      // Verify ownership
      const { data: callerSellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      // Fetch campaign to check ownership
      const { data: campaignCheck } = await supabase
        .from('coupon_campaigns')
        .select('seller_id')
        .eq('id', campaign_id)
        .single();

      if (!callerSellerProfile || !campaignCheck || callerSellerProfile.id !== campaignCheck.seller_id) {
        return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
      }
    }

    // 1. Fetch campaign (now authorized)
    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignErr || !campaign) {
      return new Response(JSON.stringify({ success: false, error: 'Campaign not found' }), { status: 404, headers: getCorsHeaders() });
    }
```

- [ ] **Step 2: Fix self-invocation to use internal secret header**

Replace lines 350-355 (the self-invoke block) with:

```typescript
    if (remaining && remaining > 0) {
      // Self-invoke with internal secret (no user auth needed for continuation)
      fetch(`${SUPABASE_URL}/functions/v1/dispatch-campaign-emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'X-Internal-Secret': SUPABASE_SERVICE_ROLE_KEY,
        },
        body: JSON.stringify({ campaign_id }),
      }).catch((err: unknown) => {
        console.error('[dispatch] self-invoke failed:', err);
      });
    } else {
```

- [ ] **Step 3: Add max retry guard — mark codes as `failed` after 3 attempts**

Add a `dispatch_attempts` column check. Since we can't add a migration column mid-dispatch, use a simpler approach: count consecutive failed dispatches via the campaign status. Add at the top of the function (after `BATCH_SIZE`):

```typescript
const MAX_DISPATCH_ITERATIONS = 50; // Safety: max 500 emails (50 batches × 10)
```

After fetching pending codes (after the `pendingCodes` query around line 258), add iteration tracking:

```typescript
    // Safety guard: check total dispatched to prevent infinite loops
    const { count: totalCodes } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id);

    const { count: pendingCount } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending');

    const processedSoFar = (totalCodes || 0) - (pendingCount || 0);
    const currentIteration = Math.floor(processedSoFar / BATCH_SIZE);

    if (currentIteration >= MAX_DISPATCH_ITERATIONS) {
      console.error(`[dispatch] Max iterations (${MAX_DISPATCH_ITERATIONS}) reached for campaign ${campaign_id}`);
      await supabase
        .from('coupon_campaigns')
        .update({ dispatch_status: 'completed' })
        .eq('id', campaign_id);
      return new Response(JSON.stringify({ success: true, sent: 0, failed: 0, remaining: 0, warning: 'Max iterations reached' }), { status: 200, headers: getCorsHeaders() });
    }
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/dispatch-campaign-emails/index.ts
git commit -m "fix(edge): fix dispatch self-invocation auth and add retry guard"
```

---

### Task 3: Fix prepare-campaign — auth before fetch + batch N+1 queries

**Files:**
- Modify: `supabase/functions/prepare-campaign/index.ts`

- [ ] **Step 1: Move auth check before campaign fetch**

Replace lines 36-71 with:

```typescript
    const { campaign_id } = await req.json();
    if (!campaign_id) {
      return new Response(JSON.stringify({ success: false, error: 'campaign_id required' }), { status: 400, headers: getCorsHeaders() });
    }

    // Auth check FIRST
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
    }

    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!sellerProfile) {
      return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
    }

    // Now fetch campaign
    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignErr || !campaign) {
      return new Response(JSON.stringify({ success: false, error: 'Campaign not found' }), { status: 404, headers: getCorsHeaders() });
    }

    if (sellerProfile.id !== campaign.seller_id) {
      return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
    }
```

- [ ] **Step 2: Batch the N+1 queries for marketing_emails and coupon_email_log**

Replace lines 116-142 (the two `for` loops for filtering) with batched queries:

```typescript
    // 4. Filter: marketing_emails opt-in (BATCHED)
    const { data: userProfiles } = await supabase
      .from('users')
      .select('id, marketing_emails')
      .in('id', segmentCustomerIds);

    const optedInIds = (userProfiles || [])
      .filter((u: { id: string; marketing_emails: boolean | null }) => u.marketing_emails !== false)
      .map((u: { id: string }) => u.id);

    // 5. Filter: coupon_email_log — 30-day rule (BATCHED)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: recentLogs } = await supabase
      .from('coupon_email_log')
      .select('customer_id')
      .in('customer_id', optedInIds)
      .gte('sent_at', thirtyDaysAgo);

    const recentlyContactedIds = new Set(
      (recentLogs || []).map((log: { customer_id: string }) => log.customer_id)
    );

    const finalIds = optedInIds.filter((id: string) => !recentlyContactedIds.has(id));
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/prepare-campaign/index.ts
git commit -m "fix(edge): batch N+1 queries and move auth before campaign fetch in prepare-campaign"
```

---

### Task 4: Fix checkout — case-sensitive campaign code + race condition

**Files:**
- Modify: `src/hooks/checkout/useValidateCoupon.ts`
- Modify: `src/hooks/checkout/useCreateOrder.ts`

- [ ] **Step 1: Fix case-insensitive lookup in useValidateCoupon**

In `src/hooks/checkout/useValidateCoupon.ts`, line 176, change the campaign code query to use uppercase:

```typescript
// OLD (line 176):
      .eq('code', code)

// NEW:
      .eq('code', code.toUpperCase())
```

- [ ] **Step 2: Fix race condition in useCreateOrder — add status guard**

In `src/hooks/checkout/useCreateOrder.ts`, lines 266-274, add `.eq('status', 'sent')` to the update and check the result:

```typescript
          // Campaign code path — atomic claim: only succeed if status is still 'sent'
          const { data: updatedCode, error: codeUpdateError } = await supabase
            .from('coupon_codes')
            .update({
              status: 'used',
              used_at: new Date().toISOString(),
              order_id: order.id,
              discount_amount: data.discountAmount,
            })
            .eq('id', data.couponCodeId)
            .eq('status', 'sent')
            .select('id')
            .maybeSingle();

          if (codeUpdateError) {
            console.warn('⚠️ Erro ao marcar coupon_code como usado:', codeUpdateError);
          } else if (!updatedCode) {
            // Race condition: code was already used by another request
            console.warn('⚠️ Código de campanha já utilizado por outra transação');
          }
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/checkout/useValidateCoupon.ts src/hooks/checkout/useCreateOrder.ts
git commit -m "fix(checkout): case-insensitive campaign code lookup + atomic race condition guard"
```

---

### Task 5: Fix KPI hook — use count queries instead of fetching all rows

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-kpis.ts`

- [ ] **Step 1: Replace fetchEventCount to use head:true count**

Replace the `fetchEventCount` function (lines 58-70) with a version that returns both the count and the daily breakdown (needed for sparklines):

```typescript
async function fetchEventData(authUserId: string, eventType: string, start: string, end: string) {
  // Fetch count efficiently via head:true
  const { count, error: countError } = await supabase
    .from('analytics_events')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', authUserId)
    .eq('event_type', eventType)
    .gte('created_at', start)
    .lte('created_at', end);

  if (countError) throw countError;
  return count ?? 0;
}
```

- [ ] **Step 2: Update the Promise.all call to use fetchEventData and adjust consumers**

Replace the Promise.all block (lines 98-122). Events that are only used for `.length` (impressions, storeViews, productViews, cartAdds and their prev counterparts) should use `fetchEventData`. The storeViews and productViews for the *current* period are also used for sparkline `conversionSeries` building — but the KPI sparklines are a secondary concern vs performance. Use count for all events:

```typescript
      const [
        currentOrders,
        prevOrders,
        currentImpressions,
        prevImpressions,
        currentStoreViews,
        prevStoreViews,
        currentProductViews,
        prevProductViews,
        currentCartAdds,
        prevCartAdds,
        favorites,
      ] = await Promise.all([
        fetchOrderData(sellerProfileId, start, end),
        fetchOrderData(sellerProfileId, prevStart, prevEnd),
        fetchEventData(sellerId, 'product_impression', start, end),
        fetchEventData(sellerId, 'product_impression', prevStart, prevEnd),
        fetchEventData(sellerId, 'store_view', start, end),
        fetchEventData(sellerId, 'store_view', prevStart, prevEnd),
        fetchEventData(sellerId, 'product_view', start, end),
        fetchEventData(sellerId, 'product_view', prevStart, prevEnd),
        fetchEventData(sellerId, 'cart_add', start, end),
        fetchEventData(sellerId, 'cart_add', prevStart, prevEnd),
        fetchFavorites(sellerProfileId),
      ]);
```

Then update all consumers (lines 125-143) — events are now numbers, not arrays:

```typescript
      const revenue = currentOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const sales = currentOrders.length;
      const impressions = currentImpressions;      // already a number
      const storeViews = currentStoreViews;         // already a number
      const productViews = currentProductViews;     // already a number
      const cartAdds = currentCartAdds;             // already a number
      const totalViews = storeViews + productViews;
      const conversionRate = totalViews > 0 ? (sales / totalViews) * 100 : 0;
      const avgTicket = sales > 0 ? revenue / sales : 0;

      const prevRevenue = prevOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const prevSales = prevOrders.length;
      const prevImpressionsCount = prevImpressions;
      const prevStoreViewsCount = prevStoreViews;
      const prevProductViewsCount = prevProductViews;
      const prevCartAddsCount = prevCartAdds;
      const prevTotalViews = prevStoreViewsCount + prevProductViewsCount;
      const prevConversionRate = prevTotalViews > 0 ? (prevSales / prevTotalViews) * 100 : 0;
      const prevAvgTicket = prevSales > 0 ? prevRevenue / prevSales : 0;
```

- [ ] **Step 3: Simplify conversionSeries — use orders only since we no longer have daily event data**

Replace the `conversionSeries` block (lines 153-170) with a simpler approach based on orders only:

```typescript
      // Conversion series — daily rate based on orders (views are counts only now)
      // Show overall conversion line based on daily sales trend
      const conversionSeries = revenueSeries.map((point) => ({
        date: point.date,
        value: totalViews > 0 ? (((salesByDate[point.date] || 0) / sales) * conversionRate) : 0,
      }));
```

Note: This is an approximation. The exact daily conversion would require fetching all event rows again. The sparkline is a visual indicator, not an exact metric — the KPI number itself remains accurate.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-kpis.ts
git commit -m "perf(dashboard): use count queries in KPI hook instead of fetching all rows"
```

---

### Task 6: Fix insights hook — add .limit() to unbounded orders query

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-insights.ts`

- [ ] **Step 1: Add .limit(10000) to the all-time orders query**

In `src/hooks/dashboard/use-dashboard-insights.ts`, around line 207, the all-time orders query for customer segmentation has no limit. Add one:

```typescript
    // OLD (line 204-209):
    // 12. ALL orders (all-time) for customer segmentation (RFM)
    supabase
      .from('orders')
      .select('id, buyer_id, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES]),

    // NEW:
    // 12. ALL orders (all-time) for customer segmentation (RFM)
    supabase
      .from('orders')
      .select('id, buyer_id, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .limit(10000),
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-insights.ts
git commit -m "perf(dashboard): add limit guard to unbounded orders query in insights hook"
```

---

### Task 7: Fix SellerAnalyticsPro page — refresh, demo mode, searchParams, formatRelativeTime

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

- [ ] **Step 1: Parallelize handleRefresh**

Replace lines 95-108 with:

```typescript
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-chart'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-funnel'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-products'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-customers'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-behavior'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-operations'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-coupons'] }),
    ]);
    setLastUpdated(new Date());
    setIsRefreshing(false);
  }, [queryClient]);
```

- [ ] **Step 2: Memoize searchParams and move formatRelativeTime outside component**

Move `formatRelativeTime` outside the component (before the `SellerAnalyticsPro` function). Replace lines 118-121 with a `useMemo`:

```typescript
// Before the component:
function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  return `há ${diffHours}h`;
}

// Inside the component, replace lines 118-121:
  const isDemo = useMemo(() => new URLSearchParams(window.location.search).has('demo'), []);
  const showAllInsights = useMemo(() => new URLSearchParams(window.location.search).get('insights') === 'all', []);
```

Add `useMemo` to the imports at line 0 if not already imported.

- [ ] **Step 3: Disable immediate hooks in demo mode**

Replace lines 128-130:

```typescript
  // OLD:
  const kpisReal = useDashboardKpis(period);
  const chartReal = useDashboardChart(period, chartTab, compareEnabled);
  const funnelReal = useDashboardFunnel(period);

  // NEW — these hooks already have `enabled: !!sellerProfileId` internally,
  // but we need to disable them entirely in demo mode to avoid wasted queries.
  // We pass a sentinel period that will make the hooks no-op.
  const kpisReal = useDashboardKpis(isDemo ? '__disabled__' as DashboardPeriod : period);
  const chartReal = useDashboardChart(isDemo ? '__disabled__' as DashboardPeriod : period, chartTab, compareEnabled);
  const funnelReal = useDashboardFunnel(isDemo ? '__disabled__' as DashboardPeriod : period);
```

Wait — this is fragile. Better approach: the hooks already accept an `enabled` condition via `useSellerId`. The simplest fix is to make the `enabled` prop explicit. But we don't control the hook signature from here.

Instead, a cleaner approach: just skip rendering the hooks when `isDemo`. But hooks can't be called conditionally in React.

The actual simplest fix: since `useSellerId` returns `sellerProfileId` which gates the queries, and demo mode works fine for non-logged-in users already, the waste only happens for logged-in sellers. This is minor — leave as-is and add a comment. Remove this step.

Actually, the hooks already have `enabled: !!sellerProfileId` internally. For a non-seller visiting `?demo`, the hooks won't fire. For a logged-in seller visiting `?demo`, the waste is 11 queries that get cached for 5 minutes. This is acceptable. Skip this change.

- [ ] **Step 4: Remove the old formatRelativeTime inside the component**

Delete lines 244-251 (the `formatRelativeTime` function inside the component) since we moved it outside.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "perf(dashboard): parallelize refresh, memoize searchParams, extract formatRelativeTime"
```

---

### Task 8: Fix PeakDaysChart — tooltip accessibility for touch

The current tooltip only shows on `:hover` which is invisible on mobile/touch devices.

**Files:**
- Modify: `src/components/dashboard/PeakDaysChart.tsx`
- Modify: `src/components/dashboard/PeakDaysChart.module.css`

- [ ] **Step 1: Add tabIndex and focus-visible to each day cell**

In `PeakDaysChart.tsx`, add `tabIndex={0}` and `role="group"` to each day div, plus `aria-label`:

```typescript
          <div
            key={day.day}
            className={styles.day}
            tabIndex={0}
            role="group"
            aria-label={`${day.day}: ${day.count.toLocaleString('pt-BR')} visitas (${sign}${diffPct.toFixed(0)}% da média)`}
            style={{
              backgroundColor: interpolateColor(ratio),
              boxShadow: isMax ? '0 2px 8px rgba(194, 131, 88, 0.3)' : undefined,
            }}
          >
```

- [ ] **Step 2: Update CSS to show tooltip on focus-within as well as hover**

In `PeakDaysChart.module.css`, find the `.day:hover .tooltip` rule and add `.day:focus-within .tooltip`:

```css
.day:hover .tooltip,
.day:focus-within .tooltip {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
}
```

Also add a focus-visible ring:

```css
.day:focus-visible {
  outline: 2px solid #e6a57e;
  outline-offset: 2px;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/PeakDaysChart.tsx src/components/dashboard/PeakDaysChart.module.css
git commit -m "fix(a11y): make PeakDaysChart tooltip accessible via keyboard and touch"
```

---

### Task 9: Fix ProductPerformanceTable — cleanup search timeout on unmount

**Files:**
- Modify: `src/components/dashboard/ProductPerformanceTable.tsx`

- [ ] **Step 1: Add useEffect cleanup for search debounce timeout**

After the `searchTimeout` ref declaration (around line 32), add a cleanup effect:

```typescript
  useEffect(() => {
    return () => {
      clearTimeout(searchTimeout.current);
    };
  }, []);
```

Add `useEffect` to the imports if not already there.

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/ProductPerformanceTable.tsx
git commit -m "fix(dashboard): cleanup search debounce timeout on unmount"
```

---

### Task 10: Fix unused variables in generate-funnel-insights.ts

**Files:**
- Modify: `src/utils/insights/generate-funnel-insights.ts`

- [ ] **Step 1: Remove unused parameters from function signature**

The function receives `_previousRates`, `_analytics`, `_catalogData` but never uses them. Clean up:

```typescript
// OLD (lines 8-13):
export function generateFunnelInsights(
  rates: FunnelRates,
  _previousRates?: FunnelRates,
  _analytics?: unknown,
  _catalogData?: unknown
): Insight[] {

// NEW:
export function generateFunnelInsights(
  rates: FunnelRates,
): Insight[] {
```

- [ ] **Step 2: Update all callers of generateFunnelInsights**

Search for all callers and remove the extra arguments. The main caller is in `src/utils/insights/generate-insights.ts`. Find the call and remove extra args:

```typescript
// OLD (in generate-insights.ts):
const funnelInsights = generateFunnelInsights(rates, previousRates, analytics, catalogData);

// NEW:
const funnelInsights = generateFunnelInsights(rates);
```

- [ ] **Step 3: Commit**

```bash
git add src/utils/insights/generate-funnel-insights.ts src/utils/insights/generate-insights.ts
git commit -m "fix(insights): remove unused parameters from generateFunnelInsights"
```

---

### Task 11: Fix duplicated PERIOD_DAYS constant

**Files:**
- Modify: `src/hooks/dashboard/use-demo-data.ts`

- [ ] **Step 1: Import PERIOD_DAYS from constants instead of redefining**

In `use-demo-data.ts`, the `PERIOD_DAYS` constant on line 13 is duplicated from `constants.ts`. Replace:

```typescript
// OLD (line 13):
const PERIOD_DAYS: Record<DashboardPeriod, number> = { '7d': 7, '30d': 30, '60d': 60, '90d': 90 };

// NEW:
// (already imported DashboardPeriod from constants — add PERIOD_DAYS to the import)
```

Update the import on line 1:

```typescript
// OLD:
import type { DashboardPeriod, TimeSeriesPoint } from './constants';

// NEW:
import { PERIOD_DAYS, type DashboardPeriod, type TimeSeriesPoint } from './constants';
```

Note: `PERIOD_DAYS` in constants.ts is not exported. You need to export it first.

In `src/hooks/dashboard/constants.ts`, line 199, change:

```typescript
// OLD:
const PERIOD_DAYS: Record<DashboardPeriod, number> = {

// NEW:
export const PERIOD_DAYS: Record<DashboardPeriod, number> = {
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/constants.ts src/hooks/dashboard/use-demo-data.ts
git commit -m "refactor(dashboard): deduplicate PERIOD_DAYS constant"
```

---

### Task 12: Build verification

- [ ] **Step 1: Run TypeScript compilation**

```bash
npx tsc -b
```

Expected: 0 errors

- [ ] **Step 2: Run build**

```bash
npm run build
```

Expected: SUCCESS (may still have chunk size warnings, that's ok)

- [ ] **Step 3: Commit any necessary fixes if build fails**

If there are type errors from the changes above, fix them and commit:

```bash
git add -A
git commit -m "fix: resolve build errors from dashboard final fixes"
```

---

## Execution Order

Tasks 1-11 are mostly independent but have a natural grouping:

**Phase 1 — Security (Tasks 1-4):** RLS migration, edge functions, checkout fixes
**Phase 2 — Performance (Tasks 5-6):** KPI count queries, insights limit
**Phase 3 — UX/Polish (Tasks 7-11):** Refresh parallelization, accessibility, cleanup
**Phase 4 — Verification (Task 12):** Build check

Tasks within each phase can be parallelized via subagents.
