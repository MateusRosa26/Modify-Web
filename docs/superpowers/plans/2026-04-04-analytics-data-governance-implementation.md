# Analytics Data Governance Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unificar o sistema de analytics em torno de `seller_profiles.id`, construir pipeline de agregação server-side (pg_cron), e simplificar frontend de 40+ queries para ~7.

**Architecture:** Migração de IDs no banco → funções SQL de agregação (pg_cron) → trigger automático de vendas → reescrita dos hooks de tracking e dashboard → Edge Function de insights via Vercel Cron. Phase 1 (DB) e Phase 2 (frontend) deployam simultaneamente. Phase 3 (insights) deploya separado.

**Tech Stack:** PostgreSQL/Supabase, pg_cron, React 19, TypeScript, React Query, Vercel Cron, Supabase Edge Functions

**Spec:** `docs/superpowers/specs/2026-04-04-analytics-data-governance-redesign-v3.md`

---

## Notas Importantes para o Agente

1. **Backfill NÃO está nas migrations.** As migrations (Tasks 1-5) criam estrutura e funções. O backfill (Task 6) é executado manualmente no SQL Editor APÓS todas as migrations serem aplicadas. A function `aggregate_daily_metrics()` só existe após a migration 000002 — não tente chamá-la na migration 000001.

2. **Migration 000006 (drop trigger) deploya junto com o frontend.** Se usar `supabase db push`, TODAS as migrations pendentes são aplicadas incluindo a 000006. Isso é intencional — Phase 1 e Phase 2 deployam juntas. NÃO aplique migrations sem deployar o frontend simultaneamente.

3. **Código de hooks no plano é REFERÊNCIA, não final.** As Tasks 12-17 incluem código de exemplo para os hooks reescritos. O agente DEVE ler o hook atual E a página que o consome (`SellerAnalyticsPro.tsx`) ANTES de escrever, e adaptar os nomes de campos para corresponder à interface real. O código do plano é um guia de estrutura, não copiar-e-colar.

4. **Task 20 (deletar insights) só executa DEPOIS de copiar a lógica (Task 20 Step 0).** A lógica dos geradores precisa ser lida/copiada antes de deletar os arquivos, pois será adaptada na Edge Function (Task 22).

5. **Verificação final de compilação é obrigatória.** Antes de qualquer deploy, rodar `npx tsc --noEmit` sem erros. Erros individuais de tasks anteriores podem ter sido mascarados por filtros de grep.

---

## File Map

### Database (criar)
| File | Responsabilidade |
|------|------------------|
| `supabase/migrations/20260405000001_analytics_governance_phase1.sql` | ID migration, schema expansion, backup tables, FK constraints, indexes, job_log table, sale dedup index |
| `supabase/migrations/20260405000002_analytics_aggregate_functions.sql` | `aggregate_daily_metrics()` + `cleanup_old_events()` SQL functions |
| `supabase/migrations/20260405000003_analytics_sale_trigger.sql` | `create_sale_analytics_event()` trigger function + trigger |
| `supabase/migrations/20260405000004_analytics_pgcron_schedule.sql` | pg_cron job scheduling |
| `supabase/migrations/20260405000005_analytics_rls_final.sql` | RLS policies atualizadas para novo ID scheme |
| `supabase/migrations/20260405000006_drop_old_product_metrics_trigger.sql` | Remove `trigger_update_product_metrics` (deploya junto com Phase 2) |

### Frontend — Tracking (modificar)
| File | Mudança |
|------|---------|
| `src/hooks/analytics/use-analytics.ts` | Remover distinção CLIENT/SELLER, aceitar seller_profiles.id direto |
| `src/hooks/analytics/use-analytics-unified.ts` | Simplificar adaptadores |
| `src/hooks/analytics/use-product-impression.ts` | Remover convertSellerIdForAnalytics |
| `src/contexts/AnalyticsConsentContext.tsx` | Aceitar seller_profiles.id direto |
| `src/pages/store/StorePage.tsx:334` | Fix bug: `store.id` direto |
| `src/pages/product/ProductDetailsPage.tsx:20,343` | Remover import e uso de converter |
| `src/contexts/CartContext.tsx:91-122` | Simplificar getSellerIdFromProduct |
| `src/contexts/CheckoutContext.tsx:59-92` | Simplificar getSellerIdFromCart |
| `src/components/checkout/CheckoutReviewStep.tsx:55-78` | Simplificar seller_id lookup |

### Frontend — Tracking (deletar)
| File | Razão |
|------|-------|
| `src/utils/analytics/seller-id-converter.ts` | Não precisa mais de conversão de IDs |

### Frontend — Dashboard (reescrever)
| File | Mudança |
|------|---------|
| `src/hooks/dashboard/use-seller-id.ts` | Remover `sellerId` (auth UID), retornar só `sellerProfileId` |
| `src/hooks/dashboard/use-dashboard-kpis.ts` | Ler de `analytics_daily_metrics` (2 queries) |
| `src/hooks/dashboard/use-dashboard-chart.ts` | Ler de `analytics_daily_metrics` (1 query) |
| `src/hooks/dashboard/use-dashboard-funnel.ts` | Ler de `analytics_daily_metrics` (1 query) |
| `src/hooks/dashboard/use-dashboard-behavior.ts` | Ler de `analytics_daily_metrics` (1 query) |
| `src/hooks/dashboard/use-dashboard-products.ts` | Ler de `analytics_product_metrics` (1 query) |
| `src/hooks/dashboard/use-dashboard-insights.ts` | Ler de `analytics_insights` direto (1 query), sem geração client-side |

### Frontend — Dashboard (não modificar)
| File | Razão |
|------|-------|
| `src/hooks/dashboard/use-dashboard-customers.ts` | RFM precisa de granularidade individual — fica como está, só trocar sellerId→sellerProfileId |
| `src/hooks/dashboard/use-dashboard-operations.ts` | Dados operacionais, não analytics — só trocar sellerId→sellerProfileId |
| `src/hooks/dashboard/use-dashboard-coupons.ts` | Domínio separado — só trocar sellerId→sellerProfileId |
| `src/hooks/dashboard/constants.ts` | Benchmarks, segments, utilities — sem mudança |
| `src/hooks/dashboard/use-demo-data.ts` | Demo data — sem mudança |

### Frontend — Insights (deletar — lógica move para Edge Function)
| File |
|------|
| `src/utils/insights/generate-insights.ts` |
| `src/utils/insights/funnel-rates.ts` |
| `src/utils/insights/generate-funnel-insights.ts` |
| `src/utils/insights/generate-catalog-insights.ts` |
| `src/utils/insights/generate-compound-insights.ts` |
| `src/utils/insights/generate-temporal-insights.ts` |
| `src/utils/insights/generate-product-insights.ts` |
| `src/utils/insights/generate-rating-insights.ts` |
| `src/utils/insights/generate-segmentation-insights.ts` |
| `src/utils/insights/prioritize.ts` |
| `src/utils/insights/previous-period.ts` |
| `src/utils/insights/catalog-data.ts` |
| `src/utils/insights/cycle.ts` |
| `src/utils/insights/localStorage.ts` |
| `src/utils/insights/benchmarks.ts` |

### Vercel Cron + Edge Function (criar)
| File | Responsabilidade |
|------|------------------|
| `api/cron/generate-insights.ts` | API route chamada pelo Vercel Cron |
| `vercel.json` | Adicionar cron schedule |
| `supabase/functions/generate-insights/index.ts` | Edge Function alternativa (se preferir Supabase Edge Functions em vez de API route) |

---

## Task 1: Migration SQL — Backup, IDs, Schema, Indexes

**Files:**
- Create: `supabase/migrations/20260405000001_analytics_governance_phase1.sql`

**Context:** Esta é a migration principal. Roda numa transação única. Cria backups, migra IDs, valida, adiciona FKs, expande schema, cria tabelas novas.

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/20260405000001_analytics_governance_phase1.sql
-- Analytics Data Governance: ID migration, schema expansion, new tables
-- Spec: docs/superpowers/specs/2026-04-04-analytics-data-governance-redesign-v3.md
-- All steps run in a single implicit transaction
--
-- NOTA: Esta migration NÃO contém backfill (aggregate_daily_metrics, backfill de orders).
-- O backfill é executado MANUALMENTE na Task 6 após todas as migrations serem aplicadas.
-- A function aggregate_daily_metrics() é criada na migration 000002.

