# Campanhas Sazonais — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir um sistema genérico de campanhas sazonais (Dia das Mães, Black Friday, Natal, etc.) com seleção curada de produtos por marca/filtro/pinados, exposto numa seção da home + página dedicada `/campanha/:slug`, gerenciado por admin.

**Architecture:**
- Backend: 3 tabelas (`campaigns`, `campaign_stores`, `campaign_products`) + 4 RPCs (`is_admin`, `get_campaign_products`, `get_active_campaigns_with_products`, `preview_campaign_products`) + RLS (público vê só ativas; admin tudo).
- Frontend público: `<CampaignSection>` na home + `<CampaignPage>` dedicada com `<ProductFilters>` reutilizado e restrito ao universo da campanha.
- Frontend admin: `/admin/campanhas` lista + `/admin/campanhas/:id` form com 4 abas (básico, marcas, filtros, pinados) + painel preview.
- Banner integration **fora do MVP** (decisão pós-audit do schema).

**Tech Stack:** PostgreSQL 15 + Supabase Auth + RLS, React 19 + TypeScript + React Query 5 + Vite, CSS Modules, `@dnd-kit/sortable` (já instalado), Vitest + RTL.

**Spec de referência:** `docs/superpowers/specs/2026-05-04-campanhas-sazonais-design.md`

---

## Phase 0: Setup

### Task 0.1: Criar branch limpa de implementação

**Files:**
- N/A (verificação de estado)

- [ ] **Step 1: Verificar branch atual**

```bash
git branch --show-current
```

Expected: `feat/dia-das-maes-impl`

- [ ] **Step 2: Verificar spec presente e que estamos no worktree certo**

```bash
ls docs/superpowers/specs/2026-05-04-campanhas-sazonais-design.md
pwd
```

Expected: arquivo existe; pwd termina em `.worktrees/dia-das-maes-impl`.

- [ ] **Step 3: Confirmar baseline de testes passa**

```bash
npm run test -- --run 2>&1 | tail -20
```

Expected: testes existentes passam (ou se há falhas, são preexistentes — anotar antes de prosseguir).

---

## Phase 1: Database — schema, RPCs, RLS

### Task 1.1: Criar migration com schema das 3 tabelas + helper `is_admin()` + trigger updated_at

**Files:**
- Create: `supabase/migrations/20260505000000_campaigns.sql`

- [ ] **Step 1: Criar arquivo de migration**

Conteúdo do arquivo:

```sql
-- =====================================================
-- Campanhas Sazonais — schema, helpers, trigger
-- =====================================================

-- Helper: is_admin() (SECURITY DEFINER pra bypassar RLS de users e
-- evitar a "RLS recursion gotcha" — policies não podem depender de
-- queries que dependem das próprias policies)
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND user_type = 'ADMIN'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Trigger genérico pra updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- =====================================================
-- Tabela campaigns
-- =====================================================
CREATE TABLE public.campaigns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  subtitle        text,
  description     text,
  hero_image_url  text,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  priority        int NOT NULL DEFAULT 0,
  is_active       boolean NOT NULL DEFAULT false,
  show_on_home    boolean NOT NULL DEFAULT true,
  product_limit   int NOT NULL DEFAULT 30 CHECK (product_limit > 0),
  filter_categories text[],
  filter_gender    text,
  filter_min_price numeric,
  filter_max_price numeric,
  auto_sort        text[] NOT NULL DEFAULT ARRAY['rating','best_sellers','recent'],
  theme_color      text,
  background_color text,
  cta_label        text NOT NULL DEFAULT 'Ver tudo',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campaigns_window CHECK (ends_at > starts_at),
  CONSTRAINT campaigns_auto_sort_values CHECK (auto_sort <@ ARRAY['rating','best_sellers','recent','random']::text[]),
  CONSTRAINT campaigns_auto_sort_not_empty CHECK (cardinality(auto_sort) > 0)
);

CREATE INDEX idx_campaigns_active_window
  ON public.campaigns(is_active, show_on_home, starts_at, ends_at, priority DESC)
  WHERE is_active = true;

CREATE INDEX idx_campaigns_slug ON public.campaigns(slug);

CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================
-- Tabela campaign_stores
-- =====================================================
CREATE TABLE public.campaign_stores (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  store_id    uuid NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  is_featured boolean NOT NULL DEFAULT false,
  sort_order  int,
  PRIMARY KEY (campaign_id, store_id)
);

CREATE INDEX idx_campaign_stores_featured
  ON public.campaign_stores(campaign_id, is_featured, sort_order);

-- =====================================================
-- Tabela campaign_products
-- =====================================================
CREATE TABLE public.campaign_products (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_order  int NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, product_id)
);

CREATE INDEX idx_campaign_products_order
  ON public.campaign_products(campaign_id, sort_order);
```

- [ ] **Step 2: Aplicar a migration no projeto Supabase via MCP**

Pedir confirmação ao usuário antes de aplicar (regra do projeto: nunca modificar Supabase sem confirmação explícita). Mostrar o SQL e perguntar:

> "Vou aplicar essa migration no Supabase (project `ubbihsxoyvkprmtaqile`). Confirma?"

Após confirmação, aplicar via `mcp__supabase__apply_migration` (ou Management API equivalente).

- [ ] **Step 3: Verificar criação**

Via Supabase MCP: `mcp__supabase__list_tables` filtrando por `campaigns`. Confirmar que as 3 tabelas existem com colunas conforme spec.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260505000000_campaigns.sql
git commit -m "feat(campanhas): migration de schema (campaigns + campaign_stores + campaign_products + helpers)"
```

---

### Task 1.2: RLS — policies de leitura pública e escrita admin

**Files:**
- Create: `supabase/migrations/20260505000001_campaigns_rls.sql`

- [ ] **Step 1: Criar migration de RLS**

Conteúdo:

```sql
-- =====================================================
-- RLS — campaigns
-- =====================================================
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaigns_select_public_active" ON public.campaigns
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND now() BETWEEN starts_at AND ends_at);

CREATE POLICY "campaigns_admin_all" ON public.campaigns
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =====================================================
-- RLS — campaign_stores
-- =====================================================
ALTER TABLE public.campaign_stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_stores_select_public" ON public.campaign_stores
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_stores.campaign_id
        AND c.is_active = true
        AND now() BETWEEN c.starts_at AND c.ends_at
    )
  );

CREATE POLICY "campaign_stores_admin_all" ON public.campaign_stores
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =====================================================
-- RLS — campaign_products
-- =====================================================
ALTER TABLE public.campaign_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_products_select_public" ON public.campaign_products
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_products.campaign_id
        AND c.is_active = true
        AND now() BETWEEN c.starts_at AND c.ends_at
    )
  );

CREATE POLICY "campaign_products_admin_all" ON public.campaign_products
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
```

- [ ] **Step 2: Aplicar migration via Supabase MCP** (com confirmação do usuário, igual à 1.1).

- [ ] **Step 3: Verificar via MCP que RLS está ativada**

Query de verificação:
```sql
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname='public'
  AND tablename IN ('campaigns','campaign_stores','campaign_products');
```

Esperado: 3 rows com `rowsecurity = true`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260505000001_campaigns_rls.sql
git commit -m "feat(campanhas): RLS policies (público vê ativas, admin total via is_admin)"
```

---

### Task 1.3: RPC `get_campaign_products`

**Files:**
- Create: `supabase/migrations/20260505000002_campaigns_rpc_products.sql`

- [ ] **Step 1: Criar migration com a RPC**

Conteúdo:

