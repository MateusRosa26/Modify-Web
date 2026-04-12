# Seller Shipping Preferences — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow sellers to block specific shipping carriers so those carriers are excluded from buyer checkout quotes.

**Architecture:** New `blocked_carriers text[]` column on `seller_profiles`. The `me-shipping-quote` edge function filters ME API results against this array before returning cheapest/fastest. New `/seller/shipping-settings` page with carrier toggles.

**Tech Stack:** Supabase (migration + edge function), React 19, TypeScript, TanStack Query, Tailwind CSS.

**Spec:** `docs/superpowers/specs/2026-03-18-seller-shipping-preferences-design.md`

---

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260318000001_seller_blocked_carriers.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- Adiciona coluna blocked_carriers em seller_profiles
-- Array vazio = aceita todas as transportadoras (comportamento atual)
ALTER TABLE seller_profiles
ADD COLUMN IF NOT EXISTS blocked_carriers text[] DEFAULT '{}';

-- Comentário para documentação
COMMENT ON COLUMN seller_profiles.blocked_carriers IS
  'Nomes de transportadoras bloqueadas pelo vendedor (lowercase). Ex: {"jadlog","loggi"}. Vazio = aceita todas.';
```

- [ ] **Step 2: Apply migration via MCP**

Use `mcp__supabase__apply_migration` with name `seller_blocked_carriers` and the SQL above.

- [ ] **Step 3: Verify column exists**

Run via `mcp__supabase__execute_sql`:
```sql
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'seller_profiles' AND column_name = 'blocked_carriers';
```
Expected: one row with `data_type = 'ARRAY'`, `column_default = '{}'::text[]`.

- [ ] **Step 4: Verify RLS allows seller update**

Run via `mcp__supabase__execute_sql`:
```sql
SELECT polname, polcmd, qual, with_check
FROM pg_policies
WHERE tablename = 'seller_profiles' AND polcmd = 'u';
```
Verify the UPDATE policy doesn't restrict by column. If it uses a column whitelist, add `blocked_carriers` to the policy in the migration.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260318000001_seller_blocked_carriers.sql
git commit -m "feat(db): add blocked_carriers column to seller_profiles"
```

---

### Task 2: TypeScript Interface Update

**Files:**
- Modify: `src/hooks/seller/use-seller-profile.ts`

- [ ] **Step 1: Add `blocked_carriers` to `SellerProfile` interface**

In `src/hooks/seller/use-seller-profile.ts`, add to the `SellerProfile` interface (after line 23 `is_accepting_orders: boolean;`):

```typescript
  blocked_carriers: string[];
```

- [ ] **Step 2: Add `blocked_carriers` to `UpdateSellerProfileData` interface**

In the same file, add to `UpdateSellerProfileData` (after line 37 `specializations?: string[];`):

```typescript
  blocked_carriers?: string[];
```

- [ ] **Step 3: Add `blocked_carriers` to updateData builder**

In the `updateSellerProfile` mutation (around line 143, after the `specializations` line), add:

```typescript
      if (updates.blocked_carriers !== undefined) updateData.blocked_carriers = updates.blocked_carriers;
```

- [ ] **Step 4: Run type check**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/seller/use-seller-profile.ts
git commit -m "feat(types): add blocked_carriers to SellerProfile interfaces"
```

---

### Task 3: Edge Function — Filter Blocked Carriers

**Files:**
- Modify: `supabase/functions/me-shipping-quote/index.ts`

- [ ] **Step 1: Add blocked_carriers query after seller_id extraction**

After line ~183 (`const seller_id = sellerIds[0];` and its console.log), add:

```typescript
    // Buscar transportadoras bloqueadas pelo vendedor
    let blockedCarriers: string[] = [];
    try {
      const { data: sellerPrefs } = await supabaseAdmin
        .from('seller_profiles')
        .select('blocked_carriers')
        .eq('id', seller_id)
        .single();
      if (sellerPrefs?.blocked_carriers && Array.isArray(sellerPrefs.blocked_carriers)) {
        blockedCarriers = sellerPrefs.blocked_carriers;
      }
    } catch (err) {
      console.warn('⚠️ Erro ao buscar blocked_carriers (ignorando):', err);
    }
    if (blockedCarriers.length > 0) {
      console.log('🚫 Transportadoras bloqueadas pelo vendedor:', blockedCarriers);
    }
```

- [ ] **Step 2: Add carrier filter after ME API response processing**

After the `withTotalPrice` mapping (around line 367, after `const withTotalPrice = meData.map(...)`) and before the `validServices` filter, add carrier filtering:

```typescript
    // Filtrar transportadoras bloqueadas pelo vendedor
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