-- ============================================================
-- STEP 1: Backup original IDs (for rollback)
-- ============================================================
CREATE TABLE _backup_analytics_events_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_events;

CREATE TABLE _backup_daily_metrics_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_daily_metrics;

CREATE TABLE _backup_product_metrics_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_product_metrics;

-- ============================================================
-- STEP 2: Migrate seller_id from auth.users.id → seller_profiles.id
-- Uses positive JOIN: only rows where seller_id matches a user_id get updated
-- If seller_id is already a seller_profiles.id, no match → row unchanged
-- ============================================================
UPDATE analytics_events ae
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = ae.seller_id;

UPDATE analytics_daily_metrics adm
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = adm.seller_id;

UPDATE analytics_product_metrics apm
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = apm.seller_id;

-- ============================================================
-- STEP 3: Validate — abort if orphan seller_ids found
-- ============================================================
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM analytics_events ae
    LEFT JOIN seller_profiles sp ON sp.id = ae.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_events';
  END IF;

  IF EXISTS (
    SELECT 1 FROM analytics_daily_metrics adm
    LEFT JOIN seller_profiles sp ON sp.id = adm.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_daily_metrics';
  END IF;

  IF EXISTS (
    SELECT 1 FROM analytics_product_metrics apm
    LEFT JOIN seller_profiles sp ON sp.id = apm.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_product_metrics';
  END IF;
END $$;

-- ============================================================
-- STEP 4: Add FK constraints
-- ============================================================
ALTER TABLE analytics_events
  ADD CONSTRAINT fk_analytics_events_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_daily_metrics
  ADD CONSTRAINT fk_daily_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_product_metrics
  ADD CONSTRAINT fk_product_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

-- ============================================================
-- STEP 5: Expand analytics_daily_metrics schema (add missing columns)
-- ============================================================
ALTER TABLE analytics_daily_metrics
  ADD COLUMN IF NOT EXISTS product_impressions INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cart_removes INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wishlist_adds INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS checkout_starts INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_ticket NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_total INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_new INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_returning INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_mobile INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_desktop INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_tablet INT DEFAULT 0;

-- Remove non-analytics columns if they exist
ALTER TABLE analytics_daily_metrics
  DROP COLUMN IF EXISTS customer_rating,
  DROP COLUMN IF EXISTS pending_balance;

-- ============================================================
-- STEP 6: Expand analytics_product_metrics schema
-- ============================================================
ALTER TABLE analytics_product_metrics
  ADD COLUMN IF NOT EXISTS impressions INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cart_adds INT DEFAULT 0;

-- ============================================================
-- STEP 7: Create analytics_job_log table
-- ============================================================
CREATE TABLE IF NOT EXISTS analytics_job_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  ran_at TIMESTAMPTZ DEFAULT now(),
  rows_processed INT DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  error_msg TEXT,
  duration_ms INT,
  metadata JSONB DEFAULT '{}'
);

ALTER TABLE analytics_job_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_job_log ON analytics_job_log
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- ============================================================
-- STEP 8: Performance indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_seller_profiles_user_id
  ON seller_profiles(user_id);

-- Unique partial index for sale event deduplication (race condition protection)
CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_sale_order_unique
  ON analytics_events ((event_data->>'order_id'), event_type, (event_data->>'is_order_total'))
  WHERE event_type = 'sale';

-- Index for daily cleanup queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events(created_at);

-- Index for aggregation queries (seller + date range)
CREATE INDEX IF NOT EXISTS idx_analytics_events_seller_date
  ON analytics_events(seller_id, created_at);
```

- [ ] **Step 2: Verificar que o SQL está sintaticamente correto**

Rodar no SQL Editor do Supabase com `BEGIN; ... ROLLBACK;` para validar sintaxe sem aplicar:

```sql
BEGIN;
-- (colar o conteúdo inteiro da migration aqui)
ROLLBACK;
```

Esperado: nenhum erro de sintaxe. O ROLLBACK desfaz tudo.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260405000001_analytics_governance_phase1.sql
git commit -m "chore(analytics): add Phase 1 migration — ID migration, schema expansion, indexes"
```

---

## Task 2: SQL Functions — aggregate_daily_metrics + cleanup_old_events

**Files:**
- Create: `supabase/migrations/20260405000002_analytics_aggregate_functions.sql`

**Context:** Estas funções são chamadas pelo pg_cron diariamente. `aggregate_daily_metrics` processa os últimos 2 dias (catch late inserts). `cleanup_old_events` só deleta se a agregação foi bem-sucedida.

- [ ] **Step 1: Criar migration com as funções**

```sql
-- supabase/migrations/20260405000002_analytics_aggregate_functions.sql
-- Analytics aggregation functions for pg_cron

-- ============================================================
-- aggregate_daily_metrics(start_date, end_date)
-- Default: processes previous 2 days. Accepts custom range for backfill.
-- Idempotent: UPSERT with full recalculation.
-- ============================================================
CREATE OR REPLACE FUNCTION aggregate_daily_metrics(
  p_start_date DATE DEFAULT CURRENT_DATE - 2,
  p_end_date DATE DEFAULT CURRENT_DATE - 1
)
RETURNS void AS $$
DECLARE
  v_start_ts TIMESTAMPTZ;
  v_end_ts TIMESTAMPTZ;
  v_rows_daily INT := 0;
  v_rows_product INT := 0;
  v_start_time TIMESTAMPTZ := clock_timestamp();
BEGIN
  v_start_ts := p_start_date::timestamptz;
  v_end_ts := (p_end_date + 1)::timestamptz; -- exclusive upper bound

  -- ---- DAILY METRICS ----
  WITH event_counts AS (
    SELECT
      seller_id,
      created_at::date as date,
      COUNT(*) FILTER (WHERE event_type = 'product_impression') as product_impressions,
      COUNT(*) FILTER (WHERE event_type = 'store_view') as store_views,
      COUNT(*) FILTER (WHERE event_type = 'product_view') as product_views,
      COUNT(*) FILTER (WHERE event_type = 'cart_add') as cart_adds,
      COUNT(*) FILTER (WHERE event_type = 'cart_remove') as cart_removes,
      COUNT(*) FILTER (WHERE event_type = 'wishlist_add') as wishlist_adds,
      COUNT(*) FILTER (WHERE event_type = 'checkout_start') as checkout_starts,
      COUNT(*) FILTER (WHERE event_type = 'order_review') as order_reviews,
      COUNT(DISTINCT event_data->>'session_id')
        FILTER (WHERE event_data->>'session_id' IS NOT NULL) as sessions_total,
      COUNT(DISTINCT event_data->>'session_id')
        FILTER (WHERE event_data->>'session_id' IS NOT NULL
                AND (event_data->>'is_first_visit')::boolean = true) as sessions_new,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'mobile') as device_mobile,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'desktop') as device_desktop,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'tablet') as device_tablet
    FROM analytics_events
    WHERE created_at >= v_start_ts AND created_at < v_end_ts
    GROUP BY seller_id, created_at::date
  ),
  order_counts AS (
    SELECT
      seller_id,
      created_at::date as date,
      COUNT(*) as sales_count,
      COALESCE(SUM(total_amount), 0) as sales_revenue,
      COALESCE(AVG(total_amount), 0) as avg_ticket
    FROM orders
    WHERE created_at >= v_start_ts AND created_at < v_end_ts
      AND status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    GROUP BY seller_id, created_at::date
  ),
  combined AS (
    SELECT
      COALESCE(e.seller_id, o.seller_id) as seller_id,
      COALESCE(e.date, o.date) as date,
      COALESCE(e.product_impressions, 0) as product_impressions,
      COALESCE(e.store_views, 0) as store_views,
      COALESCE(e.product_views, 0) as product_views,
      COALESCE(e.cart_adds, 0) as cart_adds,
      COALESCE(e.cart_removes, 0) as cart_removes,
      COALESCE(e.wishlist_adds, 0) as wishlist_adds,
      COALESCE(e.checkout_starts, 0) as checkout_starts,
      COALESCE(e.order_reviews, 0) as order_reviews,
      COALESCE(o.sales_count, 0) as sales_count,
      COALESCE(o.sales_revenue, 0) as sales_revenue,
      COALESCE(o.avg_ticket, 0) as avg_ticket,
      CASE WHEN COALESCE(e.store_views, 0) > 0
        THEN ROUND(COALESCE(o.sales_count, 0)::numeric / e.store_views * 100, 2)
        ELSE 0
      END as conversion_rate,
      COALESCE(e.sessions_total, 0) as sessions_total,
      COALESCE(e.sessions_new, 0) as sessions_new,
      COALESCE(e.sessions_total, 0) - COALESCE(e.sessions_new, 0) as sessions_returning,
      COALESCE(e.device_mobile, 0) as device_mobile,
      COALESCE(e.device_desktop, 0) as device_desktop,
      COALESCE(e.device_tablet, 0) as device_tablet
    FROM event_counts e
    FULL OUTER JOIN order_counts o ON e.seller_id = o.seller_id AND e.date = o.date
  )
  INSERT INTO analytics_daily_metrics (
    seller_id, date,
    product_impressions, store_views, product_views, cart_adds, cart_removes,
    wishlist_adds, checkout_starts, order_reviews,
    sales_count, sales_revenue, avg_ticket, conversion_rate,
    sessions_total, sessions_new, sessions_returning,
    device_mobile, device_desktop, device_tablet,
    updated_at
  )
  SELECT
    seller_id, date,
    product_impressions, store_views, product_views, cart_adds, cart_removes,
    wishlist_adds, checkout_starts, order_reviews,
    sales_count, sales_revenue, avg_ticket, conversion_rate,
    sessions_total, sessions_new, sessions_returning,
    device_mobile, device_desktop, device_tablet,
    now()
  FROM combined
  ON CONFLICT (seller_id, date) DO UPDATE SET
    product_impressions = EXCLUDED.product_impressions,
    store_views = EXCLUDED.store_views,
    product_views = EXCLUDED.product_views,
    cart_adds = EXCLUDED.cart_adds,
    cart_removes = EXCLUDED.cart_removes,
    wishlist_adds = EXCLUDED.wishlist_adds,
    checkout_starts = EXCLUDED.checkout_starts,
    order_reviews = EXCLUDED.order_reviews,
    sales_count = EXCLUDED.sales_count,
    sales_revenue = EXCLUDED.sales_revenue,
    avg_ticket = EXCLUDED.avg_ticket,
    conversion_rate = EXCLUDED.conversion_rate,
    sessions_total = EXCLUDED.sessions_total,
    sessions_new = EXCLUDED.sessions_new,
    sessions_returning = EXCLUDED.sessions_returning,
    device_mobile = EXCLUDED.device_mobile,
    device_desktop = EXCLUDED.device_desktop,
    device_tablet = EXCLUDED.device_tablet,
    updated_at = now();

  GET DIAGNOSTICS v_rows_daily = ROW_COUNT;

  -- ---- PRODUCT METRICS ----
  WITH product_events AS (
    SELECT
      ae.seller_id,
      ae.product_id,
      ae.created_at::date as date,
      COUNT(*) FILTER (WHERE ae.event_type = 'product_impression') as impressions,
      COUNT(*) FILTER (WHERE ae.event_type = 'product_view') as views,
      COUNT(*) FILTER (WHERE ae.event_type = 'cart_add') as cart_adds
    FROM analytics_events ae
    WHERE ae.created_at >= v_start_ts AND ae.created_at < v_end_ts
      AND ae.product_id IS NOT NULL
      AND ae.event_type IN ('product_impression', 'product_view', 'cart_add')
    GROUP BY ae.seller_id, ae.product_id, ae.created_at::date
  ),
  product_sales AS (
    SELECT
      o.seller_id,
      oi.product_id,
      o.created_at::date as date,
      COUNT(*) as sales,
      COALESCE(SUM(oi.total_price), 0) as revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= v_start_ts AND o.created_at < v_end_ts
      AND o.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    GROUP BY o.seller_id, oi.product_id, o.created_at::date
  ),
  product_combined AS (
    SELECT
      COALESCE(pe.seller_id, ps.seller_id) as seller_id,
      COALESCE(pe.product_id, ps.product_id) as product_id,
      COALESCE(pe.date, ps.date) as date,
      COALESCE(pe.impressions, 0) as impressions,
      COALESCE(pe.views, 0) as views,
      COALESCE(pe.cart_adds, 0) as cart_adds,
      COALESCE(ps.sales, 0) as sales,
      COALESCE(ps.revenue, 0) as revenue,
      CASE WHEN COALESCE(pe.views, 0) > 0
        THEN ROUND(COALESCE(ps.sales, 0)::numeric / pe.views * 100, 2)
        ELSE 0
      END as conversion_rate
    FROM product_events pe
    FULL OUTER JOIN product_sales ps
      ON pe.seller_id = ps.seller_id AND pe.product_id = ps.product_id AND pe.date = ps.date
  )
  INSERT INTO analytics_product_metrics (
    seller_id, product_id, date,
    impressions, views, cart_adds, sales, revenue, conversion_rate,
    updated_at
  )
  SELECT
    seller_id, product_id, date,
    impressions, views, cart_adds, sales, revenue, conversion_rate,
    now()
  FROM product_combined
  ON CONFLICT (seller_id, product_id, date) DO UPDATE SET
    impressions = EXCLUDED.impressions,
    views = EXCLUDED.views,
    cart_adds = EXCLUDED.cart_adds,
    sales = EXCLUDED.sales,
    revenue = EXCLUDED.revenue,
    conversion_rate = EXCLUDED.conversion_rate,
    updated_at = now();

  GET DIAGNOSTICS v_rows_product = ROW_COUNT;

  -- ---- LOG ----
  INSERT INTO analytics_job_log (job_name, rows_processed, status, duration_ms, metadata)
  VALUES (
    'aggregate_daily_metrics',
    v_rows_daily + v_rows_product,
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int,
    jsonb_build_object(
      'daily_rows', v_rows_daily,
      'product_rows', v_rows_product,
      'date_range', jsonb_build_array(p_start_date, p_end_date)
    )
  );

EXCEPTION WHEN OTHERS THEN
  INSERT INTO analytics_job_log (job_name, status, error_msg, duration_ms)
  VALUES (
    'aggregate_daily_metrics',
    'error',
    SQLERRM,
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int
  );
  RAISE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- cleanup_old_events()
-- Deletes raw events older than 90 days, ONLY if recent aggregation succeeded.
-- ============================================================
CREATE OR REPLACE FUNCTION cleanup_old_events()
RETURNS void AS $$
DECLARE
  v_deleted INT;
  v_start_time TIMESTAMPTZ := clock_timestamp();
BEGIN
  -- Safety check: only delete if aggregation ran successfully in last 36h
  IF NOT EXISTS (
    SELECT 1 FROM analytics_job_log
    WHERE job_name = 'aggregate_daily_metrics'
      AND status = 'success'
      AND ran_at > now() - interval '36 hours'
  ) THEN
    INSERT INTO analytics_job_log (job_name, status, error_msg)
    VALUES ('cleanup_old_events', 'error', 'Skipped: no recent successful aggregation found');
    RETURN;
  END IF;

  DELETE FROM analytics_events
  WHERE created_at < now() - interval '90 days';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  INSERT INTO analytics_job_log (job_name, rows_processed, status, duration_ms)
  VALUES (
    'cleanup_old_events',
    v_deleted,
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

- [ ] **Step 2: Validar sintaxe com BEGIN/ROLLBACK no SQL Editor**

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260405000002_analytics_aggregate_functions.sql
git commit -m "feat(analytics): add aggregate_daily_metrics and cleanup_old_events SQL functions"
```

---

## Task 3: Sale Trigger — Auto-create sale events from confirmed orders

**Files:**
- Create: `supabase/migrations/20260405000003_analytics_sale_trigger.sql`

**Context:** Bulk INSERT ... SELECT (2 statements, não N+1 loop). Usa ON CONFLICT DO NOTHING com o unique partial index da Task 1.

- [ ] **Step 1: Criar migration**

```sql
-- supabase/migrations/20260405000003_analytics_sale_trigger.sql
-- Auto-create sale analytics events when order status changes to confirmed

CREATE OR REPLACE FUNCTION create_sale_analytics_event()
RETURNS TRIGGER AS $$
BEGIN
  -- Only fire when order transitions to a success status
  IF NEW.status NOT IN ('PAYMENT_CONFIRMED', 'PAID') THEN
    RETURN NEW;
  END IF;

  -- Bulk insert: one event per order_item (single statement)
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  SELECT
    NEW.seller_id,
    'sale',
    oi.product_id,
    jsonb_build_object(
      'order_id', NEW.id,
      'quantity', oi.quantity,
      'unit_price', oi.unit_price,
      'total', oi.total_price,
      'is_order_total', false
    )
  FROM order_items oi
  WHERE oi.order_id = NEW.id
  ON CONFLICT DO NOTHING;

  -- One aggregate event for the full order
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  VALUES (
    NEW.seller_id,
    'sale',
    NULL,
    jsonb_build_object(
      'order_id', NEW.id,
      'total', NEW.total_amount,
      'payment_method', NEW.payment_method,
      'is_order_total', true
    )
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

ALTER FUNCTION create_sale_analytics_event() OWNER TO postgres;
REVOKE ALL ON FUNCTION create_sale_analytics_event() FROM PUBLIC;

CREATE TRIGGER trg_order_sale_analytics
  AFTER UPDATE ON orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION create_sale_analytics_event();
```

- [ ] **Step 2: Validar sintaxe com BEGIN/ROLLBACK**

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260405000003_analytics_sale_trigger.sql
git commit -m "feat(analytics): add sale event trigger with bulk INSERT and dedup protection"
```

---

## Task 4: pg_cron Scheduling

**Files:**
- Create: `supabase/migrations/20260405000004_analytics_pgcron_schedule.sql`

**Context:** Agendar as funções de agregação e cleanup. O pg_cron precisa da extension habilitada.

- [ ] **Step 1: Criar migration**

```sql
-- supabase/migrations/20260405000004_analytics_pgcron_schedule.sql
-- Schedule analytics cron jobs

-- Ensure pg_cron is enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Daily aggregation at 03:00 UTC (processes previous 2 days)
SELECT cron.schedule(
  'aggregate-daily-metrics',
  '0 3 * * *',
  $$SELECT aggregate_daily_metrics()$$
);

-- Daily cleanup at 05:00 UTC (only if aggregation succeeded)
SELECT cron.schedule(
  'cleanup-old-events',
  '0 5 * * *',
  $$SELECT cleanup_old_events()$$
);
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260405000004_analytics_pgcron_schedule.sql
git commit -m "chore(analytics): schedule pg_cron jobs for daily aggregation and cleanup"
```

---

## Task 5: RLS Policies Update

**Files:**
- Create: `supabase/migrations/20260405000005_analytics_rls_final.sql`

**Context:** Atualizar RLS para o novo ID scheme. Seller SELECT usa subquery em seller_profiles. Anon/auth INSERT policies permanecem.

- [ ] **Step 1: Criar migration**

```sql
-- supabase/migrations/20260405000005_analytics_rls_final.sql
-- Update RLS policies for new seller_profiles.id scheme

-- ---- analytics_events ----
-- Drop old policies (names may vary — use IF EXISTS)
DROP POLICY IF EXISTS seller_select ON analytics_events;
DROP POLICY IF EXISTS authenticated_insert ON analytics_events;
DROP POLICY IF EXISTS anon_insert ON analytics_events;
DROP POLICY IF EXISTS admin_select ON analytics_events;
DROP POLICY IF EXISTS "Allow anonymous insert for specific event types" ON analytics_events;
DROP POLICY IF EXISTS "Allow authenticated users to insert analytics" ON analytics_events;
DROP POLICY IF EXISTS "Allow sellers to view own analytics" ON analytics_events;

-- New policies
CREATE POLICY seller_select_events ON analytics_events FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY authenticated_insert_events ON analytics_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY anon_insert_events ON analytics_events FOR INSERT
  WITH CHECK (
    auth.uid() IS NULL
    AND event_type IN (
      'product_view', 'store_view', 'product_impression',
      'cart_add', 'cart_remove', 'wishlist_add', 'wishlist_remove',
      'checkout_start', 'checkout_step', 'search', 'filter_applied'
    )
  );

CREATE POLICY admin_select_events ON analytics_events FOR SELECT
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN'));

-- ---- analytics_daily_metrics ----
ALTER TABLE analytics_daily_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS seller_select ON analytics_daily_metrics;
CREATE POLICY seller_select_daily ON analytics_daily_metrics FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- ---- analytics_product_metrics ----
ALTER TABLE analytics_product_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS seller_select ON analytics_product_metrics;
CREATE POLICY seller_select_products ON analytics_product_metrics FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- ---- analytics_insights (already has policies, ensure they match) ----
DROP POLICY IF EXISTS seller_select ON analytics_insights;
DROP POLICY IF EXISTS seller_update ON analytics_insights;
DROP POLICY IF EXISTS seller_delete ON analytics_insights;
DROP POLICY IF EXISTS "Sellers can view own insights" ON analytics_insights;
DROP POLICY IF EXISTS "Sellers can update own insights" ON analytics_insights;

CREATE POLICY seller_select_insights ON analytics_insights FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_update_insights ON analytics_insights FOR UPDATE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_delete_insights ON analytics_insights FOR DELETE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260405000005_analytics_rls_final.sql
git commit -m "chore(analytics): update RLS policies for seller_profiles.id scheme"
```

---

## Task 6: Backfill — Rodar agregação e preencher gap de orders

**Context:** Após aplicar as migrations 1-5, rodar manualmente no SQL Editor. NÃO é uma migration file — são comandos one-shot.

- [ ] **Step 1: Rodar pre-migration snapshot**

```sql
SELECT 'analytics_events' as tbl, count(*) as rows, count(DISTINCT seller_id) as sellers FROM analytics_events
UNION ALL SELECT 'daily_metrics', count(*), count(DISTINCT seller_id) FROM analytics_daily_metrics
UNION ALL SELECT 'product_metrics', count(*), count(DISTINCT seller_id) FROM analytics_product_metrics;
```

Salvar o output.

- [ ] **Step 2: Aplicar TODAS as migrations pendentes (000001 a 000006)**

Rodar via `supabase db push` — isso aplica as 6 migrations de uma vez, INCLUINDO a 000006 (drop do trigger antigo). Isso é intencional: Phase 1 (DB) e Phase 2 (frontend) deployam juntas, então o frontend novo será deployado imediatamente após este step. NÃO aplique as migrations sem ter o frontend pronto para deploy.

- [ ] **Step 3: Verificar que a migration rodou corretamente**

```sql
-- Todos orphans = 0
SELECT 'analytics_events' as tbl, count(*) as total,
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)) as valid_ids,
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles)) as orphans
FROM analytics_events
UNION ALL
SELECT 'daily_metrics', count(*),
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)),
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles))
FROM analytics_daily_metrics
UNION ALL
SELECT 'product_metrics', count(*),
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)),
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles))
FROM analytics_product_metrics;

