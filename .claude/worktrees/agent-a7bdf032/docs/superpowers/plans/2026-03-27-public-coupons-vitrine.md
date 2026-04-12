# Vitrine de Cupons Públicos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exibir cupons públicos para compradores — cupons do vendedor primeiro, cupons da plataforma (MODIFY) depois — na página da loja (modal) e na página do produto (banner contextual), com ações de copiar código e aplicar.

**Architecture:** Um hook `usePublicCoupons` faz duas queries paralelas: (1) cupons públicos do vendedor e (2) cupons públicos da plataforma aplicáveis àquela loja (via `applicable_seller_ids`). Retorna ambos concatenados, seller first. Na StorePage, um botão "Cupons" à esquerda do "Seguir" abre um modal com a lista completa separada por origem. Na ProductDetailsPage, um banner compacto abaixo do preço mostra cupons aplicáveis àquele produto. RLS já permite leitura — não precisa de migration.

**Tech Stack:** React 19, TypeScript, CSS Modules, Supabase client, React Query, react-icons/fi

---

## File Structure

| Action | File | Responsabilidade |
|--------|------|-----------------|
| Create | `src/hooks/coupons/use-public-coupons.ts` | Hook que busca cupons públicos ativos (seller + plataforma) |
| Create | `src/components/coupons/StoreCouponsModal.tsx` | Modal com lista de cupons separada por origem |
| Create | `src/components/coupons/StoreCouponsModal.module.css` | Estilos do modal |
| Create | `src/components/coupons/CouponCard.tsx` | Card reutilizável de cupom (full + compact) |
| Create | `src/components/coupons/CouponCard.module.css` | Estilos do card |
| Create | `src/components/coupons/ProductCouponBanner.tsx` | Banner compacto colapsável na página do produto |
| Create | `src/components/coupons/ProductCouponBanner.css` | Estilos do banner (CSS puro — ProductDetailsPage usa CSS puro) |
| Modify | `src/pages/store/StorePage.tsx` | Adicionar botão "Cupons" + modal |
| Modify | `src/pages/store/StorePage.module.css` | Estilo do botão de cupons |
| Modify | `src/pages/product/ProductDetailsPage.tsx` | Adicionar banner de cupons abaixo do preço |
| Test   | `src/hooks/coupons/__tests__/use-public-coupons.test.ts` | Testes do hook |

---

## Task 1: Hook `usePublicCoupons`

**Files:**
- Create: `src/hooks/coupons/use-public-coupons.ts`
- Test: `src/hooks/coupons/__tests__/use-public-coupons.test.ts`

### Tipo exportado

```ts
export interface PublicCoupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  current_uses: number;
  max_uses: number | null;
  origin: 'seller' | 'platform';
}
```

O campo `origin` é derivado client-side a partir de `seller_id` (se presente = `'seller'`, se null = `'platform'`).

- [ ] **Step 1: Write the failing test**