- [ ] **Step 3: Update validServices to use filtered array**

Change the existing line:
```typescript
    const validServices = withTotalPrice.filter((s) => (Number(s._totalPrice) || 0) > 0);
```
To:
```typescript
    const validServices = afterCarrierFilter.filter((s) => (Number(s._totalPrice) || 0) > 0);
```

- [ ] **Step 4: Deploy edge function via MCP**

Use `mcp__supabase__deploy_edge_function` to deploy the updated `me-shipping-quote`. Set `verify_jwt: false` (this function is public for visitor quote calculation).

- [ ] **Step 5: Test with blocked carrier**

Via `mcp__supabase__execute_sql`, temporarily set a test seller's blocked_carriers:
```sql
UPDATE seller_profiles SET blocked_carriers = '{"jadlog"}' WHERE id = '<test_seller_id>';
```
Then test a shipping quote via the app. Verify Jadlog services are excluded.
Reset after testing:
```sql
UPDATE seller_profiles SET blocked_carriers = '{}' WHERE id = '<test_seller_id>';
```

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/me-shipping-quote/index.ts
git commit -m "feat(shipping): filter blocked carriers in me-shipping-quote"
```

---

### Task 4: Shipping Settings Page

**Files:**
- Create: `src/pages/seller/settings/ShippingSettings.tsx`
- Create: `src/pages/seller/settings/ShippingSettings.css`

- [ ] **Step 1: Create ShippingSettings.css**

Create `src/pages/seller/settings/ShippingSettings.css`:

```css
.shipping-settings {
  max-width: 720px;
  margin: 0 auto;
  padding: 1.5rem;
}

.shipping-settings__title {
  font-size: 1.5rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
}

.shipping-settings__subtitle {
  color: var(--text-secondary, #6b7280);
  margin-bottom: 1.5rem;
}

.shipping-settings__warning {
  background: #fef3c7;
  border-left: 4px solid #f59e0b;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  margin-bottom: 1.5rem;
  font-size: 0.875rem;
  color: #92400e;
}

.shipping-settings__list {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--border-color, #e5e7eb);
  border-radius: 8px;
  overflow: hidden;
}

.carrier-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--border-color, #e5e7eb);
}

.carrier-row:last-child {
  border-bottom: none;
}

.carrier-row__name {
  font-weight: 500;
}

.carrier-row__toggle {
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  transition: background 0.2s;
  padding: 0;
}

.carrier-row__toggle--on {
  background: #10b981;
}

.carrier-row__toggle--off {
  background: #d1d5db;
}

.carrier-row__toggle--disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.carrier-row__toggle-knob {
  position: absolute;
  top: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: white;
  transition: left 0.2s;
}

.carrier-row__toggle--on .carrier-row__toggle-knob {
  left: 22px;
}

.carrier-row__toggle--off .carrier-row__toggle-knob {
  left: 2px;
}

.shipping-settings__actions {
  margin-top: 1.5rem;
  display: flex;
  gap: 0.75rem;
}

.shipping-settings__msg {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  font-size: 0.875rem;
}

.shipping-settings__msg--success {
  background: #d1fae5;
  color: #065f46;
}

.shipping-settings__msg--error {
  background: #fee2e2;
  color: #991b1b;
}
```

- [ ] **Step 2: Create ShippingSettings.tsx**

Create `src/pages/seller/settings/ShippingSettings.tsx`:

```tsx
import React, { useState, useEffect } from 'react';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import './ShippingSettings.css';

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

