-- =====================================================
-- Security Hardening Migration
-- Fixes: RLS, always-true policies, search_path injection
-- Date: 2026-04-07
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1. password_history — Enable RLS, restrict to service_role
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'password_history') THEN
    ALTER TABLE public.password_history ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.password_history FORCE ROW LEVEL SECURITY;

    -- Drop any existing permissive policies
    DROP POLICY IF EXISTS "password_history_select" ON public.password_history;
    DROP POLICY IF EXISTS "password_history_insert" ON public.password_history;
    DROP POLICY IF EXISTS "password_history_update" ON public.password_history;
    DROP POLICY IF EXISTS "password_history_delete" ON public.password_history;
    DROP POLICY IF EXISTS "password_history_all" ON public.password_history;

    -- service_role bypasses RLS automatically; no public policies needed
    RAISE NOTICE 'password_history: RLS enabled, all public policies removed (service_role only)';
  ELSE
    RAISE NOTICE 'password_history: table does not exist, skipping';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 2. password_reset_tokens — Fix always-true policy
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'password_reset_tokens') THEN
    ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.password_reset_tokens FORCE ROW LEVEL SECURITY;

    -- Drop ALL existing policies (including always-true ones)
    DROP POLICY IF EXISTS "password_reset_tokens_select" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "password_reset_tokens_insert" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "password_reset_tokens_update" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "password_reset_tokens_delete" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "password_reset_tokens_all" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "Enable all for all users" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "Enable access for all users" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "allow_all" ON public.password_reset_tokens;

    -- service_role bypasses RLS; no public policies needed
    RAISE NOTICE 'password_reset_tokens: RLS hardened, all public policies removed';
  ELSE
    RAISE NOTICE 'password_reset_tokens: table does not exist, skipping';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 3. users — Fix INSERT always-true policy
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  -- Drop overly permissive INSERT policies
  DROP POLICY IF EXISTS "users_insert_policy" ON public.users;
  DROP POLICY IF EXISTS "Enable insert for all users" ON public.users;
  DROP POLICY IF EXISTS "allow_insert" ON public.users;

  -- INSERT only via service_role (edge function create-client-user)
  -- service_role bypasses RLS, so no INSERT policy needed for normal flow.
  -- Add a safety net: authenticated users can only insert their own row
  CREATE POLICY "users_insert_own_only"
    ON public.users FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = id);

  RAISE NOTICE 'users: INSERT policy restricted to own id only';
END $$;

-- ─────────────────────────────────────────────────────
-- 4. function_backups — Restrict to admin only
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'function_backups') THEN
    ALTER TABLE public.function_backups ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.function_backups FORCE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "function_backups_select" ON public.function_backups;
    DROP POLICY IF EXISTS "function_backups_insert" ON public.function_backups;
    DROP POLICY IF EXISTS "function_backups_update" ON public.function_backups;
    DROP POLICY IF EXISTS "function_backups_delete" ON public.function_backups;
    DROP POLICY IF EXISTS "function_backups_all" ON public.function_backups;
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.function_backups;
    DROP POLICY IF EXISTS "allow_all" ON public.function_backups;

    -- Only admin can access function_backups
    CREATE POLICY "function_backups_admin_only"
      ON public.function_backups FOR ALL
      TO authenticated
      USING (public.is_admin());

    RAISE NOTICE 'function_backups: restricted to admin only';
  ELSE
    RAISE NOTICE 'function_backups: table does not exist, skipping';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 5. user_staging — Restrict to service_role
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_staging') THEN
    ALTER TABLE public.user_staging ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_staging FORCE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "user_staging_insert" ON public.user_staging;
    DROP POLICY IF EXISTS "user_staging_delete" ON public.user_staging;
    DROP POLICY IF EXISTS "user_staging_select" ON public.user_staging;
    DROP POLICY IF EXISTS "user_staging_all" ON public.user_staging;
    DROP POLICY IF EXISTS "Enable all for all users" ON public.user_staging;
    DROP POLICY IF EXISTS "allow_all" ON public.user_staging;

    -- service_role bypasses RLS; no public policies needed
    RAISE NOTICE 'user_staging: RLS hardened, service_role only';
  ELSE
    RAISE NOTICE 'user_staging: table does not exist, skipping';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 6. Crypto functions — Add SET search_path = public
-- ─────────────────────────────────────────────────────

-- 6a. decrypt_mp_token
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'decrypt_mp_token') THEN
    ALTER FUNCTION public.decrypt_mp_token SET search_path = public;
    RAISE NOTICE 'decrypt_mp_token: search_path set';
  END IF;
END $$;

-- 6b. decrypt_me_token
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'decrypt_me_token') THEN
    ALTER FUNCTION public.decrypt_me_token SET search_path = public;
    RAISE NOTICE 'decrypt_me_token: search_path set';
  END IF;
END $$;

-- 6c. save_mp_tokens
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'save_mp_tokens') THEN
    ALTER FUNCTION public.save_mp_tokens SET search_path = public;
    RAISE NOTICE 'save_mp_tokens: search_path set';
  END IF;
END $$;

-- 6d. save_me_tokens
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'save_me_tokens') THEN
    ALTER FUNCTION public.save_me_tokens SET search_path = public;
    RAISE NOTICE 'save_me_tokens: search_path set';
  END IF;
END $$;

-- 6e. get_decrypted_mp_credentials
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_decrypted_mp_credentials') THEN
    ALTER FUNCTION public.get_decrypted_mp_credentials SET search_path = public;
    RAISE NOTICE 'get_decrypted_mp_credentials: search_path set';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 7. Analytics tables — Restrict INSERT/UPDATE to service_role
