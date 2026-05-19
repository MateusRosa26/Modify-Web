# Sistema de Aceite de Vendedores (Curadoria Manual) — Design

**Data:** 2026-05-18
**Autor:** Mateus + Claude (3 rodadas de review independentes)
**Status:** Aprovado para implementação

## Problema

Hoje qualquer pessoa pode se cadastrar como seller em modifybr.com.br e publicar produtos imediatamente. Não há curadoria. Queremos exigir aprovação manual antes que os produtos de uma loja apareçam publicamente, para preservar a qualidade da plataforma.

## Decisões de produto

- **Granularidade:** aprovação por loja inteira, uma única vez. Não por produto.
- **Seller pendente:** loga, completa perfil, cadastra produtos como `DRAFT`, configura frete/cupons. **Não pode** mudar produto para `ACTIVE` enquanto pendente. Banner "Aguardando aprovação" no dashboard.
- **Seller rejeitado:** vê banner vermelho com `rejection_reason`. Pode editar perfil/produtos, mas continua sem publicar. Admin pode reabrir (rejected → pending).
- **Lojas existentes:** grandfather aprova todas com `brand_name IS NOT NULL` (10 sellers no banco hoje, todas têm brand). Sellers órfãos sem brand ficam pending.
- **Moderação:** aba "Pendentes" no `AdminSellersPage` existente. Email para `contato@modifybr.com` em cada signup (best-effort, sem rollback).
- **Sem notificação ao seller** quando aprovado/rejeitado. Ele descobre logando. Dashboard mostra `rejection_reason` se rejeitado.
- **Transições permitidas:** `pending → {approved, rejected}` e `rejected → pending` (reabrir). **NUNCA `approved → rejected`** — para suspender approved, admin usa `is_active=false` (controle operacional já existente). Trigger valida.

## Semântica das flags em `seller_profiles`

| Coluna | Significado | Quem controla |
|---|---|---|
| `approval_status` | Decisão de curadoria. Estado one-way (raramente muda) | Admin |
| `is_active` | Liga/desliga operacional. Pode suspender uma loja aprovada | Admin |
| `is_accepting_orders` | Seller pausa próprias vendas mantendo loja visível | Seller |
| `hidden_from_homepage` | Esconde a loja só de seções da home | Admin/Seller |
| `is_verified` | Selo de "loja verificada" (não bloqueia visibilidade) | Admin |
| `is_email_verified` | Email confirmado (independente de approval) | Sistema |

**Listing público canônico:** `approval_status='approved' AND is_active=true` (encapsulado na view `seller_profiles_visible`).

## Arquitetura

```
SIGNUP ─────► Edge Function create-seller-user
                │
                ├─► INSERT em users (user_type='SELLER')
                │     └─► trigger create_seller_profile() cria seller_profiles
                │           └─► approval_status DEFAULT 'pending'
                │
                ├─► UPDATE seller_profiles com dados completos (Step 4)
                │
                └─► fetch /functions/v1/notify-admin-new-seller (best-effort)
                      └─► email para contato@modifybr.com

SELLER PENDING LOGA ────► Dashboard mostra banner
                          │
                          ├─► Pode cadastrar produtos (forçados DRAFT)
                          ├─► Pode configurar perfil/frete/cupons
                          ├─► Não pode toggle ACTIVE (UI + RLS)
                          ├─► Não pode conectar Nuvemshop/MP (UX bloqueia)
                          └─► Pedidos bloqueados em useCreateOrder

ADMIN ────► /admin/sellers
            ├─► Aba "Pendentes" (default, com badge) — Aprovar / Rejeitar(modal)
            ├─► Aba "Aprovadas" — Desativar (toggle is_active)
            ├─► Aba "Rejeitadas" — Reabrir (→ pending)
            │
            └─► Trigger sincroniza products.seller_approved
                  + força is_accepting_orders=false em pending/rejected

PÚBLICO (home, busca, loja, sitemap, OG):
            └─► RLS em products bloqueia ACTIVE de seller não aprovado
                + view seller_profiles_visible
                + filtros explícitos em Edge Functions service_role
```

## Schema (migration)

Nome do arquivo: `supabase/migrations/20260519000000_seller_approval_system.sql`.