```ts
// src/hooks/coupons/__tests__/use-public-coupons.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFrom = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePublicCoupons } from '../use-public-coupons';

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

// Helper to build a chainable mock for supabase query builder
function buildChain(resolvedValue: { data: unknown[]; error: null }) {
  const chain: Record<string, unknown> = {};
  const handler = () => new Proxy(chain, { get: (_, prop) => {
    if (prop === 'then') return resolvedValue.then?.bind(resolvedValue);
    return handler;
  }});
  // Make it thenable so await works
  const thenable = Object.assign(handler, {
    then: (resolve: (v: unknown) => void) => resolve(resolvedValue),
  });
  return thenable;
}

describe('usePublicCoupons', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns empty array when sellerId is null', () => {
    const { result } = renderHook(() => usePublicCoupons(null), { wrapper: createWrapper() });
    expect(result.current.coupons).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it('returns seller coupons before platform coupons', async () => {
    const sellerCoupons = [
      { id: 's1', code: 'LOJA10', discount_type: 'percentage', discount_value: 10, seller_id: 'seller-123', applicable_product_ids: null, valid_until: null, max_uses: null, current_uses: 0 },
    ];
    const platformCoupons = [
      { id: 'p1', code: 'MODIFY20', discount_type: 'percentage', discount_value: 20, seller_id: null, applicable_product_ids: null, applicable_seller_ids: null, valid_until: null, max_uses: null, current_uses: 0 },
    ];

    let callCount = 0;
    mockFrom.mockImplementation(() => {
      callCount++;
      const data = callCount === 1 ? sellerCoupons : platformCoupons;
      const chainProxy = new Proxy({}, {
        get() { return function() { return chainProxy; }; },
      });
      // Override the terminal method
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                order: () => Promise.resolve({ data, error: null }),
              }),
            }),
          }),
          is: () => ({
            eq: () => ({
              eq: () => ({
                order: () => Promise.resolve({ data, error: null }),
              }),
            }),
          }),
        }),
      };
    });

    const { result } = renderHook(() => usePublicCoupons('seller-123'), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.coupons[0].origin).toBe('seller');
    expect(result.current.coupons[1].origin).toBe('platform');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/hooks/coupons/__tests__/use-public-coupons.test.ts`
Expected: FAIL — module `../use-public-coupons` not found

- [ ] **Step 3: Write the hook**

```ts
// src/hooks/coupons/use-public-coupons.ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface PublicCoupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  current_uses: number;
  max_uses: number | null;
  origin: 'seller' | 'platform';
}

interface RawCouponRow {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  applicable_seller_ids?: string[] | null;
  current_uses: number;
  max_uses: number | null;
  seller_id: string | null;
}

const FIELDS = 'id,code,discount_type,discount_value,max_discount_amount,min_purchase_amount,valid_until,applicable_product_ids,current_uses,max_uses,seller_id';
const PLATFORM_FIELDS = FIELDS + ',applicable_seller_ids';

function isValid(c: RawCouponRow): boolean {
  if (c.valid_until && new Date(c.valid_until) < new Date()) return false;
  if (c.max_uses !== null && c.current_uses >= c.max_uses) return false;
  return true;
}

function matchesProduct(c: RawCouponRow, productId?: string): boolean {
  if (!productId) return true;
  if (!c.applicable_product_ids || c.applicable_product_ids.length === 0) return true;
  return c.applicable_product_ids.includes(productId);
}

function toPublicCoupon(c: RawCouponRow): PublicCoupon {
  return {
    id: c.id,
    code: c.code,
    discount_type: c.discount_type,
    discount_value: c.discount_value,
    max_discount_amount: c.max_discount_amount,
    min_purchase_amount: c.min_purchase_amount,
    valid_until: c.valid_until,
    applicable_product_ids: c.applicable_product_ids,
    current_uses: c.current_uses,
    max_uses: c.max_uses,
    origin: c.seller_id ? 'seller' : 'platform',
  };
}

export const usePublicCoupons = (sellerId: string | null, productId?: string) => {
  // Query 1: cupons do vendedor
  const { data: sellerCoupons = [], isLoading: isLoadingSeller } = useQuery<RawCouponRow[]>({
    queryKey: ['public-coupons-seller', sellerId],
    enabled: !!sellerId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select(FIELDS)
        .eq('seller_id', sellerId!)
        .eq('is_active', true)
        .eq('is_public', true)
        .order('discount_value', { ascending: false });
      if (error) throw error;
      return (data ?? []) as RawCouponRow[];
    },
  });

  // Query 2: cupons da plataforma (seller_id IS NULL, is_public, is_active)
  const { data: platformCoupons = [], isLoading: isLoadingPlatform } = useQuery<RawCouponRow[]>({
    queryKey: ['public-coupons-platform', sellerId],
    enabled: !!sellerId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select(PLATFORM_FIELDS)
        .is('seller_id', null)
        .eq('is_active', true)
        .eq('is_public', true)
        .order('discount_value', { ascending: false });
      if (error) throw error;
      return (data ?? []) as RawCouponRow[];
    },
  });

  const isLoading = isLoadingSeller || isLoadingPlatform;

  // Filtrar e combinar: seller first, platform second
  const filteredSeller = sellerCoupons
    .filter(c => isValid(c) && matchesProduct(c, productId))
    .map(toPublicCoupon);

  const filteredPlatform = platformCoupons
    .filter(c => {
      if (!isValid(c) || !matchesProduct(c, productId)) return false;
      // Filtrar por applicable_seller_ids se definido
      const sellerIds: string[] | null = c.applicable_seller_ids ?? null;
      if (sellerIds && sellerIds.length > 0 && sellerId) {
        return sellerIds.includes(sellerId);
      }
      return true;
    })
    .map(toPublicCoupon);

  const coupons = [...filteredSeller, ...filteredPlatform];

  return {
    coupons,
    sellerCoupons: filteredSeller,
    platformCoupons: filteredPlatform,
    isLoading,
    count: coupons.length,
  };
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/hooks/coupons/__tests__/use-public-coupons.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/coupons/use-public-coupons.ts src/hooks/coupons/__tests__/use-public-coupons.test.ts
git commit -m "feat(coupons): add usePublicCoupons hook — seller coupons first, platform second"
```