-- FKs ativas
SELECT conname, conrelid::regclass FROM pg_constraint
WHERE conname LIKE 'fk_%_seller' AND contype = 'f';
```

- [ ] **Step 4: Rodar agregação para eventos existentes**

```sql
SELECT aggregate_daily_metrics('2026-03-27'::date, CURRENT_DATE);
```

Verificar: `SELECT count(*) FROM analytics_daily_metrics;` — deve ser > 45.

- [ ] **Step 5: Backfill gap de orders (Jan-Mar 2026)**

```sql
INSERT INTO analytics_daily_metrics (seller_id, date, sales_count, sales_revenue, avg_ticket)
SELECT
  o.seller_id,
  o.created_at::date,
  COUNT(*),
  SUM(o.total_amount),
  AVG(o.total_amount)
FROM orders o
WHERE o.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
  AND o.created_at::date < '2026-03-27'
  AND NOT EXISTS (
    SELECT 1 FROM analytics_daily_metrics adm
    WHERE adm.seller_id = o.seller_id AND adm.date = o.created_at::date
  )
GROUP BY o.seller_id, o.created_at::date
ON CONFLICT (seller_id, date) DO UPDATE SET
  sales_count = EXCLUDED.sales_count,
  sales_revenue = EXCLUDED.sales_revenue,
  avg_ticket = EXCLUDED.avg_ticket;
