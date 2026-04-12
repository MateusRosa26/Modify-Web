# Pontos de Deposito por Transportadora — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show nearby drop-off agencies per carrier on the shipping settings page, cached in the database so page loads are instant.

**Architecture:** Edge function `me-carrier-agencies` fetches agencies from ME API and writes to `seller_addresses.nearby_agencies` JSONB column. Called fire-and-forget on address save, with on-demand fallback on ShippingSettings if data is missing. Frontend reads from DB only.

**Tech Stack:** Supabase Edge Functions (Deno), React, React Query, Supabase JS client, Melhor Envio API.

**Spec:** `docs/superpowers/specs/2026-04-09-carrier-agencies-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `supabase/functions/me-carrier-agencies/index.ts` | Modify | Receive CEP, fetch agencies from ME API, write to `seller_addresses.nearby_agencies` |
| `src/hooks/seller/use-seller-personal-data.ts` | Modify | Fire-and-forget call to edge function after address save |
| `src/pages/seller/settings/ShippingSettings.tsx` | Modify | Read agencies from DB, fallback fetch if null, render accordion |
| `src/pages/seller/settings/ShippingSettings.module.css` | Already done | Styles for agencies section (already committed) |
| SQL (via Supabase dashboard) | Execute | `ALTER TABLE seller_addresses ADD COLUMN nearby_agencies JSONB DEFAULT NULL` |

---

### Task 1: Add `nearby_agencies` column to `seller_addresses`

**Files:**
- Execute SQL via Supabase dashboard

- [ ] **Step 1: Run the migration in the Supabase SQL editor**

```sql
ALTER TABLE seller_addresses
ADD COLUMN nearby_agencies JSONB DEFAULT NULL;
```

- [ ] **Step 2: Verify the column exists**

```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'seller_addresses' AND column_name = 'nearby_agencies';
```

Expected: 1 row with `nearby_agencies | jsonb`.

- [ ] **Step 3: Verify RLS still allows seller reads**

```sql
-- Check existing SELECT policies on seller_addresses
SELECT policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'seller_addresses' AND cmd = 'SELECT';
```

Expected: At least one policy that allows sellers to read their own rows. JSONB columns are covered by row-level policies automatically — no new policy needed.

---

### Task 2: Adapt edge function `me-carrier-agencies` to write to DB

**Files:**
- Modify: `supabase/functions/me-carrier-agencies/index.ts`

The current edge function fetches agencies and returns them to the frontend. We need to change it to:
1. Receive `{ postal_code }` in the body
2. Fetch agencies from ME API (keep existing parallel fetch logic)
3. Write results to `seller_addresses.nearby_agencies` instead of returning them
4. Remove `blocked_carriers` filtering (store all carriers, filter on frontend)

- [ ] **Step 1: Replace the request handler to accept postal_code input**

Replace the section from `Deno.serve(async (req) => {` through the seller_profile lookup and CEP resolution (lines 114-184) with:

```typescript
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const encryptionKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    const env = Deno.env.get("ME_ENV") || "sandbox";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!encryptionKey || !supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Server misconfigured" }, 500);
    }

    // 1. Autenticar vendedor
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Ler CEP do body
    const { postal_code } = await req.json() as { postal_code?: string };
    const originCep = (postal_code ?? "").replace(/\D/g, "");

    if (!originCep || originCep.length < 5) {
      return jsonResponse({ error: "postal_code invalido" }, 400);
    }

    // 3. Buscar seller_profile
    const { data: sellerProfile } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!sellerProfile) {
      return jsonResponse({ error: "Perfil de vendedor nao encontrado" }, 404);
    }
