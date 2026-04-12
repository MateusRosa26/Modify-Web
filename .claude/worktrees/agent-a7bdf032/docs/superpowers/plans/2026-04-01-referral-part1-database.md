# Referral System Part 1: Database Migration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create all database tables, indexes, RLS policies, and seed data for the referral/affiliate system.

**Architecture:** Single migration file creates 8 new tables, adds `referral_code` column to `orders`, sets up RLS policies, indexes, and seeds initial tier data. All tables use UUID PKs with `gen_random_uuid()` defaults.

**Tech Stack:** PostgreSQL, Supabase RLS, pgcrypto

**Spec:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` — Section 3 (Database Schema)

---

### Task 1: Create the migration file

**Files:**
- Create: `supabase/migrations/20260401100000_referral_affiliate_system.sql`

- [ ] **Step 1: Create the migration file with all tables**

```sql
-- =====================================================
-- REFERRAL / AFFILIATE SYSTEM
-- 8 new tables + 1 column on orders
-- =====================================================

-- 1. affiliate_tiers — cashback tier configuration
CREATE TABLE affiliate_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR NOT NULL,
  commission_percent NUMERIC(5,2) NOT NULL CHECK (commission_percent >= 0 AND commission_percent <= 10),
  min_sales_count INT NOT NULL DEFAULT 0,
  sort_order INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. affiliate_profiles — 1:1 with auth.users
CREATE TABLE affiliate_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id),
  type VARCHAR NOT NULL CHECK (type IN ('affiliate', 'referrer')),
  status VARCHAR NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  tier_id UUID REFERENCES affiliate_tiers(id),
  custom_commission_rate NUMERIC(5,2) CHECK (custom_commission_rate IS NULL OR (custom_commission_rate >= 0 AND custom_commission_rate <= 15)),
  pix_key TEXT,
  referral_code VARCHAR(20) NOT NULL UNIQUE,
  total_sales_count INT DEFAULT 0,
  total_sales_amount NUMERIC(10,2) DEFAULT 0,
  balance NUMERIC(10,2) DEFAULT 0,
  pending_balance NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  approved_at TIMESTAMPTZ
);

-- 3. referral_codes — discount configuration per code
CREATE TABLE referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  code VARCHAR(20) NOT NULL UNIQUE,
  discount_type VARCHAR NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(10,2) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. affiliate_commissions — one commission per order
CREATE TABLE affiliate_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id),
  order_amount NUMERIC(10,2) NOT NULL,
  commission_percent NUMERIC(5,2) NOT NULL,
  commission_amount NUMERIC(10,2) NOT NULL,
  status VARCHAR NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'available', 'paid', 'cancelled')),
  quarantine_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. affiliate_withdrawals — payout requests
CREATE TABLE affiliate_withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  amount NUMERIC(10,2) NOT NULL,
  pix_key TEXT NOT NULL,
  status VARCHAR NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'paid', 'rejected')),
  rejection_reason TEXT,
  requested_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ,
  processed_by UUID REFERENCES auth.users(id)
);

-- 6. referral_tracking — visit tracking via referral link
CREATE TABLE referral_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code VARCHAR(20) NOT NULL,
  visitor_id TEXT NOT NULL,
  landed_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  converted_order_id UUID REFERENCES orders(id)
);

-- 7. referral_milestones — client referral program goals
CREATE TABLE referral_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  required_referrals INT NOT NULL UNIQUE,
  reward_discount_percent NUMERIC(5,2) NOT NULL,
  sort_order INT NOT NULL
);

-- 8. referral_milestone_rewards — earned rewards
CREATE TABLE referral_milestone_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  milestone_id UUID NOT NULL REFERENCES referral_milestones(id),
  coupon_id UUID NOT NULL REFERENCES coupons(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (affiliate_id, milestone_id)
);

-- 9. Add referral_code column to orders
ALTER TABLE orders ADD COLUMN referral_code VARCHAR(20);
```

- [ ] **Step 2: Add indexes**

Append to the same file:

```sql
-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_affiliate_profiles_user_id ON affiliate_profiles(user_id);
CREATE INDEX idx_affiliate_profiles_referral_code ON affiliate_profiles(referral_code);
CREATE INDEX idx_referral_codes_code ON referral_codes(code);
CREATE INDEX idx_affiliate_commissions_affiliate_id ON affiliate_commissions(affiliate_id);
CREATE INDEX idx_affiliate_commissions_status ON affiliate_commissions(status);
CREATE INDEX idx_affiliate_commissions_quarantine ON affiliate_commissions(quarantine_until) WHERE status = 'pending';
CREATE INDEX idx_affiliate_withdrawals_affiliate_id ON affiliate_withdrawals(affiliate_id);
CREATE INDEX idx_affiliate_withdrawals_status ON affiliate_withdrawals(status);
CREATE INDEX idx_referral_tracking_code ON referral_tracking(referral_code);
CREATE INDEX idx_referral_tracking_visitor ON referral_tracking(visitor_id);
CREATE INDEX idx_orders_referral_code ON orders(referral_code) WHERE referral_code IS NOT NULL;
```

- [ ] **Step 3: Add RLS policies**

Append to the same file:

```sql
-- =====================================================
-- RLS POLICIES
-- =====================================================