```

- [ ] **Step 6: Verificação final do backfill**

```sql
-- Contagem total de métricas
SELECT count(*), min(date), max(date) FROM analytics_daily_metrics;

-- Cron jobs agendados
SELECT jobid, jobname, schedule FROM cron.job;

-- Tabelas de backup existem
SELECT count(*) FROM _backup_analytics_events_ids;
SELECT count(*) FROM _backup_daily_metrics_ids;
SELECT count(*) FROM _backup_product_metrics_ids;
```

---

## Task 7: Simplificar use-seller-id.ts

**Files:**
- Modify: `src/hooks/dashboard/use-seller-id.ts`

**Context:** Remover `sellerId` (auth UID) do retorno. Todos os consumers passam a usar `sellerProfileId`. O hook fica mais simples.

- [ ] **Step 1: Reescrever o hook**

Ler o arquivo atual (`src/hooks/dashboard/use-seller-id.ts`, 54 linhas) e reescrever para retornar apenas `sellerProfileId`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/useAuthSupabase';

interface UseSellerIdResult {
  sellerProfileId: string | null;
  slug: string | null;
  hasProducts: boolean | null;
  isLoading: boolean;
  error: Error | null;
}

export function useSellerId(): UseSellerIdResult {
  const { user } = useAuthSupabase();

  const { data, isLoading, error } = useQuery({
    queryKey: ['seller-profile-id', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data: profile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id, slug')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) return null;

      const { count, error: countError } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', profile.id)
        .eq('status', 'ACTIVE');

      if (countError) throw countError;

      return {
        sellerProfileId: profile.id,
        slug: profile.slug,
        hasProducts: (count ?? 0) > 0,
      };
    },
    enabled: !!user?.id,
    staleTime: Infinity,
  });

  return {
    sellerProfileId: data?.sellerProfileId ?? null,
    slug: data?.slug ?? null,
    hasProducts: data?.hasProducts ?? null,
    isLoading,
    error: error as Error | null,
  };
}
```