```sql
CREATE OR REPLACE FUNCTION public.get_campaign_products(
  p_campaign_id   uuid,
  p_extra_filters jsonb DEFAULT '{}'::jsonb,
  p_preview       boolean DEFAULT false
) RETURNS TABLE (
  product_id uuid,
  position   int,
  source     text
)
LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_campaign        public.campaigns%ROWTYPE;
  v_visible         boolean := false;
  v_eff_categories  text[];
  v_eff_gender      text;
  v_eff_min_price   numeric;
  v_eff_max_price   numeric;
  v_eff_store_ids   uuid[];
  v_slots           int;
  v_pinned_count    int;
  v_order_by_clause text;
  v_sort_keys       text[];
BEGIN
  -- 1. Carregar campanha + checar visibilidade
  SELECT * INTO v_campaign FROM public.campaigns WHERE id = p_campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found' USING ERRCODE = '42P01';
  END IF;

  IF p_preview AND public.is_admin() THEN
    v_visible := true;
  ELSIF v_campaign.is_active AND now() BETWEEN v_campaign.starts_at AND v_campaign.ends_at THEN
    v_visible := true;
  END IF;

  IF NOT v_visible THEN
    RAISE EXCEPTION 'Campaign not visible' USING ERRCODE = '42501';
  END IF;

  -- 2. Calcular filtros efetivos (interseção dura entre campanha e UI)
  v_eff_categories := v_campaign.filter_categories;
  IF p_extra_filters ? 'category' AND v_eff_categories IS NOT NULL THEN
    -- UI envia uma categoria; só aceita se está no universo da campanha
    IF (p_extra_filters->>'category') = ANY(v_eff_categories) THEN
      v_eff_categories := ARRAY[p_extra_filters->>'category'];
    END IF;
  ELSIF p_extra_filters ? 'category' THEN
    v_eff_categories := ARRAY[p_extra_filters->>'category'];
  END IF;

  v_eff_gender := COALESCE(v_campaign.filter_gender, p_extra_filters->>'gender');
  IF v_campaign.filter_gender IS NOT NULL THEN v_eff_gender := v_campaign.filter_gender; END IF;

  v_eff_min_price := GREATEST(
    COALESCE(v_campaign.filter_min_price, 0),
    COALESCE((p_extra_filters->>'min_price')::numeric, 0)
  );
  v_eff_max_price := LEAST(
    COALESCE(v_campaign.filter_max_price, 999999999),
    COALESCE((p_extra_filters->>'max_price')::numeric, 999999999)
  );
  IF v_eff_max_price = 999999999 THEN v_eff_max_price := NULL; END IF;
  IF v_eff_min_price = 0 THEN v_eff_min_price := NULL; END IF;

  -- store_ids: interseção entre campaign_stores e UI
  IF EXISTS (SELECT 1 FROM public.campaign_stores WHERE campaign_id = p_campaign_id) THEN
    SELECT array_agg(store_id) INTO v_eff_store_ids
    FROM public.campaign_stores
    WHERE campaign_id = p_campaign_id;

    IF p_extra_filters ? 'store_ids' THEN
      DECLARE
        v_ui_stores uuid[];
        v_intersect uuid[];
      BEGIN
        v_ui_stores := ARRAY(SELECT jsonb_array_elements_text(p_extra_filters->'store_ids')::uuid);
        v_intersect := ARRAY(SELECT unnest(v_eff_store_ids) INTERSECT SELECT unnest(v_ui_stores));
        IF cardinality(v_intersect) > 0 THEN
          v_eff_store_ids := v_intersect;
        END IF;
      END;
    END IF;
  END IF;

  -- 3. Pinados válidos (passando pelos filtros)
  CREATE TEMP TABLE tmp_pinned ON COMMIT DROP AS
  SELECT cp.product_id, cp.sort_order
  FROM public.campaign_products cp
  JOIN public.products p ON p.id = cp.product_id
  JOIN public.seller_profiles sp ON sp.id = p.seller_id
  WHERE cp.campaign_id = p_campaign_id
    AND p.status = 'ACTIVE'
    AND p.is_in_stock = true
    AND sp.is_active = true
    AND (v_eff_categories IS NULL OR p.category_id::text = ANY(v_eff_categories))
    AND (v_eff_gender IS NULL OR p.gender = v_eff_gender)
    AND (v_eff_min_price IS NULL OR p.price >= v_eff_min_price)
    AND (v_eff_max_price IS NULL OR p.price <= v_eff_max_price)
    AND (v_eff_store_ids IS NULL OR p.seller_id = ANY(v_eff_store_ids))
  ORDER BY cp.sort_order
  LIMIT v_campaign.product_limit;

  SELECT count(*) INTO v_pinned_count FROM tmp_pinned;
  v_slots := v_campaign.product_limit - v_pinned_count;

  -- 4. Construir ORDER BY a partir de auto_sort (CHECK constraint blinda valores)
  v_sort_keys := v_campaign.auto_sort;
  v_order_by_clause := '';
  FOR i IN 1..cardinality(v_sort_keys) LOOP
    IF i > 1 THEN v_order_by_clause := v_order_by_clause || ', '; END IF;
    v_order_by_clause := v_order_by_clause || CASE v_sort_keys[i]
      WHEN 'rating'       THEN 'p.average_rating DESC NULLS LAST'
      WHEN 'best_sellers' THEN 'p.sales_count DESC NULLS LAST'
      WHEN 'recent'       THEN 'p.created_at DESC'
      WHEN 'random'       THEN 'RANDOM()'
    END;
  END LOOP;

  -- 5. Bifurcação: sem marcas (pool global) vs com marcas (per-store quota)
  IF v_slots > 0 THEN
    IF v_eff_store_ids IS NULL THEN
      -- 6a: pool global, sem alocação per-store
      RETURN QUERY EXECUTE format($q$
        WITH pinned AS (SELECT product_id, sort_order FROM tmp_pinned),
        auto AS (
          SELECT p.id AS product_id, ROW_NUMBER() OVER (ORDER BY %s) AS rn
          FROM public.products p
          JOIN public.seller_profiles sp ON sp.id = p.seller_id
          WHERE p.status = 'ACTIVE'
            AND p.is_in_stock = true
            AND sp.is_active = true
            AND ($1 IS NULL OR p.category_id::text = ANY($1))
            AND ($2 IS NULL OR p.gender = $2)
            AND ($3 IS NULL OR p.price >= $3)
            AND ($4 IS NULL OR p.price <= $4)
            AND p.id NOT IN (SELECT product_id FROM pinned)
          ORDER BY %s
          LIMIT $5
        )
        SELECT product_id,
               (ROW_NUMBER() OVER ())::int AS position,
               'pinned'::text AS source
        FROM pinned
        UNION ALL
        SELECT product_id,
               ($6 + rn)::int AS position,
               'global'::text AS source
        FROM auto
      $q$, v_order_by_clause, v_order_by_clause)
      USING v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_slots, v_pinned_count;
    ELSE
      -- 6b: per-store quota
      DECLARE
        v_total_stores int := cardinality(v_eff_store_ids);
        v_quota int := CEIL(v_slots::numeric / v_total_stores);
        v_featured_ordered uuid[];
        v_regular_shuffled uuid[];
        v_position_offset int := v_pinned_count;
        v_store uuid;
      BEGIN
        -- Featured stores em sort_order ascendente, NULLs no fim
        SELECT array_agg(store_id ORDER BY sort_order NULLS LAST)
          INTO v_featured_ordered
        FROM public.campaign_stores
        WHERE campaign_id = p_campaign_id AND is_featured = true
          AND store_id = ANY(v_eff_store_ids);

        -- Regular stores em ordem aleatória
        SELECT array_agg(store_id ORDER BY RANDOM())
          INTO v_regular_shuffled
        FROM public.campaign_stores
        WHERE campaign_id = p_campaign_id AND is_featured = false
          AND store_id = ANY(v_eff_store_ids);

        -- Retornar pinados primeiro
        RETURN QUERY
          SELECT tp.product_id,
                 (ROW_NUMBER() OVER (ORDER BY tp.sort_order))::int AS position,
                 'pinned'::text AS source
          FROM tmp_pinned tp;

        -- Pra cada featured store, retornar até v_quota produtos
        FOREACH v_store IN ARRAY COALESCE(v_featured_ordered, ARRAY[]::uuid[]) LOOP
          RETURN QUERY EXECUTE format($q$
            SELECT p.id AS product_id,
                   (%s + ROW_NUMBER() OVER (ORDER BY %s))::int AS position,
                   'featured'::text AS source
            FROM public.products p
            JOIN public.seller_profiles sp ON sp.id = p.seller_id
            WHERE p.status = 'ACTIVE'
              AND p.is_in_stock = true
              AND sp.is_active = true
              AND p.seller_id = $1
              AND ($2 IS NULL OR p.category_id::text = ANY($2))
              AND ($3 IS NULL OR p.gender = $3)
              AND ($4 IS NULL OR p.price >= $4)
              AND ($5 IS NULL OR p.price <= $5)
              AND p.id NOT IN (SELECT product_id FROM tmp_pinned)
            ORDER BY %s
            LIMIT $6
          $q$, v_position_offset, v_order_by_clause, v_order_by_clause)
          USING v_store, v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_quota;
          v_position_offset := v_position_offset + v_quota;
        END LOOP;

        -- Pra cada regular store, retornar até v_quota produtos
        FOREACH v_store IN ARRAY COALESCE(v_regular_shuffled, ARRAY[]::uuid[]) LOOP
          RETURN QUERY EXECUTE format($q$
            SELECT p.id AS product_id,
                   (%s + ROW_NUMBER() OVER (ORDER BY %s))::int AS position,
                   'regular'::text AS source
            FROM public.products p
            JOIN public.seller_profiles sp ON sp.id = p.seller_id
            WHERE p.status = 'ACTIVE'
              AND p.is_in_stock = true
              AND sp.is_active = true
              AND p.seller_id = $1
              AND ($2 IS NULL OR p.category_id::text = ANY($2))
              AND ($3 IS NULL OR p.gender = $3)
              AND ($4 IS NULL OR p.price >= $4)
              AND ($5 IS NULL OR p.price <= $5)
              AND p.id NOT IN (SELECT product_id FROM tmp_pinned)
            ORDER BY %s
            LIMIT $6
          $q$, v_position_offset, v_order_by_clause, v_order_by_clause)
          USING v_store, v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_quota;
          v_position_offset := v_position_offset + v_quota;
        END LOOP;
      END;
    END IF;
  ELSE
    -- Sem slots: só retorna pinados
    RETURN QUERY
      SELECT tp.product_id,
             (ROW_NUMBER() OVER (ORDER BY tp.sort_order))::int AS position,
             'pinned'::text AS source
      FROM tmp_pinned tp;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_campaign_products(uuid, jsonb, boolean) TO anon, authenticated;
```

> **Nota**: `category_id` é uuid em `products` mas `filter_categories` é `text[]` no spec. Cast `::text` na comparação resolve. Ajustar se schema real usar outro tipo (verificar via list_tables se preciso).

- [ ] **Step 2: Aplicar via Supabase MCP** (com confirmação).

- [ ] **Step 3: Smoke test manual**

Inserir uma campanha de teste via SQL:
```sql
INSERT INTO public.campaigns (name, slug, starts_at, ends_at, is_active)
VALUES ('Test', 'test', now() - interval '1 hour', now() + interval '1 hour', true);
```

Chamar a RPC:
```sql
SELECT * FROM public.get_campaign_products(
  (SELECT id FROM public.campaigns WHERE slug = 'test')
);
```

Esperado: zero rows (sem pinados, sem stores selecionadas, mas o pool global retorna até 30 produtos válidos do site).

Limpar:
```sql
DELETE FROM public.campaigns WHERE slug = 'test';
```

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260505000002_campaigns_rpc_products.sql
git commit -m "feat(campanhas): RPC get_campaign_products (resolução pinados+marcas+filtros)"
```

---

### Task 1.4: RPC `get_active_campaigns_with_products` (batch home)

**Files:**
- Create: `supabase/migrations/20260505000003_campaigns_rpc_home.sql`

- [ ] **Step 1: Criar a RPC**

```sql
CREATE OR REPLACE FUNCTION public.get_active_campaigns_with_products(
  p_section_limit int DEFAULT 10,
  p_max_campaigns int DEFAULT 2
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb := '[]'::jsonb;
  v_campaign record;
  v_products jsonb;
BEGIN
  FOR v_campaign IN
    SELECT id, name, slug, subtitle, theme_color, background_color, cta_label
    FROM public.campaigns
    WHERE is_active = true
      AND show_on_home = true
      AND now() BETWEEN starts_at AND ends_at
    ORDER BY priority DESC, starts_at DESC
    LIMIT p_max_campaigns
  LOOP
    -- Resolver produtos via RPC principal, mas com limit override
    -- (chama a RPC mas substitui product_limit no contexto via campanha temp)
    -- Mais simples: chama get_campaign_products e tunca client-side seria 30 por campaign
    -- Aqui pegamos só os primeiros p_section_limit IDs da resolução
    SELECT jsonb_agg(t.product_id ORDER BY t.position)
      INTO v_products
    FROM (
      SELECT product_id, position
      FROM public.get_campaign_products(v_campaign.id)
      ORDER BY position
      LIMIT p_section_limit
    ) t;

    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'campaign', to_jsonb(v_campaign),
      'product_ids', COALESCE(v_products, '[]'::jsonb)
    ));
  END LOOP;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_campaigns_with_products(int, int) TO anon, authenticated;
```

- [ ] **Step 2: Aplicar migration via MCP** (com confirmação).

- [ ] **Step 3: Smoke test**

```sql
SELECT public.get_active_campaigns_with_products();
```

Esperado: `[]` se não há campanhas ativas; ou array de objetos `{campaign, product_ids}` se houver.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260505000003_campaigns_rpc_home.sql
git commit -m "feat(campanhas): RPC get_active_campaigns_with_products (batch pra home)"
```

---

### Task 1.5: RPC `preview_campaign_products` (admin draft)

**Files:**
- Create: `supabase/migrations/20260505000004_campaigns_rpc_preview.sql`

- [ ] **Step 1: Criar a RPC**

A RPC aceita `p_config jsonb` espelhando os campos da `campaigns` table + `stores` array + `pinned_products` array. Internamente, cria uma campanha temporária num CTE e chama a lógica.