---

## Task 2: Componente `CouponCard`

**Files:**
- Create: `src/components/coupons/CouponCard.tsx`
- Create: `src/components/coupons/CouponCard.module.css`

- [ ] **Step 1: Create CouponCard component**

```tsx
// src/components/coupons/CouponCard.tsx
import React, { useState, useCallback } from 'react';
import { FiCopy, FiCheck, FiShoppingCart } from 'react-icons/fi';
import type { PublicCoupon } from '@hooks/coupons/use-public-coupons';
import { formatCurrency } from '@utils/formatters';
import s from './CouponCard.module.css';

interface CouponCardProps {
  coupon: PublicCoupon;
  onApply?: (code: string) => void;
  compact?: boolean;
}

function formatDiscount(coupon: PublicCoupon): string {
  if (coupon.discount_type === 'percentage') {
    const pct = `${coupon.discount_value}% OFF`;
    if (coupon.max_discount_amount) {
      return `${pct} (max ${formatCurrency(coupon.max_discount_amount)})`;
    }
    return pct;
  }
  return `${formatCurrency(coupon.discount_value)} OFF`;
}

function formatValidity(validUntil: string | null): string | null {
  if (!validUntil) return null;
  const date = new Date(validUntil);
  return `Válido até ${date.toLocaleDateString('pt-BR')}`;
}

function formatMinPurchase(min: number | null): string | null {
  if (!min || min <= 0) return null;
  return `Compra mín. ${formatCurrency(min)}`;
}

export const CouponCard: React.FC<CouponCardProps> = ({ coupon, onApply, compact = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silencioso
    }
  }, [coupon.code]);

  const discount = formatDiscount(coupon);
  const validity = formatValidity(coupon.valid_until);
  const minPurchase = formatMinPurchase(coupon.min_purchase_amount);

  if (compact) {
    return (
      <div className={s.cardCompact}>
        <div className={s.compactLeft}>
          <span className={s.discountBadge}>{discount}</span>
          <span className={s.codeText}>{coupon.code}</span>
          {minPurchase && <span className={s.conditionText}>{minPurchase}</span>}
        </div>
        <div className={s.compactActions}>
          <button className={s.btnCopy} onClick={handleCopy} title="Copiar código">
            {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
          </button>
          {onApply && (
            <button className={s.btnApply} onClick={() => onApply(coupon.code)} title="Aplicar cupom">
              <FiShoppingCart size={14} />
              <span>Aplicar</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={s.card}>
      <div className={s.discountSection}>
        <span className={s.discountValue}>{discount}</span>
      </div>
      <div className={s.infoSection}>
        <div className={s.codeRow}>
          <code className={s.code}>{coupon.code}</code>
          <button className={s.btnCopy} onClick={handleCopy} title="Copiar código">
            {copied ? <><FiCheck size={14} /> Copiado</> : <><FiCopy size={14} /> Copiar</>}
          </button>
        </div>
        <div className={s.conditions}>
          {minPurchase && <span className={s.condition}>{minPurchase}</span>}
          {validity && <span className={s.condition}>{validity}</span>}
        </div>
      </div>
      {onApply && (
        <button className={s.btnApplyFull} onClick={() => onApply(coupon.code)}>
          <FiShoppingCart size={16} />
          Aplicar no carrinho
        </button>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Create CouponCard styles**

```css
/* src/components/coupons/CouponCard.module.css */