- [ ] **Step 2: Verificar que compila**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Vai dar erros nos consumers que ainda usam `sellerId` — esperado. Serão corrigidos nas tasks seguintes.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-seller-id.ts
git commit -m "refactor(dashboard): simplify useSellerId to return only sellerProfileId"
```

---

## Task 8: Simplificar tracking — use-analytics.ts

**Files:**
- Modify: `src/hooks/analytics/use-analytics.ts` (420 lines)

**Context:** Remover distinção CLIENT/SELLER para seller_id. O hook agora recebe `seller_profiles.id` diretamente do caller. Remover query de validação de user_type. Remover fallback a `user.id`. Este é o arquivo mais complexo do plano (420 linhas) — seguir as regras defensivas abaixo.

**Regras defensivas — NÃO modificar:**
- Debounce de 2 segundos entre eventos idênticos
- Enriquecimento via `getAnalyticsEnrichment()` (session_id, device_type, etc.)
- Consent handling (consent_given, consent_timestamp)
- RLS error handling (catch silencioso de 401/403)
- Invalidação de query keys no onSuccess
- A assinatura pública das funções `trackProductView`, `trackStoreView`, `trackCartAdd`, `trackOrderReview`, `trackSale`, `trackEvent` (nomes e parâmetros)

- [ ] **Step 1: Ler o arquivo atual COMPLETAMENTE**

Ler `src/hooks/analytics/use-analytics.ts` (420 linhas). Entender:
- A estrutura de `trackEvent` (mutation principal)
- Como `seller_id` é determinado hoje (CLIENT vs SELLER branch)
- A query de `users.user_type` usada para validação
- O que é passado para o INSERT em `analytics_events`

- [ ] **Step 2: Editar — simplificar seller_id handling**

As edições específicas dependem do conteúdo exato do arquivo. O princípio é:

1. Na função `trackEvent`: remover a lógica que distingue CLIENT vs SELLER para determinar seller_id. O `seller_id` agora vem direto do `eventData.seller_id` que o caller passa. Não há mais fallback para `user.id`.

2. Remover a query `supabase.from('users').select('user_type')` usada para validação — não é mais necessária.

3. **MANTER INTACTO:** debouncing, enrichment, session_id, consent, RLS error handling, invalidação de query keys.

4. Cada função `trackProductView`, `trackStoreView`, `trackCartAdd`, etc. recebe `sellerId` como parâmetro — esse valor agora É `seller_profiles.id`. Não precisa de conversão. Manter as mesmas assinaturas.

- [ ] **Step 3: Verificar compilação**

```bash
npx tsc --noEmit 2>&1 | grep -i "use-analytics" | head -10
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/analytics/use-analytics.ts
git commit -m "refactor(analytics): simplify tracking to accept seller_profiles.id directly"
```

---

## Task 9: Simplificar tracking — use-product-impression.ts + AnalyticsConsentContext

**Files:**
- Modify: `src/hooks/analytics/use-product-impression.ts` (95 lines)
- Modify: `src/contexts/AnalyticsConsentContext.tsx` (205 lines)
- Modify: `src/hooks/analytics/use-analytics-unified.ts` (193 lines)

- [ ] **Step 1: use-product-impression.ts — remover convertSellerIdForAnalytics**

Ler o arquivo. Remover o import de `convertSellerIdForAnalytics` e a chamada dentro do useEffect. O `sellerProfileId` recebido como parâmetro é usado diretamente em `queueImpression(productId, sellerProfileId)`.

- [ ] **Step 2: AnalyticsConsentContext.tsx — aceitar seller_profiles.id direto**

Ler o arquivo. A lógica de tracking para anonymous users já recebe `eventData.seller_id` direto do caller. Verificar que não há nenhuma conversão de ID happening. Remover qualquer import de `seller-id-converter` se existir.

- [ ] **Step 3: use-analytics-unified.ts — verificar adaptadores**

Ler o arquivo. Os adaptadores (`adaptedTrackProductView`, etc.) passam `sellerId` direto — isso agora é `seller_profiles.id`. Verificar que não há conversão.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/analytics/use-product-impression.ts src/contexts/AnalyticsConsentContext.tsx src/hooks/analytics/use-analytics-unified.ts
git commit -m "refactor(analytics): remove ID conversion from impression tracking and consent context"
```

---

## Task 10: Fix tracking call sites

**Files:**
- Modify: `src/pages/store/StorePage.tsx:334`
- Modify: `src/pages/product/ProductDetailsPage.tsx:20,343`
- Modify: `src/contexts/CartContext.tsx:91-122`
- Modify: `src/contexts/CheckoutContext.tsx:59-92`
- Modify: `src/components/checkout/CheckoutReviewStep.tsx:55-78`

- [ ] **Step 1: StorePage.tsx — fix bug na linha 334**

```typescript
// ANTES (bug — fallback mistura IDs):
const sellerId = store.user_id || store.id;

// DEPOIS (store.id já é seller_profiles.id):
const sellerId = store.id;
```

- [ ] **Step 2: ProductDetailsPage.tsx — remover converter**

Remover o import na linha 20:
```typescript
// REMOVER:
import { convertSellerIdForAnalytics } from '@utils/analytics/seller-id-converter';
```

Substituir a conversão na linha 343:
```typescript
// ANTES:
const userId = await convertSellerIdForAnalytics(product.seller_id);
if (!userId) return;
await trackProductView(product.id, userId, { ... });

// DEPOIS:
if (!product.seller_id) return;
await trackProductView(product.id, product.seller_id, { ... });
```

- [ ] **Step 3: CartContext.tsx — simplificar getSellerIdFromProduct**

Substituir a função `getSellerIdFromProduct` (linhas 91-122) que faz 2 queries (product → seller_profile → user_id) por uma versão que retorna `product.seller_id` direto:

```typescript
const getSellerIdFromProduct = useCallback(async (productId: string): Promise<string | null> => {
  const { data: product, error } = await supabase
    .from('products')
    .select('seller_id')
    .eq('id', productId)
    .maybeSingle();

  if (error || !product?.seller_id) {
    console.warn('Produto não encontrado para analytics:', productId);
    return null;
  }

  return product.seller_id; // já é seller_profiles.id
}, []);
```

- [ ] **Step 4: CheckoutContext.tsx — simplificar getSellerIdFromCart**

Mesma simplificação: retornar `product.seller_id` direto sem a segunda query em seller_profiles:

```typescript
const getSellerIdFromCart = useCallback(async (): Promise<string | null> => {
  if (!checkoutItems || checkoutItems.length === 0) return null;

  try {
    const firstItem = checkoutItems[0];
    const { data: product, error } = await supabase
      .from('products')
      .select('seller_id')
      .eq('id', firstItem.productId)
      .maybeSingle();

    if (error || !product?.seller_id) {
      console.warn('Produto não encontrado para buscar seller_id:', firstItem.productId);
      return null;
    }

    return product.seller_id; // já é seller_profiles.id
  } catch (error) {
    console.warn('Erro ao buscar seller_id do carrinho:', error);
    return null;
  }
}, [checkoutItems]);
```

- [ ] **Step 5: CheckoutReviewStep.tsx — simplificar (linhas 55-78)**

Mesmo padrão: remover a segunda query em seller_profiles, usar `product.seller_id` direto.