--    (SELECT policies already exist for sellers; we just
--     need to ensure no open INSERT/UPDATE for anon/auth)
-- ─────────────────────────────────────────────────────

-- 7a. analytics_daily_metrics
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'analytics_daily_metrics') THEN
    DROP POLICY IF EXISTS "analytics_daily_metrics_insert" ON public.analytics_daily_metrics;
    DROP POLICY IF EXISTS "analytics_daily_metrics_update" ON public.analytics_daily_metrics;
    DROP POLICY IF EXISTS "Enable insert for all" ON public.analytics_daily_metrics;
    DROP POLICY IF EXISTS "Enable update for all" ON public.analytics_daily_metrics;
    -- INSERT/UPDATE only via service_role (edge functions handle analytics writes)
    RAISE NOTICE 'analytics_daily_metrics: INSERT/UPDATE policies removed (service_role only)';
  END IF;
END $$;

-- 7b. analytics_product_metrics
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'analytics_product_metrics') THEN
    DROP POLICY IF EXISTS "analytics_product_metrics_insert" ON public.analytics_product_metrics;
    DROP POLICY IF EXISTS "analytics_product_metrics_update" ON public.analytics_product_metrics;
    DROP POLICY IF EXISTS "Enable insert for all" ON public.analytics_product_metrics;
    DROP POLICY IF EXISTS "Enable update for all" ON public.analytics_product_metrics;
    RAISE NOTICE 'analytics_product_metrics: INSERT/UPDATE policies removed (service_role only)';
  END IF;
END $$;

-- 7c. analytics_insights
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'analytics_insights') THEN
    DROP POLICY IF EXISTS "analytics_insights_insert" ON public.analytics_insights;
    DROP POLICY IF EXISTS "Enable insert for all" ON public.analytics_insights;
    RAISE NOTICE 'analytics_insights: INSERT policy removed (service_role only)';
  END IF;
END $$;

-- 7d. device_correlations
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'device_correlations') THEN
    ALTER TABLE public.device_correlations ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "device_correlations_insert" ON public.device_correlations;
    DROP POLICY IF EXISTS "device_correlations_select" ON public.device_correlations;
    DROP POLICY IF EXISTS "device_correlations_all" ON public.device_correlations;
    DROP POLICY IF EXISTS "Enable all for all" ON public.device_correlations;
    DROP POLICY IF EXISTS "allow_all" ON public.device_correlations;
    -- service_role only
    RAISE NOTICE 'device_correlations: RLS hardened, service_role only';
  END IF;
END $$;

-- 7e. inventory_transactions
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'inventory_transactions') THEN
    ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "inventory_transactions_insert" ON public.inventory_transactions;
    DROP POLICY IF EXISTS "inventory_transactions_select" ON public.inventory_transactions;
    DROP POLICY IF EXISTS "inventory_transactions_all" ON public.inventory_transactions;
    DROP POLICY IF EXISTS "Enable all for all" ON public.inventory_transactions;
    DROP POLICY IF EXISTS "allow_all" ON public.inventory_transactions;

    -- Sellers can SELECT own inventory transactions
    CREATE POLICY "inventory_transactions_seller_select"
      ON public.inventory_transactions FOR SELECT
      TO authenticated
      USING (
        seller_id = (SELECT id FROM seller_profiles WHERE user_id = (select auth.uid()) LIMIT 1)
        OR public.is_admin()
      );
    RAISE NOTICE 'inventory_transactions: RLS hardened';
  END IF;
END $$;

-- 7f. stock_ledger
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'stock_ledger') THEN
    ALTER TABLE public.stock_ledger ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "stock_ledger_insert" ON public.stock_ledger;
    DROP POLICY IF EXISTS "stock_ledger_select" ON public.stock_ledger;
    DROP POLICY IF EXISTS "stock_ledger_all" ON public.stock_ledger;
    DROP POLICY IF EXISTS "Enable all for all" ON public.stock_ledger;
    DROP POLICY IF EXISTS "allow_all" ON public.stock_ledger;

    -- Sellers can SELECT own stock_ledger
    CREATE POLICY "stock_ledger_seller_select"
      ON public.stock_ledger FOR SELECT
      TO authenticated
      USING (
        seller_id = (SELECT id FROM seller_profiles WHERE user_id = (select auth.uid()) LIMIT 1)
        OR public.is_admin()
      );
    RAISE NOTICE 'stock_ledger: RLS hardened';
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 8. coupon_email_log — Add service_role policies
--    (RLS already enabled but zero policies = locked for everyone)
-- ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'coupon_email_log') THEN
    -- service_role already bypasses RLS, but add admin SELECT for dashboard
    DROP POLICY IF EXISTS "coupon_email_log_admin_select" ON public.coupon_email_log;
    CREATE POLICY "coupon_email_log_admin_select"
      ON public.coupon_email_log FOR SELECT
      TO authenticated
      USING (public.is_admin());

    RAISE NOTICE 'coupon_email_log: admin SELECT policy added';
  END IF;
END $$;

-- =====================================================
-- Verification: list all tables with RLS disabled
-- (should return empty after this migration)
-- =====================================================
DO $$
DECLARE
  r RECORD;
  count_disabled INT := 0;
BEGIN
  FOR r IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN (
        'password_history', 'password_reset_tokens', 'function_backups',
        'user_staging', 'device_correlations', 'inventory_transactions',
        'stock_ledger'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = schemaname AND c.relname = tablename AND c.relrowsecurity = true
      )
  LOOP
    RAISE WARNING 'TABLE % still has RLS DISABLED after migration!', r.tablename;
    count_disabled := count_disabled + 1;
  END LOOP;

  IF count_disabled = 0 THEN
    RAISE NOTICE 'All targeted tables have RLS enabled.';
  END IF;
END $$;