```

- [ ] **Step 2: Replace the carriers fetch logic to remove blocked_carriers filtering**

Replace the section that builds `enabledCarriers` and the `Promise.all` block (old lines 208-302) with:

```typescript
    // 4. Buscar token do Melhor Envio
    const { data: tokens, error: tokenError } = await supabaseAdmin.rpc(
      "get_decrypted_me_tokens",
      { p_key: encryptionKey },
    );

    const accessToken = (!tokenError && tokens?.length > 0)
      ? tokens[0]?.access_token
      : null;

    const baseUrl = env === "production"
      ? "https://melhorenvio.com.br"
      : "https://sandbox.melhorenvio.com.br";

    // 5. Buscar agencias de TODAS as transportadoras em paralelo
    const allCarriers = Object.entries(CARRIER_MAP);

    const carriersResult: Record<string, CarrierData> = {};

    await Promise.all(
      allCarriers.map(async ([key, info]) => {
        const mapsUrl = buildMapsSearchUrl(info.label, originCep);
        const entry: CarrierData = {
          agencies: [],
          fallback_url: info.searchUrl || mapsUrl,
          fallback_label: info.fallbackLabel,
          maps_search_url: mapsUrl,
        };

        if (info.companyId === null || !accessToken) {
          carriersResult[key] = entry;
          return;
        }

        try {
          const params = new URLSearchParams({
            postal_code: originCep,
            company: String(info.companyId),
          });

          const res = await fetch(
            `${baseUrl}/api/v2/me/shipment/agencies?${params.toString()}`,
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
                Accept: "application/json",
                "User-Agent": "Modify-Web/1.0 (contato@modifybr.com.br)",
              },
            },
          );

          if (!res.ok) {
            console.warn(`[me-carrier-agencies] ${info.label}: HTTP ${res.status}`);
            carriersResult[key] = entry;
            return;
          }

          const contentType = res.headers.get("content-type") ?? "";
          if (!contentType.includes("application/json")) {
            console.warn(`[me-carrier-agencies] ${info.label}: resposta nao-JSON`);
            carriersResult[key] = entry;
            return;
          }

          const raw = await res.json();
          let agencies: Record<string, unknown>[] = [];
          if (Array.isArray(raw)) {
            agencies = raw;
          } else if (raw?.data && Array.isArray(raw.data)) {
            agencies = raw.data;
          } else if (typeof raw === "object" && raw !== null) {
            agencies = Object.values(raw).filter(
              (v) => typeof v === "object" && v !== null,
            ) as Record<string, unknown>[];
          }

          agencies.sort((a, b) => {
            const cepA = extractCep(a);
            const cepB = extractCep(b);
            return cepDistance(originCep, cepA) - cepDistance(originCep, cepB);
          });

          entry.agencies = agencies.slice(0, 3).map(normalizeAgency);
          console.log(`[me-carrier-agencies] ${info.label}: ${agencies.length} total, ${entry.agencies.length} retornadas`);
        } catch (err) {
          console.warn(`[me-carrier-agencies] Erro ao buscar ${info.label}:`, err);
        }

        carriersResult[key] = entry;
      }),
    );
