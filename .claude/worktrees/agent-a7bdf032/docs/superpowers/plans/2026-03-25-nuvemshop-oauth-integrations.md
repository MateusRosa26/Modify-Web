# Nuvemshop OAuth + Integrations Page — Implementation Plan (Part 1 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow sellers to connect their Nuvemshop store via OAuth and manage the connection from a new Integrations settings page.

**Architecture:** OAuth Authorization Code flow via 2 Edge Functions (start + callback). Token stored encrypted in new `seller_integrations` table. Frontend: new Integrations page in seller settings with connect/disconnect functionality. Follows existing Mercado Pago OAuth pattern.

**Tech Stack:** React 19 + TypeScript + Vite, Supabase (PostgreSQL + Edge Functions), Nuvemshop API (OAuth 2)

**Spec:** `docs/superpowers/specs/2026-03-25-nuvemshop-product-import-design.md`

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `supabase/migrations/20260325100000_nuvemshop_integration.sql` | Migration: tables + RPC + RLS |
| `supabase/functions/nuvemshop-oauth-start/index.ts` | Edge Function: generate NS auth URL |
| `supabase/functions/nuvemshop-oauth-callback/index.ts` | Edge Function: exchange code for token |
| `src/hooks/seller/use-nuvemshop-integration.ts` | React hook: manage NS connection state |
| `src/pages/seller/settings/IntegrationsPage.tsx` | Page: connect/disconnect/status |
| `src/pages/seller/settings/IntegrationsPage.css` | Styles |

### Modified Files
| File | Change |
|------|--------|
| `src/app/routes/seller.routes.tsx` | Add `/seller/integrations` route |
| `src/components/layout/SellerSidebar/SellerSidebar.tsx` | Add "Integrações" menu item |
| `.env.example` | Add NS env vars |

---

## Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260325100000_nuvemshop_integration.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- ============================================================
-- Nuvemshop Integration: tables, RPC, RLS
-- ============================================================

-- 0. Ensure pgcrypto extension (needed for token encryption)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. seller_integrations — stores OAuth connections with external platforms
CREATE TABLE IF NOT EXISTS seller_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'nuvemshop',
  platform_store_id text,
  platform_store_name text,
  access_token_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  import_status text NOT NULL DEFAULT 'idle',
  last_import_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_seller_platform UNIQUE (seller_id, platform),
  CONSTRAINT chk_import_status CHECK (import_status IN ('idle', 'in_progress', 'completed', 'failed'))
);

-- RLS
ALTER TABLE seller_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can view own integrations"
  ON seller_integrations FOR SELECT
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Sellers can insert own integrations"
  ON seller_integrations FOR INSERT
  WITH CHECK (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Sellers can update own integrations"
  ON seller_integrations FOR UPDATE
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

-- 2. nuvemshop_product_map — maps NS product IDs to Modify product IDs
CREATE TABLE IF NOT EXISTS nuvemshop_product_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  nuvemshop_product_id bigint NOT NULL,
  modify_product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_ns_product UNIQUE (integration_id, nuvemshop_product_id)
);

ALTER TABLE nuvemshop_product_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can view own product map"
  ON nuvemshop_product_map FOR SELECT
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