-- affiliate_tiers: public read, admin write
ALTER TABLE affiliate_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "affiliate_tiers_select_all"
  ON affiliate_tiers FOR SELECT
  USING (true);

CREATE POLICY "affiliate_tiers_admin_insert"
  ON affiliate_tiers FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

CREATE POLICY "affiliate_tiers_admin_update"
  ON affiliate_tiers FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- affiliate_profiles: owner read, authenticated insert, owner update
ALTER TABLE affiliate_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "affiliate_profiles_select_owner"
  ON affiliate_profiles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "affiliate_profiles_select_admin"
  ON affiliate_profiles FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

CREATE POLICY "affiliate_profiles_insert_authenticated"
  ON affiliate_profiles FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "affiliate_profiles_update_owner"
  ON affiliate_profiles FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "affiliate_profiles_update_admin"
  ON affiliate_profiles FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- referral_codes: public read (for checkout validation), service role insert, owner update
ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_codes_select_all"
  ON referral_codes FOR SELECT
  USING (true);

-- referral_codes INSERT/UPDATE handled by service role (edge functions)

-- affiliate_commissions: owner read only
ALTER TABLE affiliate_commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "affiliate_commissions_select_owner"
  ON affiliate_commissions FOR SELECT
  USING (
    affiliate_id IN (SELECT id FROM affiliate_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "affiliate_commissions_select_admin"
  ON affiliate_commissions FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- affiliate_commissions INSERT/UPDATE handled by service role (edge functions)

-- affiliate_withdrawals: owner read + insert, admin update
ALTER TABLE affiliate_withdrawals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "affiliate_withdrawals_select_owner"
  ON affiliate_withdrawals FOR SELECT
  USING (
    affiliate_id IN (SELECT id FROM affiliate_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "affiliate_withdrawals_select_admin"
  ON affiliate_withdrawals FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

CREATE POLICY "affiliate_withdrawals_insert_owner"
  ON affiliate_withdrawals FOR INSERT
  WITH CHECK (
    affiliate_id IN (SELECT id FROM affiliate_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "affiliate_withdrawals_update_admin"
  ON affiliate_withdrawals FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- referral_tracking: anon insert, owner read
ALTER TABLE referral_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_tracking_insert_anon"
  ON referral_tracking FOR INSERT
  WITH CHECK (true);

CREATE POLICY "referral_tracking_select_owner"
  ON referral_tracking FOR SELECT
  USING (
    referral_code IN (SELECT referral_code FROM affiliate_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "referral_tracking_select_admin"
  ON referral_tracking FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- referral_milestones: public read, admin write
ALTER TABLE referral_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_milestones_select_all"
  ON referral_milestones FOR SELECT
  USING (true);

CREATE POLICY "referral_milestones_admin_insert"
  ON referral_milestones FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

CREATE POLICY "referral_milestones_admin_update"
  ON referral_milestones FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- referral_milestone_rewards: owner read only
ALTER TABLE referral_milestone_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_milestone_rewards_select_owner"
  ON referral_milestone_rewards FOR SELECT
  USING (
    affiliate_id IN (SELECT id FROM affiliate_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "referral_milestone_rewards_select_admin"
  ON referral_milestone_rewards FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'admin')
  );

-- referral_milestone_rewards INSERT handled by service role (edge functions)
```

- [ ] **Step 4: Add seed data for initial tiers and milestones**

Append to the same file:

```sql
-- =====================================================
-- SEED DATA
-- =====================================================

-- Initial affiliate tiers (values to be refined later)
INSERT INTO affiliate_tiers (name, commission_percent, min_sales_count, sort_order) VALUES
  ('Bronze', 3.00, 0, 1),
  ('Prata', 5.00, 10, 2),
  ('Ouro', 7.00, 30, 3);

-- Initial referral milestones (values to be refined later)
INSERT INTO referral_milestones (required_referrals, reward_discount_percent, sort_order) VALUES
  (3, 5.00, 1),
  (5, 10.00, 2),
  (10, 15.00, 3);
```

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260401100000_referral_affiliate_system.sql
git commit -m "feat(referral): add database schema — 8 tables, RLS, indexes, seed data"
```

---

### Task 2: Apply migration and verify

- [ ] **Step 1: Apply migration to Supabase**

The migration needs to be applied via the Supabase SQL Editor. Copy the entire contents of `supabase/migrations/20260401100000_referral_affiliate_system.sql` and run in the SQL Editor.

Alternatively, run:
```bash
supabase db push --project-ref ubbihsxoyvkprmtaqile
```

- [ ] **Step 2: Verify tables were created**

Use the Supabase MCP `list_tables` tool to confirm all 8 new tables exist:
- `affiliate_tiers` (3 rows from seed)
- `affiliate_profiles` (0 rows)
- `referral_codes` (0 rows)
- `affiliate_commissions` (0 rows)
- `affiliate_withdrawals` (0 rows)
- `referral_tracking` (0 rows)
- `referral_milestones` (3 rows from seed)
- `referral_milestone_rewards` (0 rows)

And verify `orders` table now has a `referral_code` column.

- [ ] **Step 3: Verify RLS is enabled**

Confirm RLS is enabled on all 8 new tables via the `list_tables` verbose output.