```

- [ ] **Step 3: Add the DB write and return**

Replace the old return block (old lines 304-316) with:

```typescript
    // 6. Gravar no banco
    const nearbyAgencies = {
      fetched_at: new Date().toISOString(),
      origin_cep: originCep,
      carriers: carriersResult,
    };

    const { data: updated, error: writeError } = await supabaseAdmin
      .from("seller_addresses")
      .update({ nearby_agencies: nearbyAgencies })
      .eq("seller_id", sellerProfile.id)
      .eq("is_default", true)
      .eq("is_active", true)
      .select("id");

    if (writeError) {
      console.error("[me-carrier-agencies] Erro ao gravar:", writeError);
      return jsonResponse({ error: "Erro ao salvar agencias" }, 500);
    }

    if (!updated || updated.length === 0) {
      console.warn("[me-carrier-agencies] Nenhuma seller_address encontrada para atualizar");
      return jsonResponse({ error: "Endereco nao encontrado. Cadastre seu endereco primeiro." }, 404);
    }

    console.log(`[me-carrier-agencies] Gravou agencias para seller ${sellerProfile.id}, CEP ${originCep}`);
    return jsonResponse({ success: true }, 200);

  } catch (error) {
    console.error("[me-carrier-agencies] Erro:", error);
    return jsonResponse({
      error: error instanceof Error ? error.message : "Erro interno",
    }, 500);
  }
});
```

- [ ] **Step 4: Update the interfaces — replace `CarrierResult` with `CarrierData`**

Remove the old `CarrierResult` interface and the `Agency`/`AgencyAddress` interfaces at the top. Replace with:

```typescript
interface NormalizedAgency {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

interface CarrierData {
  agencies: NormalizedAgency[];
  fallback_url: string;
  fallback_label: string;
  maps_search_url: string;
}
```

- [ ] **Step 5: Update `normalizeAgency` to return the flat shape**

Replace the existing `normalizeAgency` function with:

```typescript
function normalizeAgency(raw: Record<string, unknown>): NormalizedAgency {
  const addr = (raw.address as Record<string, unknown>) ?? {};
  return {
    name: String(raw.name ?? raw.company_name ?? "Agencia"),
    address: String(addr.address ?? addr.street ?? addr.street_address ?? ""),
    city: String(addr.city ?? ""),
    state: String(addr.state ?? addr.state_abbr ?? addr.province_code ?? ""),
    postal_code: String(addr.postal_code ?? addr.zip ?? "").replace(/\D/g, ""),
    phone: raw.phone ? String(raw.phone) : undefined,
  };
}
```

- [ ] **Step 6: Deploy via Supabase dashboard**

Deploy the updated `me-carrier-agencies` edge function via the Supabase dashboard. Copy/paste the full file content.

---

### Task 3: Fire-and-forget call after address save

**Files:**
- Modify: `src/hooks/seller/use-seller-personal-data.ts:334`

- [ ] **Step 1: Add fire-and-forget call after address save succeeds**

In `use-seller-personal-data.ts`, find the block that ends the address save (after the `seller_addresses` upsert, around line 333-334):

```typescript
        }
      }

      console.log("✅ Dados pessoais atualizados com sucesso");
      return true;
```

Replace with:

```typescript
        }

        // Fire-and-forget: buscar agencias proximas ao novo CEP
        // Nao bloqueia o save — roda em background
        if (postalCode) {
          supabase.functions.invoke('me-carrier-agencies', {
            body: { postal_code: postalCode },
          }).catch((err) => {
            console.warn("Erro ao buscar agencias (fire-and-forget):", err);
          });
        }
      }

      console.log("✅ Dados pessoais atualizados com sucesso");
      return true;
```

Note: the `.catch()` is essential — without it, an unhandled rejection could surface as a runtime warning. The `if (postalCode)` guard avoids calling the function when only non-address fields were updated.

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/seller/use-seller-personal-data.ts
git commit -m "feat(shipping): fire-and-forget agencies fetch on address save"
```

---

### Task 4: ShippingSettings reads agencies from DB

**Files:**
- Modify: `src/pages/seller/settings/ShippingSettings.tsx`

- [ ] **Step 1: Replace the agencies data source — remove edge function call, add DB query**

Replace the current imports and interfaces at the top of `ShippingSettings.tsx`:

```typescript
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useSellerPersonalData } from '@hooks/seller/use-seller-personal-data';
import { supabase } from '@lib/supabase';
import {
  FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck,
  FiMapPin, FiEdit2, FiChevronDown, FiChevronUp,
  FiExternalLink, FiNavigation, FiRefreshCw,
} from 'react-icons/fi';
import s from './ShippingSettings.module.css';

const CARRIERS = [
  { label: 'Correios', value: 'correios' },
  { label: 'Jadlog', value: 'jadlog' },
  { label: 'Loggi', value: 'loggi' },
  { label: 'Azul Cargo', value: 'azul cargo' },
  { label: 'LATAM Cargo', value: 'latam cargo' },
  { label: 'Sequoia', value: 'sequoia' },
  { label: 'J&T Express', value: 'j&t express' },
  { label: 'Buslog', value: 'buslog' },
  { label: 'TNT', value: 'tnt' },
  { label: 'Via Brasil', value: 'via brasil' },
] as const;

interface NormalizedAgency {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

interface CarrierData {
  agencies: NormalizedAgency[];
  fallback_url: string;
  fallback_label: string;
  maps_search_url: string;
}

interface NearbyAgencies {
  fetched_at: string;
  origin_cep: string;
  carriers: Record<string, CarrierData>;
}
```

- [ ] **Step 2: Replace the state/effects block for agencies**