export const ShippingSettings: React.FC = () => {
  const { sellerProfile, isLoading, updateSellerProfileAsync, isUpdating } = useSellerProfile();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sincronizar estado local com dados do perfil
  useEffect(() => {
    if (sellerProfile?.blocked_carriers) {
      setBlocked(new Set(sellerProfile.blocked_carriers));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.length - blocked.size;

  const handleToggle = (carrierValue: string) => {
    setBlocked(prev => {
      const next = new Set(prev);
      if (next.has(carrierValue)) {
        next.delete(carrierValue);
      } else {
        // Impedir bloqueio se é a última habilitada (usar prev.size, não closure)
        const currentEnabled = CARRIERS.length - prev.size;
        if (currentEnabled <= 1) return prev;
        next.add(carrierValue);
      }
      return next;
    });
    setMessage(null);
  };

  const handleSave = async () => {
    try {
      await updateSellerProfileAsync({ blocked_carriers: Array.from(blocked) });
      setMessage({ type: 'success', text: 'Preferências de frete salvas com sucesso!' });
    } catch {
      setMessage({ type: 'error', text: 'Erro ao salvar preferências. Tente novamente.' });
    }
  };

  if (isLoading) {
    return <div className="shipping-settings"><p>Carregando...</p></div>;
  }

  return (
    <div className="shipping-settings">
      <h1 className="shipping-settings__title">Configurações de Frete</h1>
      <p className="shipping-settings__subtitle">
        Escolha quais transportadoras você aceita para envio dos seus pedidos.
      </p>

      <div className="shipping-settings__warning">
        Se você bloquear muitas transportadoras, alguns compradores podem não ter opção de frete disponível para o endereço deles.
      </div>

      <div className="shipping-settings__list">
        {CARRIERS.map(carrier => {
          const isEnabled = !blocked.has(carrier.value);
          const isLastEnabled = isEnabled && enabledCount <= 1;
          return (
            <div key={carrier.value} className="carrier-row">
              <span className="carrier-row__name">{carrier.label}</span>
              <button
                type="button"
                className={`carrier-row__toggle carrier-row__toggle--${isEnabled ? 'on' : 'off'}${isLastEnabled ? ' carrier-row__toggle--disabled' : ''}`}
                onClick={() => handleToggle(carrier.value)}
                disabled={isLastEnabled}
                title={isLastEnabled ? 'É necessário manter ao menos uma transportadora habilitada' : ''}
              >
                <span className="carrier-row__toggle-knob" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="shipping-settings__actions">
        <button
          className="btn-primary"
          onClick={handleSave}
          disabled={isUpdating}
        >
          {isUpdating ? 'Salvando...' : 'Salvar Preferências'}
        </button>
      </div>

      {message && (
        <div className={`shipping-settings__msg shipping-settings__msg--${message.type}`}>
          {message.text}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 3: Run type check**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.tsx src/pages/seller/settings/ShippingSettings.css
git commit -m "feat(ui): add ShippingSettings page with carrier toggles"
```

---

### Task 5: Route, Sidebar, and Route Constants

**Files:**
- Modify: `src/app/routes/seller.routes.tsx`
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`
- Modify: `src/constants/routes.ts`

- [ ] **Step 1: Add lazy import in seller.routes.tsx**

After the `CouponsManagement` lazy import (line 52), add:

```typescript
const ShippingSettings = lazy(() =>
  import('@pages/seller/settings/ShippingSettings').then(m => ({ default: m.ShippingSettings }))
)
```

- [ ] **Step 2: Add route to both route blocks**

In `src/constants/routes.ts`, after line 40 (`SELLER_COUPONS`), add:
```typescript
  SELLER_SHIPPING_SETTINGS: '/seller/shipping-settings',
```

In `SellerRoutes` (after line 84 store-settings), add:
```typescript
    {sellerRoute('/seller/shipping-settings', ShippingSettings)}
```

In `sellerRoutes` (after line 109 store-settings), add the same:
```typescript
    {sellerRoute('/seller/shipping-settings', ShippingSettings)}
```

- [ ] **Step 3: Add sidebar link in SellerSidebar.tsx**

In `src/components/layout/SellerSidebar/SellerSidebar.tsx`, add `FiTruck` to the existing `react-icons/fi` import. Do NOT replace the entire import — just add `FiTruck` at the end of the destructured list (after `FiTag`):
```typescript
  FiTag,
  FiTruck
} from 'react-icons/fi';
```

Then in the `menuSections` array, in the "Minha loja" section, after the `store-settings` item, add:
```typescript
      { id: 'shipping-settings', label: 'Configurações de Frete', icon: <FiTruck size={20} />, path: '/seller/shipping-settings' },
```

- [ ] **Step 4: Run type check and dev server**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/app/routes/seller.routes.tsx src/components/layout/SellerSidebar/SellerSidebar.tsx src/constants/routes.ts
git commit -m "feat(nav): add shipping-settings route and sidebar link"
```

---

### Task 6: Manual Integration Test

- [ ] **Step 1: Start dev server**

```bash
npm run dev
```

- [ ] **Step 2: Test seller flow**

1. Login as a seller
2. Navigate to `/seller/shipping-settings`
3. Verify all 10 carriers show as enabled (green toggles)
4. Disable "Jadlog" → toggle turns gray
5. Try to disable all remaining 9 → last one should be impossible (disabled button)
6. Click "Salvar Preferências" → success message
7. Refresh page → Jadlog should still be disabled (persisted)

- [ ] **Step 3: Test buyer flow**

1. Add a product from the seller above to cart
2. Go to checkout, select address
3. Verify Jadlog services do NOT appear in shipping options
4. If only Jadlog was available for that route → should show "Nenhuma opção de frete disponível"

- [ ] **Step 4: Re-enable all carriers**

Go back to seller shipping settings, re-enable Jadlog, save. Verify buyer checkout shows Jadlog again.