```sql
CREATE OR REPLACE FUNCTION public.preview_campaign_products(
  p_config        jsonb,
  p_extra_filters jsonb DEFAULT '{}'::jsonb
) RETURNS TABLE (
  product_id uuid,
  position   int,
  source     text
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_temp_campaign_id uuid := gen_random_uuid();
  v_store record;
  v_product record;
BEGIN
  -- Guard: só admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  -- Cria campanha temporária com is_active=true e janela cobrindo agora
  -- (a função usa transação implícita, será revertida via ROLLBACK se a função
  -- falhar, ou removida explicitamente no final)
  INSERT INTO public.campaigns (
    id, name, slug,
    starts_at, ends_at,
    is_active, show_on_home, product_limit,
    filter_categories, filter_gender, filter_min_price, filter_max_price,
    auto_sort
  ) VALUES (
    v_temp_campaign_id,
    '__preview__' || v_temp_campaign_id::text,
    '__preview__' || v_temp_campaign_id::text,
    now() - interval '1 hour',
    now() + interval '1 hour',
    true, false,
    COALESCE((p_config->>'product_limit')::int, 30),
    CASE WHEN p_config ? 'filter_categories'
         THEN ARRAY(SELECT jsonb_array_elements_text(p_config->'filter_categories'))
         ELSE NULL END,
    p_config->>'filter_gender',
    (p_config->>'filter_min_price')::numeric,
    (p_config->>'filter_max_price')::numeric,
    COALESCE(
      ARRAY(SELECT jsonb_array_elements_text(p_config->'auto_sort')),
      ARRAY['rating','best_sellers','recent']
    )
  );

  -- Inserir stores
  IF p_config ? 'stores' THEN
    FOR v_store IN SELECT * FROM jsonb_array_elements(p_config->'stores') LOOP
      INSERT INTO public.campaign_stores (campaign_id, store_id, is_featured, sort_order)
      VALUES (
        v_temp_campaign_id,
        (v_store.value->>'store_id')::uuid,
        COALESCE((v_store.value->>'is_featured')::boolean, false),
        (v_store.value->>'sort_order')::int
      );
    END LOOP;
  END IF;

  -- Inserir pinados
  IF p_config ? 'pinned_products' THEN
    FOR v_product IN SELECT * FROM jsonb_array_elements(p_config->'pinned_products') LOOP
      INSERT INTO public.campaign_products (campaign_id, product_id, sort_order)
      VALUES (
        v_temp_campaign_id,
        (v_product.value->>'product_id')::uuid,
        COALESCE((v_product.value->>'sort_order')::int, 0)
      );
    END LOOP;
  END IF;

  -- Resolver via RPC principal
  RETURN QUERY
    SELECT t.product_id, t.position, t.source
    FROM public.get_campaign_products(v_temp_campaign_id, p_extra_filters, true) t;

  -- Limpa a campanha temporária (CASCADE limpa stores/products)
  DELETE FROM public.campaigns WHERE id = v_temp_campaign_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.preview_campaign_products(jsonb, jsonb) TO authenticated;
```

> **Risco**: se a função falhar entre o INSERT e o DELETE, a campanha temp fica órfã. Pra mitigar, embrulhar tudo num bloco BEGIN/EXCEPTION com cleanup. Versão MVP aceita o risco.

- [ ] **Step 2: Aplicar via MCP** (com confirmação).

- [ ] **Step 3: Smoke test (precisa ser admin)**

Como admin, no SQL Editor do Supabase:
```sql
SELECT * FROM public.preview_campaign_products('{"product_limit": 10, "auto_sort": ["recent"]}'::jsonb);
```

Esperado: até 10 product_ids dos produtos mais recentes.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260505000004_campaigns_rpc_preview.sql
git commit -m "feat(campanhas): RPC preview_campaign_products (admin draft sem persistir)"
```

---

## Phase 2: Tipos e utilitários

### Task 2.1: Tipos TypeScript

**Files:**
- Create: `src/types/campaign.ts`

- [ ] **Step 1: Criar o arquivo**

```typescript
export type AutoSortKey = 'rating' | 'best_sellers' | 'recent' | 'random';

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  hero_image_url: string | null;
  starts_at: string;
  ends_at: string;
  priority: number;
  is_active: boolean;
  show_on_home: boolean;
  product_limit: number;
  filter_categories: string[] | null;
  filter_gender: string | null;
  filter_min_price: number | null;
  filter_max_price: number | null;
  auto_sort: AutoSortKey[];
  theme_color: string | null;
  background_color: string | null;
  cta_label: string;
  created_at: string;
  updated_at: string;
}

export interface CampaignStore {
  campaign_id: string;
  store_id: string;
  is_featured: boolean;
  sort_order: number | null;
}

export interface CampaignPinnedProduct {
  campaign_id: string;
  product_id: string;
  sort_order: number;
}

export interface CampaignProductResolved {
  product_id: string;
  position: number;
  source: 'pinned' | 'featured' | 'regular' | 'global';
}

export interface CampaignWithProducts {
  campaign: Pick<Campaign, 'id' | 'name' | 'slug' | 'subtitle' | 'theme_color' | 'background_color' | 'cta_label'>;
  product_ids: string[];
}

export type CampaignStatus = 'agendada' | 'ativa' | 'expirada' | 'desligada';

export function computeCampaignStatus(c: Pick<Campaign, 'is_active' | 'starts_at' | 'ends_at'>): CampaignStatus {
  if (!c.is_active) return 'desligada';
  const now = new Date();
  const start = new Date(c.starts_at);
  const end = new Date(c.ends_at);
  if (now < start) return 'agendada';
  if (now > end) return 'expirada';
  return 'ativa';
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/campaign.ts
git commit -m "feat(campanhas): tipos TS (Campaign, CampaignStore, CampaignPinnedProduct, computeCampaignStatus)"
```

---

### Task 2.2: Util `campaign-slug` com testes

**Files:**
- Create: `src/utils/campaign-slug.ts`
- Test: `src/utils/__tests__/campaign-slug.test.ts`

- [ ] **Step 1: Escrever testes (TDD primeiro)**

```typescript
import { describe, it, expect } from 'vitest';
import { slugifyCampaign, isReservedSlug, RESERVED_SLUGS } from '../campaign-slug';

describe('slugifyCampaign', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(slugifyCampaign('Dia das Mães')).toBe('dia-das-maes');
  });

  it('strips accents via NFD normalization', () => {
    expect(slugifyCampaign('Coleção Verão')).toBe('colecao-verao');
  });

  it('removes non-alphanumeric except hyphens', () => {
    expect(slugifyCampaign('50% OFF! @ liquidação')).toBe('50-off-liquidacao');
  });

  it('collapses multiple hyphens', () => {
    expect(slugifyCampaign('Dia   das    Mães')).toBe('dia-das-maes');
  });

  it('trims leading/trailing hyphens', () => {
    expect(slugifyCampaign('---test---')).toBe('test');
  });

  it('returns empty string for empty input', () => {
    expect(slugifyCampaign('')).toBe('');
    expect(slugifyCampaign('   ')).toBe('');
  });
});