/* ── Card (modal version) ─────────────────────────── */
.card {
  border: 1.5px dashed #e6a57e;
  border-radius: 10px;
  padding: 1rem;
  background: #fdf8f4;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.discountSection {
  display: flex;
  align-items: center;
}

.discountValue {
  font-size: 1.125rem;
  font-weight: 700;
  color: #b45309;
}

.infoSection {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.codeRow {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.code {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 0.25rem 0.625rem;
  font-family: monospace;
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
  letter-spacing: 0.05em;
}

.btnCopy {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  background: none;
  border: none;
  color: #6b7280;
  font-size: 0.8125rem;
  cursor: pointer;
  padding: 0.25rem 0.375rem;
  border-radius: 4px;
  transition: color 0.15s, background 0.15s;
}

.btnCopy:hover {
  color: #e6a57e;
  background: rgba(230, 165, 126, 0.08);
}

.conditions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem 0.75rem;
}

.condition {
  font-size: 0.75rem;
  color: #6b7280;
}

.btnApplyFull {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  width: 100%;
  padding: 0.5rem;
  border: 1.5px solid #e6a57e;
  border-radius: 8px;
  background: #fff;
  color: #b45309;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.btnApplyFull:hover {
  background: #e6a57e;
  color: #fff;
}

/* ── Compact Card (product page version) ──────────── */
.cardCompact {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border: 1px dashed #e6a57e;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  background: #fdf8f4;
}

.compactLeft {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  min-width: 0;
}

.discountBadge {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #b45309;
  white-space: nowrap;
}

.codeText {
  font-family: monospace;
  font-size: 0.75rem;
  font-weight: 600;
  color: #374151;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  padding: 0.125rem 0.375rem;
  letter-spacing: 0.03em;
}

.conditionText {
  font-size: 0.6875rem;
  color: #9ca3af;
  white-space: nowrap;
}

.compactActions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-shrink: 0;
}

.btnApply {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid #e6a57e;
  border-radius: 6px;
  background: #fff;
  color: #b45309;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  white-space: nowrap;
}

.btnApply:hover {
  background: #e6a57e;
  color: #fff;
}