```sql
-- ===========================================
-- PARTE 1: Schema
-- ===========================================

ALTER TABLE public.seller_profiles
  ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending','approved','rejected')),
  ADD COLUMN approved_at TIMESTAMPTZ NULL,
  ADD COLUMN rejected_at TIMESTAMPTZ NULL,
  ADD COLUMN reviewed_by UUID NULL REFERENCES public.users(id),
  ADD COLUMN rejection_reason TEXT NULL;

COMMENT ON COLUMN public.seller_profiles.approval_status IS
  'Curadoria: pending (default) → approved | rejected. Para suspender approved use is_active=false.';

ALTER TABLE public.products
  ADD COLUMN seller_approved BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.products.seller_approved IS
  'Denormalizado de seller_profiles.approval_status para perf nas queries públicas. Mantido por trigger.';

-- Index parcial para a fila pendente (set pequeno)
CREATE INDEX idx_seller_profiles_pending ON public.seller_profiles(created_at DESC)
  WHERE approval_status = 'pending';

-- Index para a defesa RLS em products
CREATE INDEX idx_products_seller_approved_active ON public.products(seller_approved, status)
  WHERE status = 'ACTIVE';

-- ===========================================
-- PARTE 2: Triggers
-- ===========================================

-- (a) Propaga approval_status mudanças para products.seller_approved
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

CREATE TRIGGER trg_sync_products_seller_approved
AFTER UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_products_seller_approved();

-- (b) Força is_accepting_orders=false em pending/rejected
CREATE OR REPLACE FUNCTION public.enforce_seller_accepting_orders()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.approval_status IN ('pending','rejected') THEN
    NEW.is_accepting_orders := false;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_seller_accepting_orders
BEFORE INSERT OR UPDATE OF approval_status, is_accepting_orders ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_accepting_orders();

-- (c) products INSERT: espelha seller_approved da seller_profile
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

CREATE TRIGGER trg_products_inherit_seller_approved
BEFORE INSERT ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_inherit_seller_approved();

-- (d) Valida transições de approval_status
CREATE OR REPLACE FUNCTION public.validate_approval_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.approval_status = 'approved' AND NEW.approval_status <> 'approved' THEN
    RAISE EXCEPTION 'approval_status: não é permitido sair de approved. Para suspender use is_active=false.';
  END IF;
  IF NEW.approval_status = 'approved' AND OLD.approval_status <> 'approved' THEN
    NEW.approved_at := NOW();
    NEW.rejected_at := NULL;
    -- Libera vendas ao aprovar (trigger (b) força false enquanto pending/rejected).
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

CREATE TRIGGER trg_validate_approval_transition
BEFORE UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_approval_transition();

-- ===========================================
-- PARTE 3: Grandfather
-- ===========================================

-- Aprova todas as lojas com brand_name preenchido (decisão: grandfather permissivo).
-- 10 sellers no banco em 2026-05-18, todos com brand_name preenchido → 10 approved.
-- Sellers órfãos sem brand_name ficam pending por segurança.
UPDATE public.seller_profiles
   SET approval_status = 'approved',
       approved_at     = COALESCE(created_at, NOW())
 WHERE approval_status = 'pending'
   AND brand_name IS NOT NULL;

UPDATE public.products
   SET seller_approved = true
 WHERE seller_id IN (
   SELECT id FROM public.seller_profiles WHERE approval_status = 'approved'
 );

-- ===========================================
-- PARTE 4: View canônica
-- ===========================================

CREATE VIEW public.seller_profiles_visible
  WITH (security_invoker = on) AS
SELECT * FROM public.seller_profiles
 WHERE approval_status = 'approved'
   AND is_active = true;

COMMENT ON VIEW public.seller_profiles_visible IS
  'View canônica para listings públicos. Combina approval_status e is_active.';

-- ===========================================
-- PARTE 5: RLS — products
-- ===========================================

-- Substitui products_select_policy (atual: status=ACTIVE OR owner)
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

-- Bloqueia mudar status para ACTIVE se seller não aprovado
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

-- ===========================================
-- PARTE 6: RLS — seller_profiles
-- ===========================================

-- Substitui select_public_seller_profiles existente (atual: só is_active=true)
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

-- ===========================================
-- PARTE 7: RLS — coupons (defesa em profundidade)
-- ===========================================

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
```

## Edge Functions

### Nova: `notify-admin-new-seller`

`supabase/functions/notify-admin-new-seller/index.ts`. Recebe `{seller_id}`. Busca brand_name + email do user. Envia para `contato@modifybr.com` (reutilizar template de email transacional do projeto, em pt-BR, com link direto para `/admin/sellers?tab=pending`).

### Ajustes em Edge Functions existentes

Service role bypassa RLS, então filtros explícitos:

| Arquivo | Linha | Mudança |
|---|---|---|
| `create-seller-user/index.ts` | após Step 4 | `fetch /functions/v1/notify-admin-new-seller` best-effort try/catch, sem rollback |
| `dispatch-campaign-emails/index.ts` | 80, 113 | adicionar `.eq('approval_status','approved')` |
| `prepare-campaign/index.ts` | 49 | idem |
| `check-seller-reengagement/index.ts` | 84 | idem |
| `nuvemshop-oauth-callback/index.ts` | callback handler | bloquear se `approval_status != 'approved'`, retornar erro pt-BR "Conecte sua loja Nuvemshop só após a aprovação da Modify." |
| `check-abandoned-carts/index.ts` | 52 | coberto incidentalmente pelo trigger (b) — adicionar comentário e teste |