describe('isReservedSlug', () => {
  it('returns true for reserved slugs', () => {
    for (const reserved of RESERVED_SLUGS) {
      expect(isReservedSlug(reserved)).toBe(true);
    }
  });

  it('returns false for non-reserved slugs', () => {
    expect(isReservedSlug('dia-das-maes')).toBe(false);
    expect(isReservedSlug('black-friday')).toBe(false);
  });

  it('is case-insensitive', () => {
    expect(isReservedSlug('ADMIN')).toBe(true);
    expect(isReservedSlug('Admin')).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar test pra ver falhar**

```bash
npx vitest run src/utils/__tests__/campaign-slug.test.ts
```

Expected: falha com "Cannot find module '../campaign-slug'".

- [ ] **Step 3: Implementar utility**

```typescript
export const RESERVED_SLUGS = ['admin', 'api', 'auth', 'dev', 'index'] as const;

export function slugifyCampaign(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isReservedSlug(slug: string): boolean {
  return (RESERVED_SLUGS as readonly string[]).includes(slug.toLowerCase());
}

export function isValidSlugFormat(slug: string): boolean {
  return /^[a-z0-9-]+$/.test(slug);
}
```

- [ ] **Step 4: Rodar test pra ver passar**

```bash
npx vitest run src/utils/__tests__/campaign-slug.test.ts
```

Expected: PASS, todos os testes verdes.

- [ ] **Step 5: Commit**

```bash
git add src/utils/campaign-slug.ts src/utils/__tests__/campaign-slug.test.ts
git commit -m "feat(campanhas): util slugifyCampaign + isReservedSlug + isValidSlugFormat"
```

---

## Phase 3: Hooks públicos

### Task 3.1: Hook `useProductsByIds` (auxiliar)

**Files:**
- Create: `src/hooks/product/useProductsByIds.ts`

- [ ] **Step 1: Verificar se já existe pattern similar**

```bash
grep -rn "useProductsByIds\|productsByIds" src/hooks/ src/lib/
```

Se achar: usar/estender. Se não achar (esperado): criar novo.

- [ ] **Step 2: Implementar hook**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price: number | null;
  seller_id: string;
  category_id: string | null;
  total_stock: number;
  average_rating: number | null;
  // Adicione campos extras conforme o ProductCard precisar
}

export function useProductsByIds(ids: string[], enabled = true) {
  return useQuery({
    queryKey: ['products-by-ids', [...ids].sort()],
    queryFn: async () => {
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from('products')
        .select('id, name, slug, price, sale_price, seller_id, category_id, total_stock, average_rating, color_data, color_images, status, is_in_stock')
        .in('id', ids)
        .eq('status', 'ACTIVE');
      if (error) throw error;

      // Re-ordena conforme array original (Supabase IN não preserva ordem)
      const idMap = new Map(data!.map(p => [p.id, p]));
      return ids.map(id => idMap.get(id)).filter(Boolean) as typeof data;
    },
    enabled: enabled && ids.length > 0,
    staleTime: 5 * 60_000,
  });
}
```

> **Nota**: o select cobre os campos mínimos. Verificar `<ProductCard>` (`src/components/marketplace/Cards/ProductCard.tsx`) pra confirmar quais campos são realmente usados e ajustar.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/product/useProductsByIds.ts
git commit -m "feat(campanhas): hook useProductsByIds (auxiliar pra resolver IDs em rows completos)"
```

---

### Task 3.2: Hook `useCampaign`

**Files:**
- Create: `src/hooks/campaigns/useCampaign.ts`
- Create: `src/hooks/campaigns/index.ts`

- [ ] **Step 1: Implementar hook**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { Campaign } from '@types/campaign';

export interface UseCampaignOptions {
  enabled?: boolean;
}

export function useCampaign(slug: string | undefined, options: UseCampaignOptions = {}) {
  return useQuery({
    queryKey: ['campaign', 'by-slug', slug],
    queryFn: async (): Promise<Campaign | null> => {
      if (!slug) return null;
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (error) throw error;
      return data as Campaign | null;
    },
    enabled: (options.enabled ?? true) && !!slug,
    staleTime: 5 * 60_000,
  });
}
```

> RLS já filtra: público vê só ativas+janela; admin vê tudo. Sem necessidade de flag de preview no hook.

- [ ] **Step 2: Criar barrel index**

```typescript
// src/hooks/campaigns/index.ts
export * from './useCampaign';
export * from './useActiveCampaigns';
export * from './useCampaignProducts';
```

(Os outros 2 são criados nas próximas tasks; pode deixar comentado por enquanto.)

- [ ] **Step 3: Commit**

```bash
git add src/hooks/campaigns/useCampaign.ts src/hooks/campaigns/index.ts
git commit -m "feat(campanhas): hook useCampaign (fetch por slug; RLS filtra visibilidade)"
```

---

### Task 3.3: Hook `useActiveCampaigns`

**Files:**
- Create: `src/hooks/campaigns/useActiveCampaigns.ts`

- [ ] **Step 1: Implementar**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignWithProducts } from '@types/campaign';

export interface UseActiveCampaignsOptions {
  sectionLimit?: number;
  maxCampaigns?: number;
}

export function useActiveCampaigns(options: UseActiveCampaignsOptions = {}) {
  const { sectionLimit = 10, maxCampaigns = 2 } = options;
  return useQuery({
    queryKey: ['campaigns', 'active', sectionLimit, maxCampaigns],
    queryFn: async (): Promise<CampaignWithProducts[]> => {
      const { data, error } = await supabase.rpc('get_active_campaigns_with_products', {
        p_section_limit: sectionLimit,
        p_max_campaigns: maxCampaigns,
      });
      if (error) throw error;
      return (data ?? []) as CampaignWithProducts[];
    },
    staleTime: 5 * 60_000,
  });
}
```

- [ ] **Step 2: Atualizar barrel index** (já feito na 3.2 — confirmar que linha existe).

- [ ] **Step 3: Commit**

```bash
git add src/hooks/campaigns/useActiveCampaigns.ts src/hooks/campaigns/index.ts
git commit -m "feat(campanhas): hook useActiveCampaigns (batch RPC pra home)"
```

---

### Task 3.4: Hook `useCampaignProducts`

**Files:**
- Create: `src/hooks/campaigns/useCampaignProducts.ts`

- [ ] **Step 1: Implementar**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignProductResolved } from '@types/campaign';

export interface CampaignExtraFilters {
  category?: string;
  gender?: string;
  min_price?: number;
  max_price?: number;
  store_ids?: string[];
}

export function useCampaignProducts(
  campaignId: string | undefined,
  extraFilters: CampaignExtraFilters = {},
  preview = false,
) {
  return useQuery({
    queryKey: ['campaign-products', campaignId, extraFilters, preview],
    queryFn: async (): Promise<CampaignProductResolved[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase.rpc('get_campaign_products', {
        p_campaign_id: campaignId,
        p_extra_filters: extraFilters,
        p_preview: preview,
      });
      if (error) throw error;
      return (data ?? []) as CampaignProductResolved[];
    },
    enabled: !!campaignId,
    staleTime: preview ? 0 : 5 * 60_000,
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/campaigns/useCampaignProducts.ts src/hooks/campaigns/index.ts
git commit -m "feat(campanhas): hook useCampaignProducts (resolve produtos via RPC com filtros UI)"
```

---

## Phase 4: Componentes públicos

### Task 4.1: `<CampaignSection>` — seção da home

**Files:**
- Create: `src/components/campaigns/CampaignSection.tsx`
- Create: `src/components/campaigns/CampaignSection.module.css`
- Create: `src/components/campaigns/index.ts`

- [ ] **Step 1: Implementar componente**

```tsx
import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { useProductsByIds } from '@hooks/product/useProductsByIds';
import { useAnalyticsUnified } from '@hooks/analytics/useAnalyticsUnified';
import type { CampaignWithProducts } from '@types/campaign';
import s from './CampaignSection.module.css';

interface CampaignSectionProps {
  data: CampaignWithProducts;
  position?: number;
}

export const CampaignSection: React.FC<CampaignSectionProps> = ({ data, position = 0 }) => {
  const { campaign, product_ids } = data;
  const { data: products, isLoading } = useProductsByIds(product_ids);
  const { trackEvent } = useAnalyticsUnified();
  const sectionRef = useRef<HTMLElement>(null);

  // Analytics: campaign_section_view ao entrar no viewport
  useEffect(() => {
    if (!sectionRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          trackEvent('campaign_section_view', {
            campaign_id: campaign.id,
            slug: campaign.slug,
            position,
          });
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [campaign.id, campaign.slug, position, trackEvent]);

  // Esconde silenciosamente se zero produtos
  if (!isLoading && (!products || products.length === 0)) return null;

  const styleVars: React.CSSProperties = {
    ['--campaign-theme' as any]: campaign.theme_color || undefined,
    ['--campaign-bg' as any]: campaign.background_color || undefined,
  };

  return (
    <section ref={sectionRef} className={s.section} style={styleVars}>
      <div className={s.container}>
        <header className={s.header}>
          <div>
            <h2 className={s.title}>{campaign.name}</h2>
            {campaign.subtitle && <p className={s.subtitle}>{campaign.subtitle}</p>}
          </div>
          <Link
            to={`/campanha/${campaign.slug}`}
            className={s.cta}
            onClick={() => trackEvent('campaign_cta_click', { campaign_id: campaign.id, cta_label: campaign.cta_label })}
          >
            {campaign.cta_label}
          </Link>
        </header>

        <div className={s.grid}>
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => <div key={i} className={s.skeleton} />)
            : products!.map(p => (
                <div
                  key={p.id}
                  onClick={() => trackEvent('campaign_section_click', { campaign_id: campaign.id, product_id: p.id })}
                >
                  <ProductCard product={p as any} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
};
```

> Verificar nome exato e props de `<ProductCard>` em `src/components/marketplace/Cards/ProductCard.tsx`. Ajustar imports/casts se preciso.

- [ ] **Step 2: CSS Module**

```css
/* CampaignSection.module.css */
.section {
  padding: 48px 0;
  background: var(--campaign-bg, transparent);
}

.container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 16px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 24px;
  border-bottom: 2px solid var(--campaign-theme, #e6a57e);
  padding-bottom: 12px;
}

.title {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
  color: var(--campaign-theme, inherit);
}

.subtitle {
  font-size: 14px;
  color: #666;
  margin: 4px 0 0;
}

.cta {
  font-size: 14px;
  font-weight: 600;
  color: var(--campaign-theme, #e6a57e);
  text-decoration: none;
  white-space: nowrap;
  transition: opacity 0.15s;
}

.cta:hover { opacity: 0.7; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

.skeleton {
  aspect-ratio: 3/4;
  background: linear-gradient(90deg, #f0f0f0 0%, #e0e0e0 50%, #f0f0f0 100%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 8px;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@media (max-width: 600px) {
  .header { flex-direction: column; align-items: flex-start; }
  .grid { grid-template-columns: repeat(2, 1fr); }
}
```

- [ ] **Step 3: Barrel index**

```typescript
// src/components/campaigns/index.ts
export { CampaignSection } from './CampaignSection';
```

- [ ] **Step 4: Verificar build**

```bash
npm run lint && npx tsc --noEmit
```

Expected: sem erros novos.

- [ ] **Step 5: Commit**

```bash
git add src/components/campaigns/
git commit -m "feat(campanhas): componente CampaignSection (seção da home)"
```

---

### Task 4.2: Integrar `<CampaignSection>` na home

**Files:**
- Modify: `src/pages/home/MarketplacePage.tsx` (after the `<SellerBannerCarousel>`, before stores section)

- [ ] **Step 1: Adicionar import + hook**

Localizar imports no topo de `MarketplacePage.tsx` e adicionar:

```typescript
import { useActiveCampaigns } from '@hooks/campaigns';
import { CampaignSection } from '@components/campaigns';
```

Dentro do componente, perto dos outros hooks:

```typescript
const { data: activeCampaigns } = useActiveCampaigns({ sectionLimit: 10, maxCampaigns: 2 });
```

- [ ] **Step 2: Renderizar antes da seção de "Lojas"**

Inserir antes do bloco que renderiza `<StoresCarousel>` (achar em ~linha 188-200):

```tsx
{activeCampaigns?.map((data, i) => (
  <CampaignSection key={data.campaign.id} data={data} position={i} />
))}
```

- [ ] **Step 3: Verificar manualmente**

```bash
npm run dev
```

Abrir `http://localhost:8080`. Sem campanhas ativas → nada aparece (esperado).

Pra testar com dados reais, criar uma campanha via SQL Editor:

```sql
INSERT INTO public.campaigns (name, slug, starts_at, ends_at, is_active, show_on_home)
VALUES ('Teste Mães', 'teste-maes', now() - interval '1h', now() + interval '7d', true, true);
```

Recarregar — seção deve aparecer com produtos do site.

Limpar:
```sql
DELETE FROM public.campaigns WHERE slug = 'teste-maes';
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/home/MarketplacePage.tsx
git commit -m "feat(campanhas): integrar CampaignSection na home (acima das Lojas)"
```

---

### Task 4.3: Adaptar `<ProductFilters>` com props de restrição

**Files:**
- Modify: `src/components/product/ProductFilters.tsx`

- [ ] **Step 1: Ler estado atual**

```bash
sed -n '60,100p' src/components/product/ProductFilters.tsx
```

Identificar interface `ProductFiltersProps` (linha ~74) e estender.

- [ ] **Step 2: Adicionar props opcionais**

Estender interface:

```typescript
interface ProductFiltersProps {
  filters: ProductFiltersData;
  onFiltersChange: (filters: ProductFiltersData) => void;
  hideBrandFilter?: boolean;
  variant?: 'sheet';
  sellerId?: string;
  // Novos props pra restringir universo (campanhas):
  availableCategories?: string[];
  availableStoreIds?: string[];
  priceFloor?: number;
  priceCeil?: number;
  availableGenders?: string[];
}
```

Aplicar lógica:
- Em `useProductCategories(...)`, se `availableCategories` definido, filtrar localmente as categorias retornadas pra incluir só os ids no array.
- No range de preço, se `priceFloor`/`priceCeil` definidos, usar como min/max do slider.
- Em filtros de loja, se `availableStoreIds` definido, filtrar a lista renderizada.
- Em gênero, se `availableGenders` definido, filtrar opções do dropdown.

> Implementação exata depende do código atual do componente. Manter retrocompatibilidade: se props `undefined`, comportamento atual sem mudanças.

- [ ] **Step 3: Lint + typecheck**

```bash
npm run lint && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/components/product/ProductFilters.tsx
git commit -m "feat(campanhas): props opcionais em ProductFilters pra restringir universo"
```

---

### Task 4.4: `<CampaignPage>` — página dedicada

**Files:**
- Create: `src/pages/campaign/CampaignPage.tsx`
- Create: `src/pages/campaign/CampaignPage.module.css`

- [ ] **Step 1: Implementar página**

```tsx
import React, { useState, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useCampaign, useCampaignProducts } from '@hooks/campaigns';
import { useProductsByIds } from '@hooks/product/useProductsByIds';
import { useAuth } from '@contexts/AuthContext';
import { useAnalyticsUnified } from '@hooks/analytics/useAnalyticsUnified';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters } from '@components/product/ProductFilters';
import { PageHelmet } from '@components/seo';
import { computeCampaignStatus } from '@types/campaign';
import s from './CampaignPage.module.css';

export const CampaignPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isPreview = searchParams.get('preview') === 'true';
  const isAdmin = user?.user_type === 'ADMIN';

  const { data: campaign, isLoading: loadingCampaign } = useCampaign(slug);
  const [filters, setFilters] = useState({});
  const { data: resolved } = useCampaignProducts(
    campaign?.id,
    filters,
    isPreview && isAdmin,
  );
  const productIds = useMemo(() => resolved?.map(r => r.product_id) ?? [], [resolved]);
  const { data: products } = useProductsByIds(productIds);
  const { trackEvent } = useAnalyticsUnified();

  // Analytics
  React.useEffect(() => {
    if (campaign) {
      trackEvent('campaign_view', {
        campaign_id: campaign.id,
        slug: campaign.slug,
        name: campaign.name,
      });
    }
  }, [campaign, trackEvent]);

  if (loadingCampaign) return <div className={s.loading}>Carregando…</div>;

  // 404: slug não existe ou não visível e não é admin preview
  const status = campaign ? computeCampaignStatus(campaign) : null;
  const isVisibleNow = status === 'ativa';
  const canSeePreview = isPreview && isAdmin;
  if (!campaign || (!isVisibleNow && !canSeePreview)) {
    return (
      <div className={s.notFound}>
        <h1>Campanha não encontrada</h1>
        <Link to="/" className={s.backLink}>Voltar ao início</Link>
      </div>
    );
  }

  const styleVars: React.CSSProperties = {
    ['--campaign-theme' as any]: campaign.theme_color || undefined,
    ['--campaign-bg' as any]: campaign.background_color || undefined,
  };

  return (
    <div className={s.page} style={styleVars}>
      <PageHelmet
        title={`${campaign.name} | Modify`}
        description={campaign.subtitle ?? campaign.description ?? `Coleção curada de marcas selecionadas`}
        canonical={`/campanha/${campaign.slug}`}
      />

      {(campaign.hero_image_url || campaign.subtitle || campaign.description) && (
        <div
          className={s.hero}
          style={campaign.hero_image_url ? { backgroundImage: `url(${campaign.hero_image_url})` } : undefined}
        >
          <div className={s.heroOverlay}>
            <h1 className={s.heroTitle}>{campaign.name}</h1>
            {campaign.subtitle && <p className={s.heroSubtitle}>{campaign.subtitle}</p>}
            {campaign.description && <p className={s.heroDescription}>{campaign.description}</p>}
          </div>
        </div>
      )}

      <div className={s.layout}>
        <aside className={s.sidebar}>
          <ProductFilters
            filters={filters as any}
            onFiltersChange={setFilters as any}
            availableCategories={campaign.filter_categories ?? undefined}
            priceFloor={campaign.filter_min_price ?? undefined}
            priceCeil={campaign.filter_max_price ?? undefined}
            availableGenders={campaign.filter_gender ? [campaign.filter_gender] : undefined}
            // availableStoreIds: lookup via campaign_stores (skip MVP, filtra na RPC)
          />
        </aside>

        <main className={s.main}>
          {products && products.length === 0 ? (
            <div className={s.empty}>
              <h2>Em breve novidades por aqui ✨</h2>
              <p>Estamos preparando os produtos da coleção.</p>
              <Link to="/tendencias" className={s.emptyCta}>Ver tendências</Link>
            </div>
          ) : (
            <div className={s.grid}>
              {products?.map(p => (
                <ProductCard key={p.id} product={p as any} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: CSS Module**

```css
/* CampaignPage.module.css */
.page { background: var(--campaign-bg, #fff); min-height: 100vh; }

.loading, .notFound {
  padding: 80px 16px; text-align: center;
}

.backLink {
  color: #e6a57e; text-decoration: underline;
}

.hero {
  height: 280px;
  background-size: cover;
  background-position: center;
  background-color: var(--campaign-theme, #e6a57e);
  position: relative;
}

.heroOverlay {
  position: absolute; inset: 0;
  background: linear-gradient(to bottom, transparent, rgba(0,0,0,0.5));
  display: flex; flex-direction: column; justify-content: flex-end;
  padding: 32px;
  color: #fff;
}

.heroTitle { font-size: 36px; margin: 0; }
.heroSubtitle { font-size: 18px; margin: 8px 0 0; opacity: 0.95; }
.heroDescription { font-size: 14px; margin: 12px 0 0; max-width: 680px; opacity: 0.9; }

.layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: 32px;
  max-width: 1280px;
  margin: 32px auto;
  padding: 0 16px;
}

.sidebar { position: sticky; top: 80px; align-self: start; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 20px;
}

.empty {
  text-align: center;
  padding: 80px 32px;
}

.empty h2 { font-size: 24px; margin: 0 0 8px; }
.empty p { color: #666; margin: 0 0 24px; }

.emptyCta {
  display: inline-block;
  padding: 12px 24px;
  background: var(--campaign-theme, #e6a57e);
  color: #fff;
  border-radius: 8px;
  text-decoration: none;
  font-weight: 600;
}

@media (max-width: 768px) {
  .layout { grid-template-columns: 1fr; }
  .hero { height: 200px; }
  .heroTitle { font-size: 28px; }
}
```

- [ ] **Step 3: Lint + typecheck**

```bash
npm run lint && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/campaign/
git commit -m "feat(campanhas): página dedicada CampaignPage com filtros + hero"
```

---

### Task 4.5: Adicionar rota `/campanha/:slug`

**Files:**
- Modify: `src/app/routes/public.routes.tsx`

- [ ] **Step 1: Adicionar lazy import**

Após os outros lazy imports na seção do marketplace:

```typescript
const CampaignPage = lazy(() =>
  import('@pages/campaign/CampaignPage').then(m => ({ default: m.CampaignPage }))
);
```

- [ ] **Step 2: Inserir rota antes da rota dinâmica `/:gender`**

Localizar `<Route path="/:gender" element={<ExploreProductsPage />} />` e inserir acima:

```tsx
<Route path="/campanha/:slug" element={<CampaignPage />} />
```

- [ ] **Step 3: Smoke test**

```bash
npm run dev
```

Acessar `http://localhost:8080/campanha/inexistente` — deve mostrar "Campanha não encontrada".

Criar campanha de teste via SQL e acessar `/campanha/teste-maes` — deve renderizar.

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/public.routes.tsx
git commit -m "feat(campanhas): rota /campanha/:slug"
```

---

## Phase 5: Hooks de admin

### Task 5.1: Hook `useAdminCampaigns` (lista admin)

**Files:**
- Create: `src/hooks/campaigns/admin/useAdminCampaigns.ts`

- [ ] **Step 1: Implementar**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { Campaign } from '@types/campaign';

export function useAdminCampaigns() {
  return useQuery({
    queryKey: ['campaigns', 'admin', 'list'],
    queryFn: async (): Promise<Campaign[]> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .order('priority', { ascending: false })
        .order('starts_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Campaign[];
    },
    staleTime: 0, // admin precisa ver mudanças imediatas
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/campaigns/admin/useAdminCampaigns.ts
git commit -m "feat(campanhas): hook useAdminCampaigns (lista admin staleTime:0)"
```

---

### Task 5.2: Hook `useCampaignForm` (mutations)

**Files:**
- Create: `src/hooks/campaigns/admin/useCampaignForm.ts`

- [ ] **Step 1: Implementar**

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { Campaign } from '@types/campaign';

export type CampaignFormPayload = Partial<Omit<Campaign, 'id' | 'created_at' | 'updated_at'>> & {
  name: string;
  slug: string;
  starts_at: string;
  ends_at: string;
};

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CampaignFormPayload) => {
      const { data, error } = await supabase
        .from('campaigns')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data as Campaign;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CampaignFormPayload>) => {
      const { data, error } = await supabase
        .from('campaigns')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Campaign;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('campaigns').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/campaigns/admin/useCampaignForm.ts
git commit -m "feat(campanhas): mutations useCreateCampaign/useUpdateCampaign/useDeleteCampaign"
```

---

### Task 5.3: Hooks de marcas e pinados (admin)

**Files:**
- Create: `src/hooks/campaigns/admin/useCampaignStoresAdmin.ts`
- Create: `src/hooks/campaigns/admin/useCampaignPinnedProductsAdmin.ts`

- [ ] **Step 1: Hook de marcas**

```typescript
// useCampaignStoresAdmin.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignStore } from '@types/campaign';

export function useCampaignStores(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['campaign-stores', campaignId],
    queryFn: async (): Promise<CampaignStore[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase
        .from('campaign_stores')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('is_featured', { ascending: false })
        .order('sort_order', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as CampaignStore[];
    },
    enabled: !!campaignId,
    staleTime: 0,
  });
}

export function useUpsertCampaignStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (row: CampaignStore) => {
      const { error } = await supabase.from('campaign_stores').upsert(row);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-stores', vars.campaign_id] });
    },
  });
}

export function useRemoveCampaignStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaign_id, store_id }: { campaign_id: string; store_id: string }) => {
      const { error } = await supabase
        .from('campaign_stores')
        .delete()
        .eq('campaign_id', campaign_id)
        .eq('store_id', store_id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-stores', vars.campaign_id] });
    },
  });
}
```

- [ ] **Step 2: Hook de pinados** (mesma estrutura)

```typescript
// useCampaignPinnedProductsAdmin.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignPinnedProduct } from '@types/campaign';

export function useCampaignPinnedProducts(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['campaign-pinned', campaignId],
    queryFn: async (): Promise<CampaignPinnedProduct[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase
        .from('campaign_products')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('sort_order');
      if (error) throw error;
      return (data ?? []) as CampaignPinnedProduct[];
    },
    enabled: !!campaignId,
    staleTime: 0,
  });
}

export function useUpsertPinnedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (row: CampaignPinnedProduct) => {
      const { error } = await supabase.from('campaign_products').upsert(row);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-pinned', vars.campaign_id] });
    },
  });
}

export function useRemovePinnedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaign_id, product_id }: { campaign_id: string; product_id: string }) => {
      const { error } = await supabase
        .from('campaign_products')
        .delete()
        .eq('campaign_id', campaign_id)
        .eq('product_id', product_id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-pinned', vars.campaign_id] });
    },
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/campaigns/admin/
git commit -m "feat(campanhas): hooks admin de campaign_stores e campaign_products"
```

---

### Task 5.4: Hook `useCampaignPreview`

**Files:**
- Create: `src/hooks/campaigns/admin/useCampaignPreview.ts`

- [ ] **Step 1: Implementar**

```typescript
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignProductResolved } from '@types/campaign';

export interface CampaignPreviewConfig {
  filter_categories?: string[] | null;
  filter_gender?: string | null;
  filter_min_price?: number | null;
  filter_max_price?: number | null;
  auto_sort?: string[];
  product_limit?: number;
  stores?: Array<{ store_id: string; is_featured: boolean; sort_order: number | null }>;
  pinned_products?: Array<{ product_id: string; sort_order: number }>;
}

export function useCampaignPreview() {
  return useMutation({
    mutationFn: async (config: CampaignPreviewConfig): Promise<CampaignProductResolved[]> => {
      const { data, error } = await supabase.rpc('preview_campaign_products', {
        p_config: config,
      });
      if (error) throw error;
      return (data ?? []) as CampaignProductResolved[];
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/campaigns/admin/useCampaignPreview.ts
git commit -m "feat(campanhas): hook useCampaignPreview (RPC preview admin)"
```

---

## Phase 6: Páginas admin

### Task 6.1: `<AdminCampaignsPage>` — lista

**Files:**
- Create: `src/pages/admin/AdminCampaignsPage.tsx`
- Create: `src/pages/admin/AdminCampaignsPage.module.css`

- [ ] **Step 1: Implementar lista**

```tsx
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import { useDeleteCampaign } from '@hooks/campaigns/admin/useCampaignForm';
import { computeCampaignStatus, type CampaignStatus } from '@types/campaign';
import s from './AdminCampaignsPage.module.css';

const STATUS_LABELS: Record<CampaignStatus, string> = {
  agendada: 'Agendada',
  ativa: 'Ativa',
  expirada: 'Expirada',
  desligada: 'Desligada',
};

export const AdminCampaignsPage: React.FC = () => {
  const { data: campaigns = [], isLoading } = useAdminCampaigns();
  const { mutate: deleteCampaign } = useDeleteCampaign();
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'all'>('all');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return campaigns;
    return campaigns.filter(c => computeCampaignStatus(c) === statusFilter);
  }, [campaigns, statusFilter]);

  const onDelete = (id: string, name: string) => {
    if (!window.confirm(`Excluir campanha "${name}"? Esta ação não pode ser desfeita.`)) return;
    deleteCampaign(id);
  };

  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>Campanhas</h1>
        <Link to="/admin/campanhas/nova" className={s.newButton}>+ Nova campanha</Link>
      </header>

      <div className={s.filters}>
        <label>Status:</label>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}>
          <option value="all">Todos</option>
          <option value="ativa">Ativa</option>
          <option value="agendada">Agendada</option>
          <option value="expirada">Expirada</option>
          <option value="desligada">Desligada</option>
        </select>
      </div>

      {isLoading && <p>Carregando…</p>}
      {!isLoading && filtered.length === 0 && <p>Nenhuma campanha.</p>}

      <table className={s.table}>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Slug</th>
            <th>Status</th>
            <th>Início</th>
            <th>Fim</th>
            <th>Prioridade</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(c => {
            const status = computeCampaignStatus(c);
            return (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td><code>{c.slug}</code></td>
                <td><span className={`${s.badge} ${s[`badge${status}`]}`}>{STATUS_LABELS[status]}</span></td>
                <td>{new Date(c.starts_at).toLocaleString('pt-BR')}</td>
                <td>{new Date(c.ends_at).toLocaleString('pt-BR')}</td>
                <td>{c.priority}</td>
                <td>
                  <Link to={`/admin/campanhas/${c.id}`} className={s.action}>Editar</Link>
                  <a
                    href={`/campanha/${c.slug}?preview=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.action}
                  >
                    Pré-visualizar
                  </a>
                  <button className={s.action} onClick={() => onDelete(c.id, c.name)}>Excluir</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
```

- [ ] **Step 2: CSS Module básico**

```css
.page { padding: 32px; max-width: 1280px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.newButton {
  background: #e6a57e; color: #fff; padding: 10px 20px; border-radius: 8px;
  text-decoration: none; font-weight: 600;
}
.filters { display: flex; gap: 8px; align-items: center; margin-bottom: 16px; }
.table { width: 100%; border-collapse: collapse; }
.table th, .table td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
.table th { background: #f9f9f9; font-weight: 600; }
.action { margin-right: 8px; color: #e6a57e; cursor: pointer; background: none; border: none; padding: 0; text-decoration: underline; font-size: 14px; }
.badge { padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
.badgeativa { background: #d4edda; color: #155724; }
.badgeagendada { background: #d1ecf1; color: #0c5460; }
.badgeexpirada { background: #f8d7da; color: #721c24; }
.badgedesligada { background: #e2e3e5; color: #383d41; }
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/AdminCampaignsPage.tsx src/pages/admin/AdminCampaignsPage.module.css
git commit -m "feat(campanhas): AdminCampaignsPage (lista com filtros + ações)"
```

---

### Task 6.2: `<AdminCampaignFormPage>` — esqueleto + abas

**Files:**
- Create: `src/pages/admin/AdminCampaignFormPage.tsx`
- Create: `src/pages/admin/AdminCampaignFormPage.module.css`
- Create: `src/components/admin/campaigns/CampaignBasicTab.tsx`
- Create: `src/components/admin/campaigns/CampaignStoresTab.tsx`
- Create: `src/components/admin/campaigns/CampaignFiltersTab.tsx`
- Create: `src/components/admin/campaigns/CampaignPinnedProductsTab.tsx`

- [ ] **Step 1: Esqueleto da página com state global de form**

```tsx
// AdminCampaignFormPage.tsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import { useCreateCampaign, useUpdateCampaign, type CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import { slugifyCampaign, isValidSlugFormat, isReservedSlug } from '@utils/campaign-slug';
import { CampaignBasicTab } from '@components/admin/campaigns/CampaignBasicTab';
import { CampaignStoresTab } from '@components/admin/campaigns/CampaignStoresTab';
import { CampaignFiltersTab } from '@components/admin/campaigns/CampaignFiltersTab';
import { CampaignPinnedProductsTab } from '@components/admin/campaigns/CampaignPinnedProductsTab';
import s from './AdminCampaignFormPage.module.css';

const TABS = ['Básico', 'Marcas', 'Filtros', 'Produtos pinados'] as const;
type Tab = typeof TABS[number];

export const AdminCampaignFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id && id !== 'nova';

  const { data: campaigns } = useAdminCampaigns();
  const existing = isEdit ? campaigns?.find(c => c.id === id) : undefined;

  const { mutate: create, isPending: creating } = useCreateCampaign();
  const { mutate: update, isPending: updating } = useUpdateCampaign();

  const [tab, setTab] = useState<Tab>('Básico');
  const [form, setForm] = useState<CampaignFormPayload>({
    name: '',
    slug: '',
    starts_at: new Date().toISOString().slice(0, 16),
    ends_at: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16),
    is_active: false,
    show_on_home: true,
    product_limit: 30,
    auto_sort: ['rating', 'best_sellers', 'recent'],
    cta_label: 'Ver tudo',
    priority: 0,
  } as any);

  // Hidrata form com campanha existente quando carregar
  useEffect(() => {
    if (existing) {
      setForm({
        ...existing,
        starts_at: existing.starts_at.slice(0, 16),
        ends_at: existing.ends_at.slice(0, 16),
      } as any);
    }
  }, [existing]);

  const updateForm = (patch: Partial<CampaignFormPayload>) => setForm(f => ({ ...f, ...patch }));

  const onSave = () => {
    // Validações inline
    if (!form.name.trim()) return alert('Nome obrigatório');
    if (!form.slug.trim()) return alert('Slug obrigatório');
    if (!isValidSlugFormat(form.slug)) return alert('Slug inválido (use somente a-z, 0-9 e -)');
    if (isReservedSlug(form.slug)) return alert('Slug reservado, escolha outro');

    const payload = {
      ...form,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: new Date(form.ends_at).toISOString(),
    };

    if (isEdit && existing) {
      update({ id: existing.id, ...payload }, {
        onSuccess: () => navigate('/admin/campanhas'),
        onError: (e: any) => alert(`Erro: ${e.message}`),
      });
    } else {
      create(payload, {
        onSuccess: c => navigate(`/admin/campanhas/${c.id}`),
        onError: (e: any) => alert(`Erro: ${e.message}`),
      });
    }
  };

  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>{isEdit ? `Editar: ${existing?.name ?? '...'}` : 'Nova campanha'}</h1>
        <button onClick={onSave} className={s.saveButton} disabled={creating || updating}>
          {creating || updating ? 'Salvando…' : 'Salvar'}
        </button>
      </header>

      <nav className={s.tabs}>
        {TABS.map(t => (
          <button key={t} className={`${s.tab} ${tab === t ? s.tabActive : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>

      <div className={s.content}>
        {tab === 'Básico' && <CampaignBasicTab form={form} onChange={updateForm} />}
        {tab === 'Marcas' && <CampaignStoresTab campaignId={existing?.id} disabled={!existing} />}
        {tab === 'Filtros' && <CampaignFiltersTab form={form} onChange={updateForm} />}
        {tab === 'Produtos pinados' && <CampaignPinnedProductsTab campaignId={existing?.id} disabled={!existing} />}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: CSS módulo simples**

```css
.page { padding: 32px; max-width: 1280px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.saveButton { background: #e6a57e; color: #fff; padding: 10px 24px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; }
.saveButton:disabled { opacity: 0.5; cursor: not-allowed; }
.tabs { display: flex; gap: 4px; border-bottom: 2px solid #eee; margin-bottom: 24px; }
.tab { background: none; border: none; padding: 12px 16px; cursor: pointer; font-size: 14px; color: #666; }
.tabActive { color: #e6a57e; border-bottom: 2px solid #e6a57e; margin-bottom: -2px; font-weight: 600; }
.content { background: #fff; padding: 24px; border-radius: 8px; }
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/AdminCampaignFormPage.*
git commit -m "feat(campanhas): AdminCampaignFormPage esqueleto com 4 abas + save"
```

---

### Task 6.3: `<CampaignBasicTab>`

**Files:**
- Create: `src/components/admin/campaigns/CampaignBasicTab.tsx`

- [ ] **Step 1: Implementar**

```tsx
import React, { useEffect } from 'react';
import { slugifyCampaign } from '@utils/campaign-slug';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

export const CampaignBasicTab: React.FC<Props> = ({ form, onChange }) => {
  // Auto-deriva slug se ainda vazio
  useEffect(() => {
    if (!form.slug && form.name) {
      onChange({ slug: slugifyCampaign(form.name) });
    }
  }, [form.name, form.slug, onChange]);

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(2, 1fr)' }}>
      <label>
        Nome
        <input type="text" value={form.name} onChange={e => onChange({ name: e.target.value })} />
      </label>
      <label>
        Slug (URL)
        <input type="text" value={form.slug} onChange={e => onChange({ slug: e.target.value })} />
        <small>https://www.modifybr.com.br/campanha/<strong>{form.slug || '...'}</strong></small>
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        Subtítulo (opcional)
        <input type="text" value={form.subtitle ?? ''} onChange={e => onChange({ subtitle: e.target.value })} />
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        Descrição (opcional)
        <textarea rows={3} value={form.description ?? ''} onChange={e => onChange({ description: e.target.value })} />
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        URL da imagem hero (opcional)
        <input type="url" value={form.hero_image_url ?? ''} onChange={e => onChange({ hero_image_url: e.target.value })} />
      </label>

      <label>
        Início (BRT)
        <input type="datetime-local" value={form.starts_at as any} onChange={e => onChange({ starts_at: e.target.value as any })} />
      </label>
      <label>
        Fim (BRT)
        <input type="datetime-local" value={form.ends_at as any} onChange={e => onChange({ ends_at: e.target.value as any })} />
      </label>

      <label>
        Prioridade
        <input type="number" value={form.priority ?? 0} onChange={e => onChange({ priority: parseInt(e.target.value) || 0 })} />
        <small>Maior = aparece primeiro na home</small>
      </label>
      <label>
        Limite de produtos
        <input type="number" min={1} value={form.product_limit ?? 30} onChange={e => onChange({ product_limit: Math.max(1, parseInt(e.target.value) || 30) })} />
      </label>

      <label>
        <input type="checkbox" checked={!!form.is_active} onChange={e => onChange({ is_active: e.target.checked })} />
        Ativa (publicada)
      </label>
      <label>
        <input type="checkbox" checked={!!form.show_on_home} onChange={e => onChange({ show_on_home: e.target.checked })} />
        Exibir na home
      </label>

      <label>
        Texto do botão CTA
        <input type="text" value={form.cta_label ?? 'Ver tudo'} onChange={e => onChange({ cta_label: e.target.value })} />
      </label>

      <label>
        Cor do tema (hex)
        <input type="color" value={form.theme_color ?? '#e6a57e'} onChange={e => onChange({ theme_color: e.target.value })} />
        <button type="button" onClick={() => onChange({ theme_color: null })}>Limpar</button>
      </label>

      <label>
        Cor de fundo (hex)
        <input type="color" value={form.background_color ?? '#ffffff'} onChange={e => onChange({ background_color: e.target.value })} />
        <button type="button" onClick={() => onChange({ background_color: null })}>Limpar</button>
      </label>
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/components/admin/campaigns/CampaignBasicTab.tsx
git commit -m "feat(campanhas): CampaignBasicTab (form de campos básicos da campanha)"
```

---

### Task 6.4: `<CampaignFiltersTab>`

**Files:**
- Create: `src/components/admin/campaigns/CampaignFiltersTab.tsx`

- [ ] **Step 1: Implementar**

```tsx
import React from 'react';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

const SORT_KEYS = ['rating', 'best_sellers', 'recent', 'random'] as const;
const SORT_LABELS: Record<string, string> = {
  rating: '⭐ Avaliação',
  best_sellers: '🛒 Mais vendidos',
  recent: '🆕 Mais recentes',
  random: '🎲 Aleatório',
};

export const CampaignFiltersTab: React.FC<Props> = ({ form, onChange }) => {
  const sort = form.auto_sort ?? [];

  const moveSortKey = (i: number, dir: -1 | 1) => {
    const newSort = [...sort];
    const j = i + dir;
    if (j < 0 || j >= newSort.length) return;
    [newSort[i], newSort[j]] = [newSort[j], newSort[i]];
    onChange({ auto_sort: newSort });
  };

  const removeSortKey = (i: number) => {
    onChange({ auto_sort: sort.filter((_, idx) => idx !== i) });
  };

  const addSortKey = (key: string) => {
    onChange({ auto_sort: [...sort, key as any] });
  };

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <label>
        Gênero (opcional)
        <select value={form.filter_gender ?? ''} onChange={e => onChange({ filter_gender: e.target.value || null })}>
          <option value="">Todos</option>
          <option value="FEMININO">Feminino</option>
          <option value="MASCULINO">Masculino</option>
        </select>
      </label>

      <div>
        <label>Faixa de preço (opcional)</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          R$ <input type="number" min={0} step={1}
            value={form.filter_min_price ?? ''}
            placeholder="Mínimo"
            onChange={e => onChange({ filter_min_price: e.target.value ? parseFloat(e.target.value) : null })}
          />
          até R$
          <input type="number" min={0} step={1}
            value={form.filter_max_price ?? ''}
            placeholder="Máximo"
            onChange={e => onChange({ filter_max_price: e.target.value ? parseFloat(e.target.value) : null })}
          />
        </div>
      </div>

      <div>
        <label>Ordenação dos produtos (top → bottom)</label>
        <p style={{ fontSize: 13, color: '#666' }}>
          Exemplo: <em>Avaliação → Mais vendidos → Recentes</em> = ordena por nota; em empate, por vendas; em empate, por data.
        </p>
        <ol style={{ listStyle: 'none', padding: 0 }}>
          {sort.map((k, i) => (
            <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, border: '1px solid #eee', borderRadius: 4, marginBottom: 4 }}>
              <span style={{ flex: 1 }}>{i + 1}. {SORT_LABELS[k]}</span>
              <button onClick={() => moveSortKey(i, -1)} disabled={i === 0}>↑</button>
              <button onClick={() => moveSortKey(i, 1)} disabled={i === sort.length - 1}>↓</button>
              <button onClick={() => removeSortKey(i)}>✕</button>
            </li>
          ))}
        </ol>

        <select onChange={e => { if (e.target.value) { addSortKey(e.target.value); e.target.value = ''; } }}>
          <option value="">+ Adicionar critério…</option>
          {SORT_KEYS.filter(k => !sort.includes(k)).map(k => (
            <option key={k} value={k}>{SORT_LABELS[k]}</option>
          ))}
        </select>
      </div>

      <div>
        <label>Categorias (opcional, deixe vazio pra todas)</label>
        <input
          type="text"
          placeholder="ex: Vestidos, Saias (separadas por vírgula)"
          value={(form.filter_categories ?? []).join(', ')}
          onChange={e => {
            const arr = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
            onChange({ filter_categories: arr.length ? arr : null });
          }}
        />
        <small>Use IDs de categoria existentes. UI mais rica de seleção fica pra próxima iteração.</small>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/components/admin/campaigns/CampaignFiltersTab.tsx
git commit -m "feat(campanhas): CampaignFiltersTab (gender + preço + auto_sort drag-via-buttons + categorias)"
```

---

### Task 6.5: `<CampaignStoresTab>`

**Files:**
- Create: `src/components/admin/campaigns/CampaignStoresTab.tsx`

- [ ] **Step 1: Implementar**

```tsx
import React, { useState } from 'react';
import { useCampaignStores, useUpsertCampaignStore, useRemoveCampaignStore } from '@hooks/campaigns/admin/useCampaignStoresAdmin';
import { supabase } from '@lib/supabase';
import { useQuery } from '@tanstack/react-query';

interface Props {
  campaignId: string | undefined;
  disabled?: boolean;
}

interface Seller { id: string; brand_name: string; slug: string }

function useSellersSearch(query: string) {
  return useQuery({
    queryKey: ['sellers-search', query],
    queryFn: async (): Promise<Seller[]> => {
      if (!query.trim()) return [];
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name, slug')
        .ilike('brand_name', `%${query}%`)
        .eq('is_active', true)
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: query.length >= 2,
  });
}

export const CampaignStoresTab: React.FC<Props> = ({ campaignId, disabled }) => {
  const { data: stores = [] } = useCampaignStores(campaignId);
  const { mutate: upsert } = useUpsertCampaignStore();
  const { mutate: remove } = useRemoveCampaignStore();
  const [search, setSearch] = useState('');
  const { data: searchResults = [] } = useSellersSearch(search);

  if (disabled) return <p>Salve a campanha primeiro para gerenciar as marcas.</p>;
  if (!campaignId) return null;

  const addStore = (store_id: string) => {
    upsert({ campaign_id: campaignId, store_id, is_featured: false, sort_order: null });
    setSearch('');
  };

  const toggleFeatured = (store_id: string, current: boolean) => {
    const featured = stores.filter(s => s.is_featured && s.store_id !== store_id);
    const newSortOrder = !current ? featured.length + 1 : null;
    upsert({ campaign_id: campaignId, store_id, is_featured: !current, sort_order: newSortOrder });
  };

  const moveFeatured = (store_id: string, dir: -1 | 1) => {
    const featured = [...stores.filter(s => s.is_featured)].sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const i = featured.findIndex(s => s.store_id === store_id);
    const j = i + dir;
    if (j < 0 || j >= featured.length) return;
    [featured[i], featured[j]] = [featured[j], featured[i]];
    featured.forEach((s, idx) => upsert({ ...s, sort_order: idx + 1 }));
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <input
          type="text" placeholder="Buscar marca por nome…"
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
        {searchResults.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0, border: '1px solid #ddd' }}>
            {searchResults.map(r => (
              <li key={r.id} style={{ padding: 8, cursor: 'pointer', borderBottom: '1px solid #eee' }}
                  onClick={() => addStore(r.id)}>
                {r.brand_name} <code style={{ color: '#999' }}>{r.slug}</code>
              </li>
            ))}
          </ul>
        )}
      </div>

      {stores.length === 0 ? (
        <p style={{ color: '#666' }}>Nenhuma marca selecionada. <strong>Vazio = todas as marcas.</strong></p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {stores.map(s => (
            <li key={s.store_id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderBottom: '1px solid #eee' }}>
              <span style={{ flex: 1 }}>{s.store_id.slice(0, 8)}…</span>
              <label>
                <input type="checkbox" checked={s.is_featured}
                       onChange={() => toggleFeatured(s.store_id, s.is_featured)} />
                ⭐ Destaque {s.is_featured && s.sort_order ? `#${s.sort_order}` : ''}
              </label>
              {s.is_featured && (
                <>
                  <button onClick={() => moveFeatured(s.store_id, -1)}>↑</button>
                  <button onClick={() => moveFeatured(s.store_id, 1)}>↓</button>
                </>
              )}
              <button onClick={() => remove({ campaign_id: campaignId, store_id: s.store_id })}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
```

> **Nota MVP**: linha mostra `store_id.slice(0,8)` — ideal seria mostrar `brand_name`. Pra isso, fazer JOIN com seller_profiles via select aninhado: `select('*, seller_profiles(brand_name)')` em `useCampaignStores`. Cobrir em iteração subsequente se sobrar tempo.

- [ ] **Step 2: Commit**

```bash
git add src/components/admin/campaigns/CampaignStoresTab.tsx
git commit -m "feat(campanhas): CampaignStoresTab (busca + add + featured toggle + reordenação)"
```

---

### Task 6.6: `<CampaignPinnedProductsTab>`

**Files:**
- Create: `src/components/admin/campaigns/CampaignPinnedProductsTab.tsx`

- [ ] **Step 1: Implementar (estrutura análoga ao Stores)**

```tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useCampaignPinnedProducts, useUpsertPinnedProduct, useRemovePinnedProduct } from '@hooks/campaigns/admin/useCampaignPinnedProductsAdmin';

interface Props { campaignId: string | undefined; disabled?: boolean }
interface Product { id: string; name: string; price: number; seller_id: string }

function useProductsSearch(query: string) {
  return useQuery({
    queryKey: ['products-search-admin', query],
    queryFn: async (): Promise<Product[]> => {
      if (!query.trim()) return [];
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, seller_id')
        .ilike('name', `%${query}%`)
        .eq('status', 'ACTIVE')
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: query.length >= 2,
  });
}

export const CampaignPinnedProductsTab: React.FC<Props> = ({ campaignId, disabled }) => {
  const { data: pinned = [] } = useCampaignPinnedProducts(campaignId);
  const { mutate: upsert } = useUpsertPinnedProduct();
  const { mutate: remove } = useRemovePinnedProduct();
  const [search, setSearch] = useState('');
  const { data: searchResults = [] } = useProductsSearch(search);

  if (disabled) return <p>Salve a campanha primeiro para gerenciar produtos pinados.</p>;
  if (!campaignId) return null;

  const addProduct = (product_id: string) => {
    const newOrder = pinned.length;
    upsert({ campaign_id: campaignId, product_id, sort_order: newOrder });
    setSearch('');
  };

  const move = (product_id: string, dir: -1 | 1) => {
    const list = [...pinned].sort((a, b) => a.sort_order - b.sort_order);
    const i = list.findIndex(p => p.product_id === product_id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((p, idx) => upsert({ ...p, sort_order: idx }));
  };

  return (
    <div>
      <input type="text" placeholder="Buscar produto pelo nome…"
             value={search} onChange={e => setSearch(e.target.value)}
             style={{ width: '100%', padding: 8 }} />
      {searchResults.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, border: '1px solid #ddd' }}>
          {searchResults.map(p => (
            <li key={p.id} style={{ padding: 8, cursor: 'pointer' }} onClick={() => addProduct(p.id)}>
              {p.name} — R$ {p.price.toFixed(2)}
            </li>
          ))}
        </ul>
      )}

      <ul style={{ listStyle: 'none', padding: 0, marginTop: 16 }}>
        {pinned.sort((a, b) => a.sort_order - b.sort_order).map(p => (
          <li key={p.product_id} style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid #eee' }}>
            <span style={{ flex: 1 }}>#{p.sort_order + 1} — {p.product_id.slice(0, 8)}…</span>
            <button onClick={() => move(p.product_id, -1)}>↑</button>
            <button onClick={() => move(p.product_id, 1)}>↓</button>
            <button onClick={() => remove({ campaign_id: campaignId, product_id: p.product_id })}>✕</button>
          </li>
        ))}
      </ul>
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/components/admin/campaigns/CampaignPinnedProductsTab.tsx
git commit -m "feat(campanhas): CampaignPinnedProductsTab (busca + add + reorder)"
```

---

### Task 6.7: Adicionar rotas admin

**Files:**
- Modify: `src/app/routes/admin.routes.tsx`

- [ ] **Step 1: Adicionar lazy imports + rotas**

```typescript
const AdminCampaignsPage = lazy(() =>
  import('@pages/admin/AdminCampaignsPage').then(m => ({ default: m.AdminCampaignsPage }))
);
const AdminCampaignFormPage = lazy(() =>
  import('@pages/admin/AdminCampaignFormPage').then(m => ({ default: m.AdminCampaignFormPage }))
);
```

E nas rotas:
```tsx
<Route path="campanhas" element={<AdminCampaignsPage />} />
<Route path="campanhas/:id" element={<AdminCampaignFormPage />} />
```

- [ ] **Step 2: Adicionar item de menu na sidebar admin**

Localizar `src/components/layout/AdminLayout/AdminLayout.tsx` (ou similar). Inserir NavLink:

```tsx
<NavLink to="/admin/campanhas">Campanhas</NavLink>
```

- [ ] **Step 3: Smoke test**

```bash
npm run dev
```

Logar como admin. Acessar `/admin/campanhas` — lista deve aparecer (vazia inicialmente). Clicar em "Nova campanha" — form deve abrir. Preencher nome/datas, salvar — redireciona pra edição (id no URL). Mudar pra aba "Marcas" e adicionar uma loja. Voltar pra lista — campanha aparece. Pré-visualizar funciona se campanha ativa.

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/admin.routes.tsx src/components/layout/AdminLayout/AdminLayout.tsx
git commit -m "feat(campanhas): rotas admin /admin/campanhas + item de menu sidebar"
```

---

## Phase 7: SEO + Sitemap + Polish

### Task 7.1: SEO da CampaignPage (JSON-LD)

**Files:**
- Modify: `src/pages/campaign/CampaignPage.tsx`

- [ ] **Step 1: Adicionar JSON-LD CollectionPage + BreadcrumbList**

No componente `CampaignPage`, dentro do return, antes do hero, adicionar:

```tsx
<script type="application/ld+json">
  {JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: campaign.name,
    description: campaign.subtitle ?? campaign.description ?? '',
    url: `https://www.modifybr.com.br/campanha/${campaign.slug}`,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products?.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `https://www.modifybr.com.br/produto/${p.slug}`,
        name: p.name,
      })) ?? [],
    },
  })}
</script>

<script type="application/ld+json">
  {JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://www.modifybr.com.br/' },
      { '@type': 'ListItem', position: 2, name: 'Campanhas', item: 'https://www.modifybr.com.br/' },
      { '@type': 'ListItem', position: 3, name: campaign.name },
    ],
  })}