- [ ] **Step 6: Commit**

```bash
git add src/pages/store/StorePage.tsx src/pages/product/ProductDetailsPage.tsx src/contexts/CartContext.tsx src/contexts/CheckoutContext.tsx src/components/checkout/CheckoutReviewStep.tsx
git commit -m "refactor(analytics): simplify all tracking call sites to use seller_profiles.id directly"
```

---

## Task 11: Deletar seller-id-converter.ts

**Files:**
- Delete: `src/utils/analytics/seller-id-converter.ts`

- [ ] **Step 1: Verificar que ninguém mais importa o arquivo**

```bash
grep -r "seller-id-converter" src/ --include="*.ts" --include="*.tsx"
```

Esperado: 0 resultados (todos os imports foram removidos nas tasks anteriores).

- [ ] **Step 2: Deletar o arquivo**

```bash
rm src/utils/analytics/seller-id-converter.ts
```

- [ ] **Step 3: Verificar compilação**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Esperado: sem erros relacionados a seller-id-converter.

- [ ] **Step 4: Commit**

```bash
git add -u src/utils/analytics/seller-id-converter.ts
git commit -m "refactor(analytics): delete seller-id-converter — no longer needed"
```

---

## Task 12: Reescrever use-dashboard-kpis.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-kpis.ts` (192 lines)

**Context:** De 11 queries em raw events + orders → 2 queries em `analytics_daily_metrics` (período atual + anterior).

- [ ] **Step 1: Ler o hook atual E a página que o consome**

Ler `src/hooks/dashboard/use-dashboard-kpis.ts` (192 linhas) E `src/pages/seller/analytics/SellerAnalyticsPro.tsx`. Anotar:
- A interface `DashboardKpis` (ou o tipo de retorno do hook)
- Quais campos exatos a página acessa (ex: `data.revenue`, `data.salesTrend`, etc.)
- A assinatura do hook (parâmetros aceitos)

A nova implementação DEVE retornar a mesma interface com os mesmos nomes de campos.

- [ ] **Step 2: Reescrever o hook baseado no que leu**

O novo hook faz 2 queries: SUM das colunas do período atual e do período anterior. O código abaixo é REFERÊNCIA ESTRUTURAL — adaptar os nomes de campos para corresponder à interface real lida no Step 1.

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import { getDateRange, type DashboardPeriod } from './constants';

// Manter a mesma interface de retorno que o hook antigo exportava
// (copiar a interface DashboardKpis do arquivo atual)

export function useDashboardKpis(period: DashboardPeriod) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard', 'kpis', sellerProfileId, period],
    queryFn: async () => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);

      // Query current period
      const { data: current, error: currentError } = await supabase
        .from('analytics_daily_metrics')
        .select('store_views, product_views, product_impressions, cart_adds, sales_count, sales_revenue, avg_ticket, conversion_rate')
        .eq('seller_id', sellerProfileId)
        .gte('date', startDate.split('T')[0])
        .lte('date', endDate.split('T')[0]);

      if (currentError) throw currentError;

      // Query previous period
      const { data: previous, error: prevError } = await supabase
        .from('analytics_daily_metrics')
        .select('store_views, product_views, product_impressions, cart_adds, sales_count, sales_revenue')
        .eq('seller_id', sellerProfileId)
        .gte('date', prevStartDate.split('T')[0])
        .lte('date', prevEndDate.split('T')[0]);

      if (prevError) throw prevError;

      // Aggregate rows into totals
      const sum = (rows: any[], col: string) =>
        rows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0);

      const curRevenue = sum(current, 'sales_revenue');
      const curSales = sum(current, 'sales_count');
      const curStoreViews = sum(current, 'store_views');
      const curProductViews = sum(current, 'product_views');
      const curImpressions = sum(current, 'product_impressions');
      const curCartAdds = sum(current, 'cart_adds');
      const curAvgTicket = curSales > 0 ? curRevenue / curSales : 0;
      const curConversion = curStoreViews > 0 ? (curSales / curStoreViews) * 100 : 0;

      const prevRevenue = sum(previous, 'sales_revenue');
      const prevSales = sum(previous, 'sales_count');
      const prevStoreViews = sum(previous, 'store_views');
      const prevProductViews = sum(previous, 'product_views');
      const prevImpressions = sum(previous, 'product_impressions');
      const prevCartAdds = sum(previous, 'cart_adds');
      const prevAvgTicket = prevSales > 0 ? prevRevenue / prevSales : 0;
      const prevConversion = prevStoreViews > 0 ? (prevSales / prevStoreViews) * 100 : 0;

      const trend = (cur: number, prev: number) =>
        prev === 0 ? (cur > 0 ? 100 : 0) : ((cur - prev) / prev) * 100;

      // Build series from daily rows for sparklines
      const series = current.map((row: any) => ({
        date: row.date || '',
        revenue: Number(row.sales_revenue) || 0,
        sales: Number(row.sales_count) || 0,
      }));

      // Favorites query (from products, not daily_metrics)
      const { data: favData } = await supabase
        .from('products')
        .select('total_favorites_count')
        .eq('seller_id', sellerProfileId);

      const favorites = favData?.reduce((acc, p) => acc + (p.total_favorites_count || 0), 0) ?? 0;

      return {
        revenue: curRevenue,
        revenueTrend: trend(curRevenue, prevRevenue),
        sales: curSales,
        salesTrend: trend(curSales, prevSales),
        conversionRate: curConversion,
        conversionTrend: trend(curConversion, prevConversion),
        avgTicket: curAvgTicket,
        avgTicketTrend: trend(curAvgTicket, prevAvgTicket),
        impressions: curImpressions,
        impressionsTrend: trend(curImpressions, prevImpressions),
        storeViews: curStoreViews,
        storeViewsTrend: trend(curStoreViews, prevStoreViews),
        productViews: curProductViews,
        productViewsTrend: trend(curProductViews, prevProductViews),
        cartAdds: curCartAdds,
        cartAddsTrend: trend(curCartAdds, prevCartAdds),
        favorites,
        series,
      };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
```

**IMPORTANTE:** A interface de retorno deve corresponder EXATAMENTE ao que `SellerAnalyticsPro.tsx` espera. Ler a página primeiro para confirmar os nomes dos campos.

- [ ] **Step 3: Verificar compilação**

```bash
npx tsc --noEmit 2>&1 | grep -i "kpis\|SellerAnalyticsPro" | head -10
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-kpis.ts
git commit -m "refactor(dashboard): rewrite KPIs hook to read from daily_metrics"
```

---

## Task 13: Reescrever use-dashboard-chart.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-chart.ts` (199 lines)

- [ ] **Step 1: Ler o hook atual E a página SellerAnalyticsPro.tsx**

Ler `src/hooks/dashboard/use-dashboard-chart.ts` (199 linhas) E verificar como `SellerAnalyticsPro.tsx` consome o retorno (nomes de campos, tipo esperado). A nova implementação DEVE manter a mesma interface.

- [ ] **Step 2: Reescrever baseado no que leu (código abaixo é referência estrutural)**

O novo hook faz 1 query: `SELECT date, store_views, product_views, sales_count, sales_revenue, cart_adds, conversion_rate FROM analytics_daily_metrics WHERE seller_id = ? AND date BETWEEN ? AND ? ORDER BY date`.

Para o período anterior (compare mode), faz 1 query adicional.

A lógica de agregação semanal para períodos 60d/90d pode ficar no frontend (é simples group-by-week em poucos rows).

- [ ] **Step 3: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-chart.ts
git commit -m "refactor(dashboard): rewrite chart hook to read from daily_metrics"
```

---

## Task 14: Reescrever use-dashboard-funnel.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-funnel.ts` (196 lines)

- [ ] **Step 1: Ler hook atual E SellerAnalyticsPro.tsx para a interface real**

Anotar nomes exatos de campos que a página consome. A nova implementação DEVE manter a mesma interface.

- [ ] **Step 2: Reescrever baseado no que leu (código abaixo é referência estrutural)**

