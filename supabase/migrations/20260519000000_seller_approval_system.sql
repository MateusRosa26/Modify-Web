-- ============================================================
-- Sistema de Aceite de Vendedores (curadoria manual)
-- Spec: docs/superpowers/specs/2026-05-18-seller-approval-system-design.md
-- Plano: docs/superpowers/plans/2026-05-18-seller-approval-system.md
-- ============================================================

-- PARTE 1: Schema ---------------------------------------------

ALTER TABLE public.seller_profiles
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending','approved','rejected')),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID NULL REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL;

COMMENT ON COLUMN public.seller_profiles.approval_status IS
  'Curadoria: pending (default) -> approved | rejected. Para suspender approved use is_active=false.';

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seller_approved BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.products.seller_approved IS
  'Denormalizado de seller_profiles.approval_status. Mantido por trigger para acelerar queries publicas via RLS.';

-- Index parcial para a fila pendente (set pequeno)
CREATE INDEX IF NOT EXISTS idx_seller_profiles_pending
  ON public.seller_profiles(created_at DESC)
  WHERE approval_status = 'pending';

-- Index para defesa RLS em products (queries publicas)
CREATE INDEX IF NOT EXISTS idx_products_seller_approved_active
  ON public.products(seller_approved, status)
  WHERE status = 'ACTIVE';


-- PARTE 2: Triggers -------------------------------------------

-- (a) Propaga mudancas de approval_status para products.seller_approved
CREATE OR REPLACE FUNCTION public.sync_products_seller_approved()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.approval_status IS DISTINCT FROM NEW.approval_status THEN
    UPDATE public.products
       SET seller_approved = (NEW.approval_status = 'approved')
     WHERE seller_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_products_seller_approved ON public.seller_profiles;
CREATE TRIGGER trg_sync_products_seller_approved
AFTER UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_products_seller_approved();

-- (b) Forca is_accepting_orders=false em pending/rejected
CREATE OR REPLACE FUNCTION public.enforce_seller_accepting_orders()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.approval_status IN ('pending','rejected') THEN
    NEW.is_accepting_orders := false;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_seller_accepting_orders ON public.seller_profiles;
CREATE TRIGGER trg_enforce_seller_accepting_orders
BEFORE INSERT OR UPDATE OF approval_status, is_accepting_orders ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_accepting_orders();

-- (c) products BEFORE INSERT: espelha seller_approved da seller_profile na hora
CREATE OR REPLACE FUNCTION public.products_inherit_seller_approved()
RETURNS TRIGGER AS $$
BEGIN
  SELECT (approval_status = 'approved')
    INTO NEW.seller_approved
    FROM public.seller_profiles
   WHERE id = NEW.seller_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_inherit_seller_approved ON public.products;
CREATE TRIGGER trg_products_inherit_seller_approved
BEFORE INSERT ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_inherit_seller_approved();

-- (d) Valida transicoes de approval_status
CREATE OR REPLACE FUNCTION public.validate_approval_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.approval_status = 'approved' AND NEW.approval_status <> 'approved' THEN
    RAISE EXCEPTION 'approval_status: nao e permitido sair de approved. Para suspender use is_active=false.';
  END IF;
  IF NEW.approval_status = 'approved' AND OLD.approval_status <> 'approved' THEN
    NEW.approved_at := NOW();
    NEW.rejected_at := NULL;
    -- Libera vendas ao aprovar (trigger (b) forca false enquanto pending/rejected).
    NEW.is_accepting_orders := true;
  END IF;
  IF NEW.approval_status = 'rejected' AND OLD.approval_status <> 'rejected' THEN
    NEW.rejected_at := NOW();
  END IF;
  IF NEW.approval_status = 'pending' AND OLD.approval_status = 'rejected' THEN
    NEW.rejected_at := NULL;
    NEW.rejection_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_approval_transition ON public.seller_profiles;
CREATE TRIGGER trg_validate_approval_transition
BEFORE UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_approval_transition();


-- PARTE 3: Grandfather ----------------------------------------

-- Aprova todas as lojas existentes com brand_name preenchido.
-- Decisao do dono em 2026-05-18: grandfather permissivo (10 sellers no banco, todos com brand).
UPDATE public.seller_profiles
   SET approval_status = 'approved',
       approved_at     = COALESCE(created_at, NOW()),
       is_accepting_orders = true
 WHERE approval_status = 'pending'
   AND brand_name IS NOT NULL;

UPDATE public.products
   SET seller_approved = true
 WHERE seller_id IN (
   SELECT id FROM public.seller_profiles WHERE approval_status = 'approved'
 );


-- PARTE 4: View canonica --------------------------------------

DROP VIEW IF EXISTS public.seller_profiles_visible;
CREATE VIEW public.seller_profiles_visible
  WITH (security_invoker = on) AS
SELECT * FROM public.seller_profiles
 WHERE approval_status = 'approved'
   AND is_active = true;

COMMENT ON VIEW public.seller_profiles_visible IS
  'View canonica para listings publicos. Combina approval_status=approved e is_active=true.';


-- PARTE 5: RLS products ---------------------------------------

-- Drop policy legada redundante: era OR'd com products_select_policy
-- e so checava status='ACTIVE', anulando o filtro seller_approved da nova policy.
DROP POLICY IF EXISTS "Clients can view active products" ON public.products;

-- SELECT publico: produto ACTIVE so visivel se seller_approved
DROP POLICY IF EXISTS products_select_policy ON public.products;
CREATE POLICY products_select_policy ON public.products
  FOR SELECT
  USING (
    (status = 'ACTIVE' AND seller_approved = true)
    OR EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- UPDATE: bloqueia status=ACTIVE se seller nao aprovado
DROP POLICY IF EXISTS products_update_policy ON public.products;
CREATE POLICY products_update_policy ON public.products
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.user_id = auth.uid()
    )
    OR public.is_admin()
  )
  WITH CHECK (
    status <> 'ACTIVE'
    OR EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.approval_status = 'approved'
    )
    OR public.is_admin()
  );


-- PARTE 6: RLS seller_profiles --------------------------------

-- Substitui select_public_seller_profiles existente (atual: so is_active=true)
DROP POLICY IF EXISTS select_public_seller_profiles ON public.seller_profiles;
CREATE POLICY select_public_seller_profiles ON public.seller_profiles
  FOR SELECT
  USING (
    (approval_status = 'approved' AND is_active = true)
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.orders o
       WHERE o.user_id = auth.uid() AND o.seller_id = seller_profiles.id
    )
    OR public.is_admin()
  );


-- PARTE 7: RLS coupons (defesa em profundidade) ---------------

DROP POLICY IF EXISTS seller_create_own_coupons ON public.coupons;
CREATE POLICY seller_create_own_coupons ON public.coupons
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id
         AND sp.user_id = auth.uid()
         AND sp.approval_status = 'approved'
    )
  );