</script>
```

> Use `<StructuredData>` (componente do projeto em `src/components/seo/`) se já existir. Investigar pra evitar duplicar pattern.

- [ ] **Step 2: Commit**

```bash
git add src/pages/campaign/CampaignPage.tsx
git commit -m "feat(campanhas): JSON-LD CollectionPage + BreadcrumbList na página dedicada"
```

---

### Task 7.2: Atualizar `generate-sitemap.js`

**Files:**
- Modify: `scripts/generate-sitemap.js`

- [ ] **Step 1: Adicionar fetch de campanhas ativas + URLs**

Achar o array de URLs do sitemap. Inserir antes do build final:

```javascript
// Fetch active campaigns
const { data: campaigns, error: campErr } = await supabase
  .from('campaigns')
  .select('slug, updated_at')
  .eq('is_active', true)
  .lte('starts_at', new Date().toISOString())
  .gte('ends_at', new Date().toISOString());

if (!campErr && campaigns) {
  campaigns.forEach(c => {
    urls.push({
      loc: `https://www.modifybr.com.br/campanha/${c.slug}`,
      lastmod: c.updated_at,
      priority: 0.8,
      changefreq: 'daily',
    });
  });
  console.log(`Added ${campaigns.length} campaigns to sitemap`);
}
```

> Adapte conforme a estrutura existente do script. Se ele não usa `supabase` cliente, importe.

- [ ] **Step 2: Rodar localmente**

```bash
node scripts/generate-sitemap.js
grep "campanha" public/sitemap.xml
```

Esperado: URLs `/campanha/...` aparecem se houver campanhas ativas.

- [ ] **Step 3: Commit**

```bash
git add scripts/generate-sitemap.js
git commit -m "feat(campanhas): incluir campanhas ativas no sitemap.xml gerado no build"
```

---

### Task 7.3: Validar lint + typecheck + tests

**Files:**
- N/A

- [ ] **Step 1: Lint**

```bash
npm run lint
```

Expected: sem erros novos (warnings preexistentes ok).

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 3: Tests**

```bash
npm run test -- --run
```

Expected: todos os testes passam, incluindo os novos de `campaign-slug`.

- [ ] **Step 4: Build**

```bash
npm run build
```

Expected: build sucesso. Confirma que o sitemap gera com URLs de campanha (se houver).

- [ ] **Step 5: Commit (se algo precisar fix)**

Se passou tudo, sem novo commit. Se ajustes foram necessários, commitar separado.

---

## Phase 8: QA manual e deploy

### Task 8.1: Smoke test E2E em ambiente de dev

**Files:**
- N/A

- [ ] **Step 1: Iniciar dev server**

```bash
npm run dev
```

- [ ] **Step 2: Como anônimo, testar fluxos**

1. Home (`/`) — sem campanha ativa, comportamento original.
2. `/campanha/inexistente` — 404 ("Campanha não encontrada").

- [ ] **Step 3: Logar como admin, criar campanha real**

1. `/admin/campanhas` → "Nova campanha".
2. Preencher: nome="Dia das Mães", subtitle="Presentes únicos pra mães especiais", datas (5/4 → 5/13), priority=10, is_active=false (ainda).
3. Aba Marcas: adicionar 3-5 marcas.
4. Aba Filtros: gender=FEMININO, auto_sort=[rating, recent].
5. Salvar.
6. Pré-visualizar via botão (?preview=true) — página renderiza com produtos.

- [ ] **Step 4: Ativar e validar como anônimo**

1. Toggle is_active=true.
2. Logout.
3. Home — seção "Dia das Mães" aparece acima de Lojas, com produtos.
4. Clicar no CTA "Ver tudo" → leva pra `/campanha/dia-das-maes` — produtos renderizam, filtros laterais funcionam.

- [ ] **Step 5: Checklist de UX**

- [ ] Theme color aplica em hover do CTA + linha do header.
- [ ] Subtitle aparece se preenchido.
- [ ] Hero da página aparece se hero_image_url.
- [ ] Mobile: layout adapta (filtros viram drawer).
- [ ] Filtros UI restritos: se campanha tem `gender=FEMININO`, sidebar não permite escolher MASCULINO.
- [ ] Estado vazio se zero produtos: mensagem + CTA.

- [ ] **Step 6: Reportar issues** (se houver) e iterar.

---

### Task 8.2: Deploy em staging/produção

**Files:**
- N/A

- [ ] **Step 1: Push da branch**

```bash
git push -u origin feat/dia-das-maes-impl
```

- [ ] **Step 2: Vercel deploy preview**

Aguardar Vercel preview deployment automático (vinculado ao push). Smoke test no URL de preview.

- [ ] **Step 3: Quando aprovado, abrir PR pra `main`**

```bash
gh pr create --title "feat: campanhas sazonais" --body "Spec: docs/superpowers/specs/2026-05-04-campanhas-sazonais-design.md"
```

- [ ] **Step 4: Merge depois do review**

Quando merged, Vercel deploy de produção dispara automaticamente. Sitemap regenera com URLs de campanhas ativas.

- [ ] **Step 5: Pós-deploy: criar campanha real**

Como admin, criar a campanha "Dia das Mães" definitiva via `/admin/campanhas/nova` em produção.

---

## MVP Cuts (se cronograma apertar)

Se faltarem horas pro deploy de 09/05 (sex):

1. **Cortar `auto_sort` multi-key** — usar campo single text, simplifica RPC.
2. **Cortar painel de Preview no admin form** — admin usa botão "Pré-visualizar" (já implementado na Task 6.1).
3. **Cortar `theme_color`/`background_color`** — campanhas usam cores padrão; admin edita pós-launch.
4. **Cortar `featured stores`** — todas as marcas viram regulares (shuffle puro).
5. **Cortar busca de produtos por nome no admin tab** — admin cola UUID direto.

**Não cortáveis**: schema, RLS, RPC `get_campaign_products` básica, `<CampaignPage>`, `<CampaignSection>`, integração na home, lista admin, form básico.

---

## Estrutura de testes

Tests cobertos pelo plano (TDD onde aplicável):
- ✅ `campaign-slug.test.ts` — slugify + blacklist (Task 2.2).

Tests sugeridos pra fase pós-MVP:
- `<CampaignSection>` rendering (loading, empty, com produtos).
- `<CampaignPage>` 404, preview admin, empty state.
- Algoritmo da RPC `get_campaign_products` via `pgtap` ou fixtures Supabase locais.
- Validação de RLS (público vê só ativas).

---

**Plano salvo em** `docs/superpowers/plans/2026-05-04-campanhas-sazonais.md`.

Branch de trabalho: `feat/dia-das-maes-impl` (worktree em `.worktrees/dia-das-maes-impl/`).