Remove all the old agencies state (`carrierAgencies`, `agenciesLoading`, `agenciesError`, `fetchAgencies`, the `useEffect` that calls `fetchAgencies`). Replace with:

```typescript
  // Agencias do banco (cached)
  const {
    data: nearbyAgencies,
    isLoading: isLoadingAgencies,
    refetch: refetchAgencies,
  } = useQuery<NearbyAgencies | null>({
    queryKey: ['seller-nearby-agencies', sellerProfile?.id],
    queryFn: async () => {
      if (!sellerProfile?.id) return null;
      const { data, error } = await supabase
        .from('seller_addresses')
        .select('nearby_agencies')
        .eq('seller_id', sellerProfile.id)
        .eq('is_default', true)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      return (data?.nearby_agencies as NearbyAgencies) ?? null;
    },
    enabled: !!sellerProfile?.id,
    staleTime: 10 * 60 * 1000, // 10 min — data rarely changes
  });

  const [expandedCarrier, setExpandedCarrier] = useState<string | null>(null);
  const [isFetchingAgencies, setIsFetchingAgencies] = useState(false);
  const autoFetchAttemptedRef = useRef(false);

  // Detectar se o CEP mudou desde a ultima busca
  const currentCep = personalData?.address?.postal_code?.replace(/\D/g, '') ?? '';
  const isStale = nearbyAgencies != null && currentCep && nearbyAgencies.origin_cep !== currentCep;

  // Fallback: se nearby_agencies e null (ou stale) e tem endereco, busca sob demanda
  const fetchAgenciesOnDemand = useCallback(async () => {
    if (!personalData?.address?.postal_code) return;
    setIsFetchingAgencies(true);
    try {
      const cep = personalData.address.postal_code.replace(/\D/g, '');
      const { error } = await supabase.functions.invoke('me-carrier-agencies', {
        body: { postal_code: cep },
      });
      if (error) throw error;
      await refetchAgencies();
    } catch (err) {
      console.error('Erro ao buscar agencias sob demanda:', err);
    } finally {
      setIsFetchingAgencies(false);
    }
  }, [personalData?.address?.postal_code, refetchAgencies]);

  // Auto-fetch se nao tem dados (ou stale) e tem endereco — tenta uma unica vez
  useEffect(() => {
    if (
      !isLoadingAddress &&
      !isLoadingAgencies &&
      personalData?.address &&
      (nearbyAgencies === null || isStale) &&
      !isFetchingAgencies &&
      !autoFetchAttemptedRef.current
    ) {
      autoFetchAttemptedRef.current = true;
      fetchAgenciesOnDemand();
    }
  }, [isLoadingAddress, isLoadingAgencies, personalData?.address, nearbyAgencies, isStale, isFetchingAgencies, fetchAgenciesOnDemand]);

  const formatCep = (cep: string) =>
    cep.replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2');
```

- [ ] **Step 3: Replace the agencies section JSX**

Replace the entire `{/* Pontos de Deposito por Transportadora */}` block with:

```tsx
      {/* Pontos de Deposito por Transportadora */}
      {personalData?.address && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiNavigation className={s['pickup-icon']} />
              <h2>Pontos de Deposito</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Locais proximos ao seu endereco para despachar pacotes
              </span>
              {nearbyAgencies && (
                <button
                  className={s['pickup-edit-btn']}
                  onClick={fetchAgenciesOnDemand}
                  disabled={isFetchingAgencies}
                  title="Atualizar pontos de deposito"
                >
                  <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
                  Atualizar
                </button>
              )}
            </div>
          </div>

          {(isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
            <div className={s['agencies-loading']}>
              <div className="loading-spinner" />
              <span>Buscando pontos de deposito...</span>
            </div>
          )}

          {nearbyAgencies?.carriers && (
            <div className={s['agencies-list']}>
              {CARRIERS.map((carrier) => {
                const data = nearbyAgencies.carriers[carrier.value];
                if (!data) return null;
                const isExpanded = expandedCarrier === carrier.value;
                const isEnabled = !blocked.has(carrier.value);
                return (
                  <div
                    key={carrier.value}
                    className={`${s['agency-carrier']}${!isEnabled ? ` ${s['agency-carrier--disabled']}` : ''}`}
                  >
                    <button
                      className={s['agency-carrier-header']}
                      onClick={() => setExpandedCarrier(isExpanded ? null : carrier.value)}
                      type="button"
                    >
                      <div className={s['agency-carrier-info']}>
                        <span className={s['agency-carrier-name']}>{carrier.label}</span>
                        <span className={s['agency-carrier-count']}>
                          {data.agencies.length > 0
                            ? `${data.agencies.length} ponto${data.agencies.length > 1 ? 's' : ''} encontrado${data.agencies.length > 1 ? 's' : ''}`
                            : 'Sem pontos na API'}
                        </span>
                      </div>
                      {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                    </button>

                    {isExpanded && (
                      <div className={s['agency-carrier-body']}>
                        {data.agencies.length > 0 ? (
                          <ul className={s['agency-items']}>
                            {data.agencies.map((agency, idx) => (
                              <li key={idx} className={s['agency-item']}>
                                <span className={s['agency-name']}>{agency.name}</span>
                                <span className={s['agency-addr']}>
                                  {agency.address}
                                  {agency.city && ` — ${agency.city}`}
                                  {agency.state && `/${agency.state}`}
                                  {agency.postal_code && ` • CEP ${formatCep(agency.postal_code)}`}
                                </span>
                                {agency.phone && (
                                  <span className={s['agency-phone']}>{agency.phone}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className={s['agency-no-results']}>
                            Nenhum ponto encontrado via Melhor Envio para esta transportadora.
                          </p>
                        )}

                        <div className={s['agency-links']}>
                          <a
                            href={data.maps_search_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={s['agency-link']}
                          >
                            <FiMapPin /> Ver no Google Maps
                          </a>
                          <a
                            href={data.fallback_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={s['agency-link']}
                          >
                            <FiExternalLink /> {data.fallback_label}
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
```

- [ ] **Step 4: Clean up dead CSS and add new styles**

In `ShippingSettings.module.css`, remove the `.agencies-error` and `.agencies-error svg` rules (no longer used since error state is handled differently now).

Then add after `.agencies-hint`:

```css
.agencies-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.spinning {
  animation: spin 1s linear infinite;
}
```

And in the `@media (max-width: 768px)` block, add:

```css
  .agencies-header-actions {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
```

- [ ] **Step 5: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.tsx src/pages/seller/settings/ShippingSettings.module.css
git commit -m "feat(shipping): read agencies from DB, fallback fetch on demand"
```

---

### Task 5: Manual integration test

- [ ] **Step 1: Deploy edge function**

Deploy `me-carrier-agencies` via Supabase dashboard.

- [ ] **Step 2: Run the SQL migration**

Execute in Supabase SQL editor:
```sql
ALTER TABLE seller_addresses ADD COLUMN nearby_agencies JSONB DEFAULT NULL;
```

- [ ] **Step 3: Test the address save flow**

1. Log in as a seller
2. Go to Dados Pessoais, update the address (or save without changes)
3. Check browser console — should see the fire-and-forget call without errors
4. Check `seller_addresses` table — `nearby_agencies` should be populated with carrier data

- [ ] **Step 4: Test the ShippingSettings page**

1. Go to Configuracoes de Frete
2. Should see "Local de Coleta" with address
3. Should see "Pontos de Deposito" section with accordion per carrier
4. Expand each carrier — should show up to 3 agencies inline
5. Carriers without ME companyId (J&T, Buslog, TNT, Via Brasil) should show "Sem pontos na API" + fallback links
6. Links "Ver no Google Maps" and site da transportadora should work

- [ ] **Step 5: Test fallback flow (no cached data)**

1. Set `nearby_agencies` to NULL in the DB for the test seller
2. Open ShippingSettings
3. Should show loading, then fetch and populate automatically
4. Refresh page — should load instantly from cache

- [ ] **Step 6: Test refresh button**

1. Click "Atualizar" button in the agencies section header
2. Should show spinning icon
3. After completion, data should refresh

- [ ] **Step 7: Commit all remaining changes**

```bash
git add -A
git commit -m "feat(shipping): carrier agencies integration complete"
```