### MP Connect

`mp_connected` é flag em seller_profiles. UX no dashboard: esconder seção de conexão MP se pending (banner já explica). Server-side: o endpoint de OAuth MP (se existir) ganha o mesmo bloqueio.

## App (frontend)

### Tipos

`src/types/seller.ts` (ou existente): adicionar ao tipo `SellerProfile`:

```ts
approval_status: 'pending' | 'approved' | 'rejected';
approved_at: string | null;
rejected_at: string | null;
reviewed_by: string | null;
rejection_reason: string | null;
```

### Hooks de listing público

A defesa principal é RLS — a maioria dos hooks **não precisa mudar**. Onde for trivial trocar `seller_profiles` por `seller_profiles_visible` (joins de listagem), trocar por clareza. Lista de arquivos a auditar (não necessariamente mudar):

- `src/hooks/homepage/use-homepage-products.ts` — RLS cobre (filtra status=ACTIVE no público)
- `src/hooks/homepage/use-homepage-stores.ts` — trocar `from('seller_profiles')` por `from('seller_profiles_visible')` (remove `.eq('is_active',true)` redundante)
- `src/hooks/homepage/use-explore-stores.ts` — idem
- `src/hooks/store/use-public-store.ts` — idem
- `src/hooks/use-product-search.ts` — RLS cobre produtos; seller join via view
- `src/hooks/search/use-search-autocomplete.ts` — view onde lista sellers
- `src/utils/seller-active-stores.ts` — RLS de products já filtra; revalidar
- Todos os outros (recommended, by-ids, explore, categories, reviews, recently-viewed, sections, colors) — RLS cobre

### Hooks de checkout / cupom

| Arquivo | Mudança |
|---|---|
| `src/hooks/checkout/useCreateOrder.ts:53-62` | adicionar `.eq('approval_status','approved')`; se vazio, throw "Esta loja não está disponível para pedidos no momento." |
| `src/hooks/checkout/useValidateCoupon.ts:76` | adicionar `.eq('approval_status','approved')`; se vazio, throw "Cupom inválido." (não revelar motivo) |

### Wizard / lista de produtos do seller

- `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:344,1011`: se `seller.approval_status !== 'approved'`, esconde botão "Publicar Produto" e força `status='DRAFT'` no save. Mostra hint pt-BR: "Após a aprovação da loja, você poderá publicar."
- `src/pages/seller/products/list/MyProducts.tsx:213` (toggleProductStatus): se pending/rejected, botão "Ativar" desabilitado com tooltip "Aguardando aprovação da loja." RLS WITH CHECK é defesa secundária.

### Dashboard do seller

`src/pages/seller/dashboard/SellerDashboard.tsx`: no topo, condicional baseado em `approval_status`:

- `pending` → banner amarelo: "Sua loja está em análise. Você pode cadastrar produtos como rascunho enquanto isso."
- `rejected` → banner vermelho: "Sua loja foi reprovada. Motivo: {rejection_reason}. Entre em contato: contato@modifybr.com"
- `approved` → sem banner

### Admin (`AdminSellersPage`)

`src/pages/admin/AdminSellersPage.tsx` ganha 3 abas:

1. **Pendentes** (default, badge com count) — cards com foto, brand_name, bio, instagram, categoria, primeiros 3 produtos rascunho como preview, data do cadastro. Ações: **Aprovar** (one-click) / **Rejeitar** (abre modal pedindo `rejection_reason`).
2. **Aprovadas** — lista atual. Ação principal é toggle `is_active` (suspensão operacional). NÃO existe botão "Rejeitar" aqui (trigger bloqueia).
3. **Rejeitadas** — lista de rejected. Ação: **Reabrir** (rejected → pending). Mostra `rejection_reason`.

`src/hooks/admin/use-admin-sellers.ts`: select inclui novas colunas. Adicionar mutations:

```ts
approveSeller(sellerId)  // UPDATE approval_status='approved', reviewed_by=auth.uid()
rejectSeller(sellerId, reason)  // UPDATE approval_status='rejected', rejection_reason, reviewed_by
reopenSeller(sellerId)  // UPDATE approval_status='pending' (de rejected)
```

## Sitemap

`scripts/generate-sitemap.js`:
- Linha 163 (produtos): adicionar `.eq('seller_approved', true)`
- Linha 213 (lojas): adicionar `.eq('approval_status', 'approved').eq('is_active', true)`

## Ordem de deploy