```typescript
// 1 query: SUM das colunas de funil no período
const { data, error } = await supabase
  .from('analytics_daily_metrics')
  .select('store_views, product_views, cart_adds, order_reviews, sales_count')
  .eq('seller_id', sellerProfileId)
  .gte('date', start)
  .lte('date', end);

// Somar e calcular rates
const storeViews = sum(data, 'store_views');
const productViews = sum(data, 'product_views');
const cartAdds = sum(data, 'cart_adds');
const orderReviews = sum(data, 'order_reviews');
const sales = sum(data, 'sales_count');

// Rates
const storeToProduct = storeViews > 0 ? (productViews / storeViews) * 100 : 0;
const productToCart = productViews > 0 ? (cartAdds / productViews) * 100 : 0;
const cartToCheckout = cartAdds > 0 ? (orderReviews / cartAdds) * 100 : 0;
const checkoutToSale = orderReviews > 0 ? (sales / orderReviews) * 100 : 0;
```

Aplicar benchmarks de `constants.ts` para determinar `level: 'above' | 'average' | 'below'` de cada rate.

- [ ] **Step 3: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-funnel.ts
git commit -m "refactor(dashboard): rewrite funnel hook to read from daily_metrics"
```

---

## Task 15: Reescrever use-dashboard-behavior.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-behavior.ts` (135 lines)

- [ ] **Step 1: Ler hook atual e anotar interface**

- [ ] **Step 2: Reescrever para 1 query em daily_metrics**

```typescript
// 1 query: SUM de behavior columns
const { data, error } = await supabase
  .from('analytics_daily_metrics')
  .select('sessions_total, sessions_new, sessions_returning, device_mobile, device_desktop, device_tablet, date')
  .eq('seller_id', sellerProfileId)
  .gte('date', start)
  .lte('date', end);

// Device distribution
const mobile = sum(data, 'device_mobile');
const desktop = sum(data, 'device_desktop');
const tablet = sum(data, 'device_tablet');
const total = mobile + desktop + tablet;

// Peak days: group by day-of-week
const dayGroups = data.reduce((acc, row) => {
  const dayOfWeek = new Date(row.date).getDay();
  acc[dayOfWeek] = (acc[dayOfWeek] || 0) + (row.sessions_total || 0);
  return acc;
}, {} as Record<number, number>);
```

- [ ] **Step 3: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-behavior.ts
git commit -m "refactor(dashboard): rewrite behavior hook to read from daily_metrics"
```

---

## Task 16: Reescrever use-dashboard-products.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-products.ts` (304 lines)

- [ ] **Step 1: Ler hook atual E SellerAnalyticsPro.tsx para a interface real**

Anotar nomes exatos de campos que a página consome. A nova implementação DEVE manter a mesma interface.

- [ ] **Step 2: Reescrever baseado no que leu (código abaixo é referência estrutural)**

O novo hook faz:
1. 1 query em `analytics_product_metrics` agrupada por product_id (período atual)
2. 1 query em `analytics_product_metrics` (período anterior, para trend)
3. 1 query em `products` para dados do produto (nome, imagem, categoria, preço, estoque)
4. JOIN no frontend

```typescript
// Product metrics
const { data: metrics } = await supabase
  .from('analytics_product_metrics')
  .select('product_id, impressions, views, cart_adds, sales, revenue, conversion_rate')
  .eq('seller_id', sellerProfileId)
  .gte('date', start)
  .lte('date', end);

// Aggregate by product_id
const byProduct = metrics.reduce((acc, row) => {
  const pid = row.product_id;
  if (!acc[pid]) acc[pid] = { impressions: 0, views: 0, cartAdds: 0, sales: 0, revenue: 0 };
  acc[pid].impressions += row.impressions || 0;
  acc[pid].views += row.views || 0;
  acc[pid].cartAdds += row.cart_adds || 0;
  acc[pid].sales += row.sales || 0;
  acc[pid].revenue += Number(row.revenue) || 0;
  return acc;
}, {} as Record<string, any>);
```

- [ ] **Step 3: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-products.ts
git commit -m "refactor(dashboard): rewrite products hook to read from product_metrics"
```

---

## Task 17: Reescrever use-dashboard-insights.ts

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-insights.ts` (583 lines)

**Context:** O hook atual (583 linhas) gera insights no frontend via `buildAnalyticsSnapshot` + `generateInsights` + persistência. O novo hook só lê da tabela `analytics_insights` — a geração agora é feita pela Edge Function.

- [ ] **Step 1: Ler hook atual e anotar a interface DashboardInsight**

- [ ] **Step 2: Reescrever — read-only, sem geração**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';

// Manter a interface DashboardInsight do hook antigo

export function useDashboardInsights(period: string, enabled = true) {
  const { sellerProfileId } = useSellerId();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['dashboard', 'insights', sellerProfileId],
    queryFn: async () => {
      if (!sellerProfileId) return [];

      const { data, error } = await supabase
        .from('analytics_insights')
        .select('id, insight_type, title, description, priority, category, action_url, trigger_text, created_at')
        .eq('seller_id', sellerProfileId)
        .eq('is_read', false)
        .or('expires_at.is.null,expires_at.gt.now()')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        type: row.insight_type,
        title: row.title,
        description: row.description,
        priority: row.priority,
        category: row.category,
        actionUrl: row.action_url,
        triggerText: row.trigger_text,
        createdAt: row.created_at,
      }));
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });

  // Mutation to mark insight as read
  const resolveInsight = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from('analytics_insights')
        .update({ is_read: true })
        .eq('id', insightId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'insights'] });
    },
  });

  return {
    insights: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    resolveInsight: resolveInsight.mutate,
  };
}
```

De 583 linhas para ~60. A complexidade toda move para a Edge Function.

- [ ] **Step 3: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-insights.ts
git commit -m "refactor(dashboard): rewrite insights hook as read-only (generation moves to Edge Function)"
```

---

## Task 18: Atualizar hooks que não mudam de lógica (customers, operations, coupons)

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-customers.ts`
- Modify: `src/hooks/dashboard/use-dashboard-operations.ts`
- Modify: `src/hooks/dashboard/use-dashboard-coupons.ts`

**Context:** Estes hooks não mudam de lógica, mas precisam trocar `sellerId` por `sellerProfileId` nas queries de `analytics_events` (customers) e ajustar o import de `useSellerId`.

- [ ] **Step 1: use-dashboard-customers.ts**

Ler o arquivo. Trocar:
- `const { sellerId, sellerProfileId } = useSellerId()` → `const { sellerProfileId } = useSellerId()`
- Queries em `analytics_events` que usavam `sellerId` → usar `sellerProfileId`
- Queries em `orders` que usavam `sellerProfileId` → manter como está

- [ ] **Step 2: use-dashboard-operations.ts**

Mesma troca: `sellerId` → `sellerProfileId` onde necessário.

- [ ] **Step 3: use-dashboard-coupons.ts**

Mesma troca.

- [ ] **Step 4: Verificar compilação e commit**

```bash
git add src/hooks/dashboard/use-dashboard-customers.ts src/hooks/dashboard/use-dashboard-operations.ts src/hooks/dashboard/use-dashboard-coupons.ts
git commit -m "refactor(dashboard): update remaining hooks to use sellerProfileId exclusively"
```

---

## Task 19: Remover trigger_update_product_metrics

**Files:**
- Create: `supabase/migrations/20260405000006_drop_old_product_metrics_trigger.sql`

**Context:** Este trigger é removido JUNTO com o deploy dos novos hooks (Phase 2). Não antes.

- [ ] **Step 1: Criar migration**

```sql
-- supabase/migrations/20260405000006_drop_old_product_metrics_trigger.sql
-- Remove old trigger that updated product_metrics on each analytics_events INSERT
-- Safe to remove: product_metrics are now computed by aggregate_daily_metrics() pg_cron job