-- 3. pending_oauth_states — temporary state for OAuth flow (TTL 10 min)
CREATE TABLE IF NOT EXISTS pending_oauth_states (
  state text PRIMARY KEY,
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'nuvemshop',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Allow service role only (Edge Functions)
ALTER TABLE pending_oauth_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role only"
  ON pending_oauth_states FOR ALL
  USING (false);

-- 4. RPC: get seller integration (decrypts token)
CREATE OR REPLACE FUNCTION get_seller_integration(
  p_seller_id uuid,
  p_platform text,
  p_key text
)
RETURNS TABLE (
  id uuid,
  platform_store_id text,
  platform_store_name text,
  access_token text,
  is_active boolean,
  import_status text,
  last_import_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    si.id,
    si.platform_store_id,
    si.platform_store_name,
    pgp_sym_decrypt(si.access_token_encrypted::bytea, p_key) as access_token,
    si.is_active,
    si.import_status,
    si.last_import_at
  FROM seller_integrations si
  WHERE si.seller_id = p_seller_id
    AND si.platform = p_platform
    AND si.is_active = true;
$$;

-- 5. Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_seller_integrations_seller_platform
  ON seller_integrations (seller_id, platform);

CREATE INDEX IF NOT EXISTS idx_nuvemshop_product_map_integration
  ON nuvemshop_product_map (integration_id);

-- 6. RPC: upsert seller integration with encrypted token
CREATE OR REPLACE FUNCTION upsert_seller_integration(
  p_seller_id uuid,
  p_platform text,
  p_store_id text,
  p_store_name text,
  p_token text,
  p_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO seller_integrations (seller_id, platform, platform_store_id, platform_store_name, access_token_encrypted, is_active, updated_at)
  VALUES (p_seller_id, p_platform, p_store_id, p_store_name, pgp_sym_encrypt(p_token, p_key), true, now())
  ON CONFLICT (seller_id, platform) DO UPDATE SET
    platform_store_id = EXCLUDED.platform_store_id,
    platform_store_name = EXCLUDED.platform_store_name,
    access_token_encrypted = EXCLUDED.access_token_encrypted,
    is_active = true,
    updated_at = now();
END;
$$;
```

- [ ] **Step 2: Apply migration via Supabase MCP**

- [ ] **Step 3: Verify tables exist**

```sql
SELECT table_name FROM information_schema.tables
WHERE table_name IN ('seller_integrations', 'nuvemshop_product_map', 'pending_oauth_states');
```

Expected: 3 rows

- [ ] **Step 4: Verify RPC works**

```sql
SELECT * FROM get_seller_integration(
  '00000000-0000-0000-0000-000000000000'::uuid,
  'nuvemshop',
  'test_key'
);
```

Expected: empty result (no matching integration)

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260325100000_nuvemshop_integration.sql
git commit -m "feat(db): add seller_integrations, nuvemshop_product_map, pending_oauth_states tables"
```

---

## Task 2: Edge Function — nuvemshop-oauth-start

**Files:**
- Create: `supabase/functions/nuvemshop-oauth-start/index.ts`

- [ ] **Step 1: Create the Edge Function**

```typescript
/**
 * Edge Function: nuvemshop-oauth-start
 * Generates Nuvemshop OAuth authorization URL for the seller.
 * Requires authenticated seller (JWT).
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    // 1. Authenticate seller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    // 2. Get seller_id
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: seller } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!seller) return jsonResponse({ error: "Perfil de vendedor não encontrado" }, 404);

    // 3. Generate state and save it
    const state = crypto.randomUUID();
    await supabaseAdmin.from("pending_oauth_states").insert({
      state,
      seller_id: seller.id,
      platform: "nuvemshop",
    });

    // 4. Build authorization URL
    const appId = Deno.env.get("NUVEMSHOP_APP_ID");
    if (!appId) return jsonResponse({ error: "NUVEMSHOP_APP_ID not configured" }, 500);

    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/nuvemshop-oauth-callback`;

    const authUrl = `https://www.tiendanube.com/apps/${appId}/authorize?response_type=code&scope=read_products&state=${state}&redirect_uri=${encodeURIComponent(callbackUrl)}`;

    console.log("NS OAuth started for seller:", seller.id);
    return jsonResponse({ auth_url: authUrl }, 200);

  } catch (error) {
    console.error("Erro em nuvemshop-oauth-start:", error);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
```

- [ ] **Step 2: Deploy**

```bash
# Deploy via Supabase MCP tool
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/nuvemshop-oauth-start/index.ts
git commit -m "feat(nuvemshop): add oauth-start edge function"
```

---

## Task 3: Edge Function — nuvemshop-oauth-callback

**Files:**
- Create: `supabase/functions/nuvemshop-oauth-callback/index.ts`

- [ ] **Step 1: Create the Edge Function**

```typescript
/**
 * Edge Function: nuvemshop-oauth-callback
 * Receives OAuth redirect from Nuvemshop, exchanges code for token, saves integration.
 * Public endpoint (no JWT) — authentication via pending_oauth_states.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP_URL = Deno.env.get("VITE_APP_URL") || Deno.env.get("APP_URL") || "https://www.modifybr.com.br";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  const redirectError = (msg: string) =>
    Response.redirect(`${APP_URL}/seller/integrations?error=${encodeURIComponent(msg)}`, 302);

  const redirectSuccess = () =>
    Response.redirect(`${APP_URL}/seller/integrations?connected=true`, 302);

  // Handle error from NS
  if (errorParam) {
    console.error("NS OAuth error:", errorParam);
    return redirectError("Autorização negada pela Nuvemshop");
  }

  if (!code || !state) {
    return redirectError("Parâmetros inválidos");
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 1. Validate state and get seller_id
    const { data: oauthState, error: stateError } = await supabaseAdmin
      .from("pending_oauth_states")
      .select("seller_id, created_at")
      .eq("state", state)
      .eq("platform", "nuvemshop")
      .single();

    if (stateError || !oauthState) {
      return redirectError("Link de autorização inválido ou expirado");
    }

    // Check TTL (10 minutes)
    const stateAge = Date.now() - new Date(oauthState.created_at).getTime();
    if (stateAge > 10 * 60 * 1000) {
      await supabaseAdmin.from("pending_oauth_states").delete().eq("state", state);
      return redirectError("Link de autorização expirado. Tente novamente.");
    }

    // Delete state (one-time use)
    await supabaseAdmin.from("pending_oauth_states").delete().eq("state", state);

    const sellerId = oauthState.seller_id;

    // 2. Validate env vars
    const appId = Deno.env.get("NUVEMSHOP_APP_ID");
    const clientSecret = Deno.env.get("NUVEMSHOP_CLIENT_SECRET");
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!appId || !clientSecret || !encKey) {
      console.error("Missing env vars: NUVEMSHOP_APP_ID, NUVEMSHOP_CLIENT_SECRET, or TOKENS_ENCRYPTION_KEY");
      return redirectError("Erro de configuração do servidor");
    }

    // 3. Exchange code for token

    const tokenRes = await fetch("https://www.tiendanube.com/apps/authorize/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: appId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
      }),
    });

    if (!tokenRes.ok) {
      const errorData = await tokenRes.text();
      console.error("NS token exchange failed:", tokenRes.status, errorData);
      return redirectError("Erro ao conectar com a Nuvemshop. Tente novamente.");
    }

    const tokenData = await tokenRes.json() as {
      access_token: string;
      token_type: string;
      scope: string;
      user_id: number; // This is the store_id
    };

    const storeId = String(tokenData.user_id);
    const accessToken = tokenData.access_token;

    // 3. Fetch store name
    let storeName = "Loja Nuvemshop";
    try {
      const storeRes = await fetch(`https://api.nuvemshop.com.br/2025-03/${storeId}/store`, {
        headers: {
          "Authentication": `bearer ${accessToken}`,
          "User-Agent": "Modify (https://www.modifybr.com.br)",
          "Content-Type": "application/json",
        },
      });
      if (storeRes.ok) {
        const storeData = await storeRes.json() as { name?: { pt?: string } };
        storeName = storeData.name?.pt || storeName;
      }
    } catch (e) {
      console.error("Failed to fetch store name (non-blocking):", e);
    }

    // 5. Encrypt token and save/update integration
    const { error: upsertError } = await supabaseAdmin.rpc("upsert_seller_integration", {
      p_seller_id: sellerId,
      p_platform: "nuvemshop",
      p_store_id: storeId,
      p_store_name: storeName,
      p_token: accessToken,
      p_key: encKey,
    });

    if (upsertError) {
      console.error("Failed to save integration:", upsertError);
      return redirectError("Erro ao salvar conexão. Tente novamente.");
    }

    // 5. Clean up old states for this seller
    await supabaseAdmin
      .from("pending_oauth_states")
      .delete()
      .eq("seller_id", sellerId)
      .eq("platform", "nuvemshop");

    console.log(`NS OAuth complete: seller=${sellerId}, store=${storeId} (${storeName})`);
    return redirectSuccess();

  } catch (error) {
    console.error("Erro em nuvemshop-oauth-callback:", error);
    return redirectError("Erro interno. Tente novamente.");
  }
});
```

- [ ] **Step 2: Deploy (verify_jwt: false — receives redirect from NS, not API call)**

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/nuvemshop-oauth-callback/index.ts supabase/migrations/20260325100000_nuvemshop_integration.sql
git commit -m "feat(nuvemshop): add oauth-callback edge function with token encryption"
```

---

## Task 4: React Hook — use-nuvemshop-integration

**Files:**
- Create: `src/hooks/seller/use-nuvemshop-integration.ts`

- [ ] **Step 1: Create the hook**

```typescript
/**
 * Hook for managing Nuvemshop integration state.
 * Handles: connection status, OAuth initiation, disconnect.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';

export interface NuvemshopIntegration {
  id: string;
  platform_store_id: string;
  platform_store_name: string;
  is_active: boolean;
  import_status: string;
  last_import_at: string | null;
}

export function useNuvemshopIntegration() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch integration status
  const { data: integration, isLoading, error } = useQuery({
    queryKey: ['nuvemshop-integration', user?.id],
    queryFn: async () => {
      // Get seller_id first
      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!seller) return null;

      const { data } = await supabase
        .from('seller_integrations')
        .select('id, platform_store_id, platform_store_name, is_active, import_status, last_import_at')
        .eq('seller_id', seller.id)
        .eq('platform', 'nuvemshop')
        .maybeSingle();

      return data as NuvemshopIntegration | null;
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  // Start OAuth flow
  const startOAuth = async () => {
    const { data, error } = await supabase.functions.invoke('nuvemshop-oauth-start', {
      body: {},
    });

    if (error || !data?.auth_url) {
      throw new Error(data?.error || 'Erro ao iniciar conexão com Nuvemshop');
    }

    window.location.href = data.auth_url;
  };

  // Disconnect
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      if (!integration) throw new Error('Nenhuma integração encontrada');

      const { error } = await supabase
        .from('seller_integrations')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', integration.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nuvemshop-integration'] });
    },
  });

  return {
    integration: integration?.is_active ? integration : null,
    isLoading,
    error,
    isConnected: !!integration?.is_active,
    startOAuth,
    disconnect: disconnectMutation.mutateAsync,
    isDisconnecting: disconnectMutation.isPending,
  };
}
```

- [ ] **Step 2: Build check**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/seller/use-nuvemshop-integration.ts
git commit -m "feat(nuvemshop): add useNuvemshopIntegration hook"
```

---

## Task 5: Integrations Page

**Files:**
- Create: `src/pages/seller/settings/IntegrationsPage.tsx`
- Create: `src/pages/seller/settings/IntegrationsPage.css`

- [ ] **Step 1: Create IntegrationsPage.css**

Styles for the integrations page: card layout, connected/disconnected states, brand colors (#e6a57e). Follow the pattern from `ShippingSettings.css`. Key classes:
- `.integrations-page` — page container
- `.integration-card` — card for each platform (Nuvemshop)
- `.integration-card__header` — logo + name + status badge
- `.integration-card__body` — info + actions
- `.integration-card__status--connected` / `--disconnected`
- `.integration-card__actions` — buttons container

- [ ] **Step 2: Create IntegrationsPage.tsx**

Page with Nuvemshop integration card showing:

**Disconnected state:**
- Nuvemshop logo (can use text "Nuvemshop" with icon)
- Description: "Conecte sua loja Nuvemshop e importe seus produtos em minutos"
- Button: "Conectar Nuvemshop" → calls `startOAuth()`

**Connected state:**
- Store name + badge "Conectado"
- Last import info (if any)
- Button: "Importar Produtos" (disabled for now — Plan 2)
- Button: "Desconectar" with confirmation modal

**Error state (from URL params):**
- Toast/alert showing error message from `?error=` query param

**Success state (from URL params):**
- Toast/alert showing "Nuvemshop conectada com sucesso!" from `?connected=true`

Read `?connected` and `?error` from `useSearchParams()` on mount.

Use `useNuvemshopIntegration()` hook for all state management.

All text in pt-BR.

- [ ] **Step 3: Build check**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/settings/IntegrationsPage.tsx src/pages/seller/settings/IntegrationsPage.css
git commit -m "feat(nuvemshop): add IntegrationsPage with connect/disconnect UI"
```

---

## Task 6: Route + Sidebar

**Files:**
- Modify: `src/app/routes/seller.routes.tsx`
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`

- [ ] **Step 1: Add route**

In `src/app/routes/seller.routes.tsx`, add lazy import:

```typescript
const IntegrationsPage = lazy(() =>
  import('@pages/seller/settings/IntegrationsPage').then(m => ({ default: m.IntegrationsPage }))
)
```

Add route in the settings section (near the ShippingSettings route):

```tsx
<Route path="/seller/integrations" element={<Suspense fallback={<PageFallback />}><IntegrationsPage /></Suspense>} />
```

- [ ] **Step 2: Add sidebar item**

In `src/components/layout/SellerSidebar/SellerSidebar.tsx`, add a menu item for "Integrações" in the "Minha loja" section, near the shipping settings item. Use icon `FiLink` or `FiShare2` from `react-icons/fi`.

```typescript
{
  id: 'integrations',
  label: 'Integrações',
  icon: FiLink,
  path: '/seller/integrations',
}
```

- [ ] **Step 3: Build check**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/seller.routes.tsx src/components/layout/SellerSidebar/SellerSidebar.tsx
git commit -m "feat(nuvemshop): add Integrations route and sidebar item"
```

---

## Task 7: Configuration + .env.example

**Files:**
- Modify: `.env.example`

- [ ] **Step 1: Add env vars**

```
# Nuvemshop Integration
# NUVEMSHOP_APP_ID=your_app_id
# NUVEMSHOP_CLIENT_SECRET=your_client_secret
```

- [ ] **Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: add Nuvemshop env vars to .env.example"
```

---

## Task 8: Final verification

- [ ] **Step 1: Build**

```bash
npm run build
```

- [ ] **Step 2: Tests**

```bash
npm run test
```

- [ ] **Step 3: Test Edge Functions**

Test `nuvemshop-oauth-start` with a valid seller auth token:
```bash
curl -X POST https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-oauth-start \
  -H "Authorization: Bearer <seller_jwt>" \
  -H "apikey: <anon_key>" \
  -H "Content-Type: application/json" \
  -d '{"redirect_uri":"https://www.modifybr.com.br"}'
```

Expected: `{ "auth_url": "https://www.tiendanube.com/apps/..." }`

Test `nuvemshop-oauth-start` without auth:
```bash
curl -X POST https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-oauth-start \
  -H "Content-Type: application/json"
```

Expected: 401 Unauthorized

- [ ] **Step 4: Manual test checklist**

1. Navigate to `/seller/integrations` → see disconnected card
2. Click "Conectar Nuvemshop" → redirected to Nuvemshop OAuth page
3. After authorization → redirected back with `?connected=true`, card shows connected state
4. Click "Desconectar" → confirmation → card returns to disconnected state
5. Sidebar shows "Integrações" menu item correctly