1. **Aplicar migration** no Supabase (via MCP ou painel) — adiciona colunas, triggers, grandfather, RLS, view
2. **Verificar grandfather:** `SELECT approval_status, COUNT(*) FROM seller_profiles GROUP BY 1` deve mostrar `approved=10` em prod
3. **Deploy do código** (frontend + edge functions ajustadas) — só agora, senão o build do sitemap quebra ao tentar `SELECT seller_approved`
4. **Smoke test:** signup novo → confirma pending + email recebido; aprovar pelo admin → produto fica visível

## Testes

### Unit / hooks
- `useCreateOrder.test.ts`: ordem rejeitada com seller pending
- `useValidateCoupon.test.ts`: cupom inválido com seller pending (atualizar mock para incluir `approval_status`)
- `useSellerProducts.bypassSellerFilter.test.ts`: atualizar mock
- `useAdminSellers.test.ts`: mutations approve/reject/reopen

### Integration (Vitest contra schema)
- Trigger (a): UPDATE approval_status=approved propaga para products.seller_approved
- Trigger (b): INSERT pending → is_accepting_orders=false (mesmo se tentar passar true)
- Trigger (c): INSERT product → seller_approved espelha seller
- Trigger (d): UPDATE approved → rejected falha com exception
- RLS products SELECT como anon: produto de seller pending invisível
- RLS products UPDATE: seller pending tentando status=ACTIVE falha
- RLS seller_profiles SELECT: comprador com order vê seller rejeitado (preservar histórico)
- RLS coupons INSERT: seller pending bloqueado

### Smoke manual
- Signup novo → vira pending → admin recebe email com link → aprova → seller vira approved → produto vira visível

## Pós-migration

- Rodar `mcp__supabase__get_advisors type=security` — confirmar zero warnings com a nova view e policies
- Documentar no PR: "total sellers no admin pode subir de 10 para X (todos os pending), normal pós-curadoria"

## Out of scope (futuro)

- Email de notificação ao seller (aprovado/rejeitado)
- Estado `needs_changes` (admin pede ajuste sem rejeitar)
- Tabela `seller_approvals` para histórico completo de decisões
- Re-build automático do sitemap em produção quando aprovação acontece (hoje espera próximo deploy, aceitável)
- Purge do cache OG do middleware (`s-maxage=3600`) — aceita até 1h de staleness
- Bloqueio de uploads no Storage para sellers pendentes (URLs públicas geradas — risco baixo, sem indexação)

## Riscos conhecidos e mitigações

| Risco | Mitigação |
|---|---|
| Build do código antes da migration → erro `column seller_approved does not exist` | Ordem documentada (migration primeiro) |
| Admin esquece a aba Pendentes → fila acumula | Email no signup + badge na aba |
| Seller pending fica frustrado sem feedback | Banner explícito no dashboard com prazo esperado e contato |
| Trigger de transição quebra mutations existentes | Apenas approved → rejected bloqueado; admin já não tem esse caminho na UI |
| Cache OG Pinterest 1h após mudança | Aceitar (impacto baixo, descrito em out-of-scope) |
| Grandfather permissivo aprova seller "vazio" | Único caso é `sichou` (brand sem produtos) — decisão explícita do dono do produto |

## Arquivos afetados (referência rápida)

**Backend:**
- `supabase/migrations/20260519000000_seller_approval_system.sql` (novo)
- `supabase/functions/notify-admin-new-seller/index.ts` (novo)
- `supabase/functions/create-seller-user/index.ts` (gancho pós Step 4)
- `supabase/functions/dispatch-campaign-emails/index.ts`
- `supabase/functions/prepare-campaign/index.ts`
- `supabase/functions/check-seller-reengagement/index.ts`
- `supabase/functions/nuvemshop-oauth-callback/index.ts`
- `scripts/generate-sitemap.js`

**Frontend:**
- `src/types/seller.ts` (campos novos)
- `src/hooks/admin/use-admin-sellers.ts` (select + mutations)
- `src/pages/admin/AdminSellersPage.tsx` (abas)
- `src/pages/seller/dashboard/SellerDashboard.tsx` (banner)
- `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` (esconde publicar)
- `src/pages/seller/products/list/MyProducts.tsx` (desabilita ativar)
- `src/hooks/checkout/useCreateOrder.ts`
- `src/hooks/checkout/useValidateCoupon.ts`
- `src/hooks/homepage/use-homepage-stores.ts` (view)
- `src/hooks/homepage/use-explore-stores.ts` (view)
- `src/hooks/store/use-public-store.ts` (view)
- `src/hooks/search/use-search-autocomplete.ts` (view)

**Tests:**
- `src/hooks/checkout/__tests__/useValidateCoupon.test.ts`
- `src/hooks/seller/__tests__/useSellerProducts.bypassSellerFilter.test.ts`
- novos testes de RLS e triggers