/* ── Responsive ───────────────────────────────────── */
@media (max-width: 480px) {
  .card { padding: 0.75rem; }
  .discountValue { font-size: 1rem; }
  .btnApplyFull { font-size: 0.75rem; padding: 0.4375rem; }

  .cardCompact {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }
  .compactActions {
    width: 100%;
    justify-content: flex-end;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/coupons/CouponCard.tsx src/components/coupons/CouponCard.module.css
git commit -m "feat(coupons): add CouponCard component with copy and apply actions"
```

---

## Task 3: Componente `StoreCouponsModal`

**Files:**
- Create: `src/components/coupons/StoreCouponsModal.tsx`
- Create: `src/components/coupons/StoreCouponsModal.module.css`

- [ ] **Step 1: Create the modal component**

O modal exibe duas seções: "Cupons da loja" (seller) e "Cupons Modify" (platform), separadas visualmente por um heading sutil. Se uma seção estiver vazia, não aparece.

```tsx
// src/components/coupons/StoreCouponsModal.tsx
import React, { useEffect, useCallback } from 'react';
import { FiX } from 'react-icons/fi';
import { CouponCard } from './CouponCard';
import type { PublicCoupon } from '@hooks/coupons/use-public-coupons';
import s from './StoreCouponsModal.module.css';

interface StoreCouponsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sellerCoupons: PublicCoupon[];
  platformCoupons: PublicCoupon[];
  storeName: string;
  onApply?: (code: string) => void;
}

export const StoreCouponsModal: React.FC<StoreCouponsModalProps> = ({
  isOpen,
  onClose,
  sellerCoupons,
  platformCoupons,
  storeName,
  onApply,
}) => {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const totalCoupons = sellerCoupons.length + platformCoupons.length;

  return (
    <div className={s.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-label={`Cupons de ${storeName}`}>
      <div className={s.modal} onClick={e => e.stopPropagation()}>
        <div className={s.header}>
          <h2 className={s.title}>Cupons disponíveis</h2>
          <button className={s.closeBtn} onClick={onClose} aria-label="Fechar">
            <FiX size={20} />
          </button>
        </div>
        <div className={s.body}>
          {totalCoupons === 0 ? (
            <p className={s.empty}>Nenhum cupom disponível no momento.</p>
          ) : (
            <>
              {sellerCoupons.length > 0 && (
                <div className={s.section}>
                  <h3 className={s.sectionTitle}>Cupons de {storeName}</h3>
                  <div className={s.list}>
                    {sellerCoupons.map(coupon => (
                      <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} />
                    ))}
                  </div>
                </div>
              )}
              {platformCoupons.length > 0 && (
                <div className={s.section}>
                  <h3 className={s.sectionTitle}>Cupons Modify</h3>
                  <div className={s.list}>
                    {platformCoupons.map(coupon => (
                      <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Create the modal styles**

```css
/* src/components/coupons/StoreCouponsModal.module.css */

.overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  animation: fadeIn 0.15s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.modal {
  background: #fff;
  border-radius: 14px;
  width: 100%;
  max-width: 480px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  animation: slideUp 0.2s ease-out;
}

@keyframes slideUp {
  from { transform: translateY(24px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #f3f4f6;
}

.title {
  font-size: 1.125rem;
  font-weight: 700;
  color: #1f2937;
  margin: 0;
}

.closeBtn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: #f3f4f6;
  border-radius: 8px;
  color: #6b7280;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.closeBtn:hover {
  background: #e5e7eb;
  color: #1f2937;
}

.body {
  padding: 1rem 1.5rem 1.5rem;
  overflow-y: auto;
}

.section {
  margin-bottom: 1.25rem;
}

.section:last-child {
  margin-bottom: 0;
}

.sectionTitle {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #9ca3af;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin: 0 0 0.625rem;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.empty {
  text-align: center;
  color: #9ca3af;
  font-size: 0.875rem;
  padding: 2rem 0;
}

/* ── Mobile ───────────────────────────────────────── */
@media (max-width: 640px) {
  .overlay {
    align-items: flex-end;
    padding: 0;
  }
  .modal {
    max-width: 100%;
    max-height: 85vh;
    border-radius: 14px 14px 0 0;
    animation: slideUpMobile 0.25s ease-out;
  }
  @keyframes slideUpMobile {
    from { transform: translateY(100%); }
    to { transform: translateY(0); }
  }
  .header { padding: 1rem 1.25rem; }
  .body { padding: 0.75rem 1.25rem 1.25rem; }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/coupons/StoreCouponsModal.tsx src/components/coupons/StoreCouponsModal.module.css
git commit -m "feat(coupons): add StoreCouponsModal with seller/platform sections"
```

---

## Task 4: Integrar botão "Cupons" na StorePage

**Files:**
- Modify: `src/pages/store/StorePage.tsx` — imports, state, botão de ação, modal render
- Modify: `src/pages/store/StorePage.module.css` — estilo do botão

- [ ] **Step 1: Add imports and state to StorePage**

No topo do arquivo `src/pages/store/StorePage.tsx`, adicionar imports:

```tsx
import { usePublicCoupons } from '@hooks/coupons/use-public-coupons';
import { StoreCouponsModal } from '@components/coupons/StoreCouponsModal';
```

Dentro do componente `StorePage`, após `const [shareCopied, setShareCopied] = useState(false);` (linha ~157), adicionar:

```tsx
const [isCouponsModalOpen, setIsCouponsModalOpen] = useState(false);
```

Após `const { sections, isLoading: isLoadingSections } = usePublicStoreSections(store?.id || null);` (linha ~164), adicionar:

```tsx
const { sellerCoupons: storeSellerCoupons, platformCoupons: storePlatformCoupons, count: couponsCount } = usePublicCoupons(store?.id ?? null);
```

- [ ] **Step 2: Add the coupon button before "Seguir"**

Localizar o bloco `store-info-actions-btns` (linha ~475). Inserir o botão de cupons antes do botão "Seguir":

```tsx
<div className={s['store-info-actions-btns']}>
  {couponsCount > 0 && (
    <button
      className={`${s['store-action-btn']} ${s['store-action-btn--coupons']}`}
      onClick={() => setIsCouponsModalOpen(true)}
      aria-label={`Ver ${couponsCount} cupons disponíveis`}
    >
      Cupons
      <span className={s['coupons-badge']}>{couponsCount}</span>
    </button>
  )}
  {/* botão Seguir existente continua aqui */}
```

- [ ] **Step 3: Render the modal**

No final do JSX (antes do `</>` que fecha o fragment, depois do `StoreReviewsModal`), adicionar:

```tsx
<StoreCouponsModal
  isOpen={isCouponsModalOpen}
  onClose={() => setIsCouponsModalOpen(false)}
  sellerCoupons={storeSellerCoupons}
  platformCoupons={storePlatformCoupons}
  storeName={displayName}
/>
```

- [ ] **Step 4: Add CSS for the coupons button**

No `StorePage.module.css`, após `.store-action-btn--share:hover` (linha ~744):

```css
.store-action-btn--coupons {
  background: transparent;
  color: #b45309;
  border-color: #e6a57e;
  display: flex;
  align-items: center;
  gap: 0.375rem;
}
.store-action-btn--coupons:hover { background: #fdf4ef; }

.coupons-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: #e6a57e;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1;
  padding: 0 4px;
}
```

No media query `max-width: 360px` existente:

```css
.store-action-btn--coupons span.coupons-badge {
  min-width: 16px;
  height: 16px;
  font-size: 0.625rem;
}
```

- [ ] **Step 5: Verify visually**

Run: `npm run dev`
Verificar:
1. Botão "Cupons (N)" aparece à esquerda do "Seguir" com badge
2. Modal abre com seção "Cupons de [Loja]" no topo e "Cupons Modify" abaixo
3. Copiar e fechar modal funcionam
4. Mobile: bottom sheet

- [ ] **Step 6: Commit**

```bash
git add src/pages/store/StorePage.tsx src/pages/store/StorePage.module.css
git commit -m "feat(coupons): add Cupons button + modal to StorePage"
```

---

## Task 5: Componente `ProductCouponBanner`

**Files:**
- Create: `src/components/coupons/ProductCouponBanner.tsx`
- Create: `src/components/coupons/ProductCouponBanner.css`

- [ ] **Step 1: Create the banner component**

```tsx
// src/components/coupons/ProductCouponBanner.tsx
import React, { useState, useCallback } from 'react';
import { FiTag, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { CouponCard } from './CouponCard';
import { usePublicCoupons } from '@hooks/coupons/use-public-coupons';
import './ProductCouponBanner.css';

interface ProductCouponBannerProps {
  sellerId: string;
  productId: string;
  onApply?: (code: string) => void;
}

export const ProductCouponBanner: React.FC<ProductCouponBannerProps> = ({
  sellerId,
  productId,
  onApply,
}) => {
  const { coupons } = usePublicCoupons(sellerId, productId);
  const [expanded, setExpanded] = useState(false);

  const toggle = useCallback(() => setExpanded(prev => !prev), []);

  if (coupons.length === 0) return null;

  return (
    <div className="product-coupons-banner">
      <button
        className="product-coupons-toggle"
        onClick={toggle}
        aria-expanded={expanded}
      >
        <FiTag size={14} className="product-coupons-icon" />
        <span className="product-coupons-summary">
          {coupons.length === 1
            ? '1 cupom disponível para este produto'
            : `${coupons.length} cupons disponíveis para este produto`}
        </span>
        {expanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
      </button>
      {expanded && (
        <div className="product-coupons-list">
          {coupons.map(coupon => (
            <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} compact />
          ))}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Create the banner styles**

```css
/* src/components/coupons/ProductCouponBanner.css */

.product-coupons-banner {
  margin-top: 0.75rem;
  border-radius: 10px;
  overflow: hidden;
}

.product-coupons-toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 1px solid #fde8d8;
  border-radius: 10px;
  background: #fdf8f4;
  cursor: pointer;
  transition: background 0.15s;
  color: #92400e;
  font-size: 0.8125rem;
  font-weight: 500;
}

.product-coupons-toggle:hover {
  background: #fdf0e6;
}

.product-coupons-icon {
  flex-shrink: 0;
  color: #e6a57e;
}

.product-coupons-summary {
  flex: 1;
  text-align: left;
}

.product-coupons-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem 0 0;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/coupons/ProductCouponBanner.tsx src/components/coupons/ProductCouponBanner.css
git commit -m "feat(coupons): add ProductCouponBanner collapsible component"
```

---

## Task 6: Integrar `ProductCouponBanner` na ProductDetailsPage

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx` — import + render

- [ ] **Step 1: Add import**

No bloco de imports do `ProductDetailsPage.tsx`:

```tsx
import { ProductCouponBanner } from '@components/coupons/ProductCouponBanner';
```

- [ ] **Step 2: Insert the banner after the pricing/discount block**

Localizar o final de `</div> {/* product-title-section */}` (linha ~805) e antes de `<div className="product-meta">` (linha ~807). Inserir entre eles:

```tsx
{product.seller_id && (
  <ProductCouponBanner
    sellerId={product.seller_id}
    productId={product.id}
  />
)}
```

Nota: `onApply` não é passado aqui — na página do produto o comprador ainda não está no checkout, então só o botão "Copiar" aparece nos cards compactos.

- [ ] **Step 3: Verify visually**

Run: `npm run dev`
Verificar:
1. Banner aparece abaixo do preço com "X cupons disponíveis para este produto"
2. Cupons do vendedor aparecem primeiro, da plataforma depois
3. Cupons com `applicable_product_ids` não incluindo esse produto NÃO aparecem
4. Cupons sem restrição (null) APARECEM
5. Clique expande, copiar funciona

- [ ] **Step 4: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx
git commit -m "feat(coupons): show public coupon banner on product page"
```

---

## Task 7: Lint + Build + Testes finais

**Files:** Nenhum novo — verificação do projeto inteiro.

- [ ] **Step 1: Run linter**

Run: `npm run lint`
Expected: 0 errors

- [ ] **Step 2: Run all tests**

Run: `npm run test`
Expected: Todos passando

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: Build sem erros de TypeScript

- [ ] **Step 4: Commit de ajustes (se necessário)**

```bash
git add -A
git commit -m "fix(coupons): lint and type fixes"
```

---

## Resumo da experiência final

| Local | O que aparece | Ordem | Interação |
|-------|--------------|-------|-----------|
| **StorePage** | Botão "Cupons (N)" + modal | Seller first, platform second — separados por heading | Copiar + Aplicar no carrinho |
| **ProductDetailsPage** | Banner colapsável abaixo do preço | Seller first, platform second (lista unificada) | Copiar |
| **Checkout** | Input manual (sem mudanças) | — | Beneficiado pela visibilidade |