DROP TRIGGER IF EXISTS trigger_update_product_metrics ON analytics_events;
DROP FUNCTION IF EXISTS update_product_metrics_on_event();
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260405000006_drop_old_product_metrics_trigger.sql
git commit -m "chore(analytics): drop old product_metrics trigger (replaced by pg_cron aggregation)"
```

---

## Task 20: Deletar arquivos de insights do frontend

**Files:**
- Delete: todos os 15 arquivos em `src/utils/insights/`

**Context:** A lógica move para a Edge Function (Task 22). O código NÃO é descartado — é adaptado na Edge Function.

- [ ] **Step 0: ANTES de deletar — ler e salvar a lógica dos geradores para referência**

Ler os seguintes arquivos e salvar o conteúdo como referência para a Task 22 (portar para Edge Function):
- `src/utils/insights/generate-insights.ts` (165 linhas) — pipeline principal
- `src/utils/insights/generate-funnel-insights.ts` (128 linhas) — benchmarks de funil
- `src/utils/insights/generate-catalog-insights.ts` (104 linhas) — qualidade do catálogo
- `src/utils/insights/generate-compound-insights.ts` (46 linhas) — padrões compostos
- `src/utils/insights/generate-temporal-insights.ts` (78 linhas) — tendências
- `src/utils/insights/generate-product-insights.ts` (77 linhas) — performance por produto
- `src/utils/insights/generate-rating-insights.ts` (31 linhas) — avaliações
- `src/utils/insights/generate-segmentation-insights.ts` (47 linhas) — segmentação
- `src/utils/insights/prioritize.ts` (163 linhas) — filtragem e priorização
- `src/utils/insights/funnel-rates.ts` (44 linhas) — cálculo de rates

O agente deve manter esta lógica em contexto para a Task 22. NÃO simplificar ou reescrever — portar fielmente.

- [ ] **Step 1: Verificar que nenhum import aponta para esses arquivos**

```bash
grep -r "from.*utils/insights" src/ --include="*.ts" --include="*.tsx" | grep -v "node_modules"
```

Se ainda houver imports (provavelmente em `use-dashboard-insights.ts` antigo), verificar que foram removidos na Task 17.

- [ ] **Step 2: Deletar os arquivos**

```bash
rm -rf src/utils/insights/
```

- [ ] **Step 3: Verificar compilação**

```bash
npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add -u src/utils/insights/
git commit -m "refactor(analytics): remove frontend insight generation — logic moves to Edge Function"
```

---

## Task 21: Vercel Cron + API Route para insights

**Files:**
- Modify: `vercel.json`
- Create: `api/cron/generate-insights.ts`

**Context:** Esta é a Phase 3 — deploya separado, após Phases 1+2 estarem estáveis.

- [ ] **Step 0: Verificar onde criar a API route**

Este projeto é um Vite SPA (NÃO é Next.js). Verificar se existe diretório `api/` na raiz do projeto:

```bash
ls -la api/ 2>/dev/null || echo "diretório api/ não existe"
ls -la pages/api/ 2>/dev/null || echo "diretório pages/api/ não existe"
ls -la src/app/api/ 2>/dev/null || echo "diretório src/app/api/ não existe"
```

Para Vercel com Vite SPA, API routes serverless ficam no diretório `api/` na raiz. O Vercel detecta automaticamente e as serve como serverless functions, independente do framework do SPA. Se o diretório `api/` não existir, criar.

- [ ] **Step 1: Adicionar cron ao vercel.json**

Ler `vercel.json` atual e adicionar o bloco `crons`:

```jsonc
{
  // ... existing config ...
  "crons": [{
    "path": "/api/cron/generate-insights",
    "schedule": "0 4 * * 1"
  }]
}
```

- [ ] **Step 2: Criar API route**

```typescript
// api/cron/generate-insights.ts
import { createClient } from '@supabase/supabase-js';

export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  // Verify Vercel Cron secret
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const startTime = Date.now();
  let sellersProcessed = 0;

  try {
    // Get all sellers with sufficient data (>= 7 days of metrics)
    const { data: sellers, error: sellersError } = await supabase
      .from('analytics_daily_metrics')
      .select('seller_id')
      .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

    if (sellersError) throw sellersError;

    const uniqueSellers = [...new Set(sellers.map(s => s.seller_id))];

    for (const sellerId of uniqueSellers) {
      // TODO: Adaptar a lógica de src/utils/insights/ aqui
      // Por enquanto, este é o skeleton. A implementação completa
      // requer portar os 7 geradores de insights para este contexto.
      // Os geradores leem de analytics_daily_metrics e analytics_product_metrics
      // (já pré-computados), então as queries são simples.
      sellersProcessed++;
    }

    // Clean expired insights
    await supabase
      .from('analytics_insights')
      .delete()
      .lt('expires_at', new Date().toISOString());

    // Log success
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      rows_processed: sellersProcessed,
      status: 'success',
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ success: true, sellersProcessed }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    // Log error
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      status: 'error',
      error_msg: error.message,
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
```

**NOTA:** A implementação completa dos geradores de insights é uma task separada (Task 22). Este skeleton garante que o Vercel Cron funciona e que a infraestrutura está correta.

- [ ] **Step 3: [AÇÃO MANUAL DO DESENVOLVEDOR] Adicionar CRON_SECRET ao Vercel**

O agente NÃO pode fazer este step. O desenvolvedor deve:
1. Ir em Vercel dashboard → Settings → Environment Variables
2. Adicionar `CRON_SECRET` com um valor aleatório seguro (ex: `openssl rand -hex 32`)
3. Confirmar que `SUPABASE_SERVICE_ROLE_KEY` e `NEXT_PUBLIC_SUPABASE_URL` (ou equivalentes) já existem como env vars

- [ ] **Step 4: Commit**

```bash
git add vercel.json api/cron/generate-insights.ts
git commit -m "feat(analytics): add Vercel Cron route for weekly insight generation"
```

---

## Task 22: Portar geradores de insights para Edge Function

**Files:**
- Modify: `api/cron/generate-insights.ts`

**Context:** Adaptar a lógica dos 7 geradores de `src/utils/insights/` para rodar server-side. Os geradores agora leem de tabelas pré-computadas (poucas queries, dados já agregados) em vez de raw events.

- [ ] **Step 1: Implementar os geradores dentro da API route**

A lógica dos geradores foi lida no Step 0 da Task 20 (antes de deletar os arquivos). Usar essa referência agora.

A lógica principal é:
1. Para cada seller, fazer 3 queries: `analytics_daily_metrics` (90d), `analytics_product_metrics` (90d), `orders` (para RFM)
2. Calcular funnel rates a partir dos SUMs de daily_metrics
3. Rodar cada gerador com os dados agregados
4. Filtrar, priorizar, deduplicar (lógica de `prioritize.ts`)
5. UPSERT em `analytics_insights`

**IMPORTANTE:** Manter as mesmas regras de negócio, benchmarks, e textos em pt-BR. Não simplificar a lógica — apenas mudar de onde os dados vêm (de raw events para tabelas pré-computadas).

- [ ] **Step 3: Testar localmente**

```bash
# Rodar a API route localmente
curl -X POST http://localhost:3000/api/cron/generate-insights \
  -H "Authorization: Bearer $CRON_SECRET"
```

Verificar: `SELECT count(*) FROM analytics_insights WHERE created_at > now() - interval '1 hour'`

- [ ] **Step 4: Commit**

```bash
git add api/cron/generate-insights.ts
git commit -m "feat(analytics): implement full insight generation in Vercel Cron route"
```

---

## Task 23: Deploy e Verificação End-to-End

**Context:** Phase 1+2 deployam juntas. Phase 3 deploya após verificação.

- [ ] **Step 1: Confirmar backup diário do Supabase**

Verificar no Supabase dashboard que o backup diário mais recente completou.

- [ ] **Step 2: Verificação completa de compilação TypeScript**

```bash
npx tsc --noEmit
```

Esperado: ZERO erros. Se houver erros, resolver TODOS antes de prosseguir. Não confiar nos checks individuais das tasks anteriores (que filtravam por arquivo e podiam mascarar erros).

- [ ] **Step 3: Aplicar todas as migrations (1-6)**

```bash
supabase db push
```

Ou aplicar via SQL Editor do dashboard, uma por uma, na ordem.

- [ ] **Step 4: Rodar backfill (Task 6)**

Executar os steps 4-6 da Task 6 no SQL Editor.

- [ ] **Step 5: Deploy frontend (Vercel)**

Push da branch → Vercel faz deploy automático.

- [ ] **Step 6: Verificação end-to-end**

1. Abrir uma página de produto → verificar `analytics_events` para `product_view` com `seller_profiles.id`
2. Abrir o dashboard → KPIs mostram dados não-zero
3. Verificar `cron.job` para jobs agendados:
   ```sql
   SELECT jobid, jobname, schedule FROM cron.job;
   ```
4. Verificar `analytics_job_log` no dia seguinte após 03:00 UTC

- [ ] **Step 7: Deploy Phase 3 (Vercel Cron)**

Só após Phases 1+2 estarem estáveis (idealmente 1-2 dias depois):
- Merge do código da Task 21+22
- Verificar Vercel dashboard para cron execution na próxima segunda

- [ ] **Step 8: Cleanup — dropar tabelas de backup após 7 dias**

```sql
DROP TABLE IF EXISTS _backup_analytics_events_ids;
DROP TABLE IF EXISTS _backup_daily_metrics_ids;
DROP TABLE IF EXISTS _backup_product_metrics_ids;
```
