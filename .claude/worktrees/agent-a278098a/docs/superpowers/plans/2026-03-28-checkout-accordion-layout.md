# Checkout Accordion Layout — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refatorar o checkout de 2-step para pagina unica accordion com visual neutro/clean, preservando toda a logica de pagamento existente.

**Architecture:** O accordion e gerenciado por um hook `useCheckoutAccordion` que controla qual secao esta ativa e quais estao completas. Cada secao (endereco, frete, pagamento) e renderizada pelo componente `CheckoutAccordionSection` que lida com expand/collapse e header states. O resumo do pedido vira sidebar sticky no desktop e colapsavel no mobile. Os componentes de pagamento (`CheckoutPaymentStepV2`, `CardBrandIcon`, `InstallmentSelector`, `PixResultInline`, etc.) sao reutilizados sem alteracao na logica — apenas o layout externo muda.

**Tech Stack:** React 19, TypeScript, CSS Modules (checkout page) + plain CSS (payment components), react-icons/fi

**Spec:** `docs/superpowers/specs/2026-03-28-checkout-layout-redesign-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/hooks/checkout/useCheckoutAccordion.ts` | Create | State machine: qual secao ativa, quais completas, pre-selecao de endereco |
| `src/components/checkout/CheckoutAccordionSection.tsx` | Create | Secao individual: header (numero/check/titulo/resumo/"Alterar"), expand/collapse |
| `src/components/checkout/CheckoutAccordionSection.module.css` | Create | Estilos do accordion section |
| `src/components/checkout/CheckoutSummaryPanel.tsx` | Create | Resumo do pedido: itens compactos, totais, cupom inline, parcela 3x. Sidebar desktop / colapsavel mobile |
| `src/components/checkout/CheckoutSummaryPanel.module.css` | Create | Estilos do resumo |
| `src/components/checkout/CheckoutDeliveryDate.tsx` | Create | Utilitario: converte `estimatedDays` em "Chega entre X e Y de mes" |
| `src/pages/checkout/CheckoutPageV2.tsx` | Rewrite | Layout accordion: troca 2-step por accordion pagina unica |
| `src/pages/checkout/CheckoutPage.module.css` | Modify | Grid atualizado, cores neutras, remove step-content |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Modify | Remove botao "Voltar", ajusta para funcionar como conteudo de accordion section |
| `src/components/checkout/CheckoutPaymentStepV2.css` | Modify | Remove `.ct-payment__navigation .btn-secondary`, ajusta spacing |
| `src/pages/dev/CheckoutPreviewPage.tsx` | Modify | Atualizar preview para refletir novo layout |
| `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` | Modify | Atualizar mocks se necessario |

**Componentes preservados intactos (zero alteracao):**
- `useTransparentPayment.ts`, `useCreateOrder.ts`, `usePixCountdown.ts`
- `CardBrandIcon.tsx`, `InstallmentSelector.tsx`, `PixResultInline.tsx`
- `CheckoutTrustBadges.tsx`, `MobileStickyTotal.tsx`, `ThreeDsChallengeModal.tsx`
- `CheckoutAddressSection.tsx`, `CheckoutShippingSection.tsx`, `CheckoutCouponSection.tsx`
- Todas as Edge Functions

**Componentes que deixam de ser usados na rota principal (podem ser deletados depois):**
- `CheckoutStepIndicator.tsx` — substituido pelo accordion
- `CheckoutReviewStep.tsx` — desmembrado nas secoes do accordion
- `CheckoutOrderReview.tsx` — substituido por itens compactos no summary
- `CheckoutOrderSummary.tsx` — substituido por `CheckoutSummaryPanel`

---

## Task 1: Create `useCheckoutAccordion` hook

**Files:**
- Create: `src/hooks/checkout/useCheckoutAccordion.ts`

- [ ] **Step 1: Create the hook**

```typescript
// src/hooks/checkout/useCheckoutAccordion.ts
import { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useCheckoutContext } from '@contexts/CheckoutContext';

export type AccordionSectionId = 'address' | 'shipping' | 'payment';
export type SectionState = 'pending' | 'active' | 'complete';

export interface AccordionSection {
  id: AccordionSectionId;
  state: SectionState;
  summary: string | null;
}

export interface UseCheckoutAccordionReturn {
  sections: AccordionSection[];
  activeSection: AccordionSectionId;
  completeSection: (id: AccordionSectionId, summary: string) => void;
  reopenSection: (id: AccordionSectionId) => void;
  getSectionState: (id: AccordionSectionId) => SectionState;
  getSummary: (id: AccordionSectionId) => string | null;
  allRequiredComplete: boolean;
}

export function useCheckoutAccordion(): UseCheckoutAccordionReturn {
  const { user } = useAuthSupabase();
  const { state: checkoutState } = useCheckoutContext();

  const [activeSection, setActiveSection] = useState<AccordionSectionId>('address');
  const [completed, setCompleted] = useState<Map<AccordionSectionId, string>>(new Map());

  // Pre-select primary address for returning users
  const { data: primaryAddress } = useQuery({
    queryKey: ['primary-address', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_addresses')
        .select('id, street, number, complement, city, state, zip_code, label')
        .eq('user_id', user!.id)
        .eq('is_primary', true)
        .maybeSingle();
      return data;
    },
    staleTime: Infinity,
    enabled: !!user?.id,
  });

  // If user has a primary address and nothing is selected yet, pre-complete address section
  useEffect(() => {
    if (primaryAddress && !checkoutState.selectedAddressId && !completed.has('address')) {
      // Don't auto-complete — just set address as active (it's already the default)
      // The CheckoutAddressSection will show it pre-selected
    }
  }, [primaryAddress, checkoutState.selectedAddressId, completed]);

  const completeSection = useCallback((id: AccordionSectionId, summary: string) => {
    setCompleted(prev => {
      const next = new Map(prev);
      next.set(id, summary);
      return next;
    });
    // Auto-advance to next section
    if (id === 'address') setActiveSection('shipping');
    else if (id === 'shipping') setActiveSection('payment');
  }, []);

  const reopenSection = useCallback((id: AccordionSectionId) => {
    setActiveSection(id);
    // Remove completion for this section and all below
    setCompleted(prev => {
      const next = new Map(prev);
      if (id === 'address') {
        next.delete('address');
        next.delete('shipping');
      } else if (id === 'shipping') {
        next.delete('shipping');
      }
      return next;
    });
  }, []);

  const getSectionState = useCallback((id: AccordionSectionId): SectionState => {
    if (completed.has(id)) return 'complete';
    if (activeSection === id) return 'active';
    return 'pending';
  }, [completed, activeSection]);

  const getSummary = useCallback((id: AccordionSectionId): string | null => {
    return completed.get(id) ?? null;
  }, [completed]);

  const allRequiredComplete = completed.has('address') && completed.has('shipping') && activeSection === 'payment';

  const sections: AccordionSection[] = [
    { id: 'address', state: getSectionState('address'), summary: getSummary('address') },
    { id: 'shipping', state: getSectionState('shipping'), summary: getSummary('shipping') },
    { id: 'payment', state: getSectionState('payment'), summary: getSummary('payment') },
  ];

  return {
    sections,
    activeSection,
    completeSection,
    reopenSection,
    getSectionState,
    getSummary,
    allRequiredComplete,
  };
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/checkout/useCheckoutAccordion.ts
git commit -m "feat: useCheckoutAccordion hook for accordion state management"
```

---

## Task 2: Create `CheckoutAccordionSection` component

**Files:**
- Create: `src/components/checkout/CheckoutAccordionSection.tsx`
- Create: `src/components/checkout/CheckoutAccordionSection.module.css`

- [ ] **Step 1: Create the component**

```tsx
// src/components/checkout/CheckoutAccordionSection.tsx
import React, { useRef, useEffect } from 'react';
import { FiCheck } from 'react-icons/fi';
import type { SectionState } from '@hooks/checkout/useCheckoutAccordion';
import s from './CheckoutAccordionSection.module.css';

interface CheckoutAccordionSectionProps {
  number: number;
  title: string;
  state: SectionState;
  summary?: string | null;
  onReopen: () => void;
  children: React.ReactNode;
}

export const CheckoutAccordionSection: React.FC<CheckoutAccordionSectionProps> = ({
  number,
  title,
  state,
  summary,
  onReopen,
  children,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);

  // Focus first interactive element when section becomes active
  useEffect(() => {
    if (state === 'active' && contentRef.current) {
      const firstInput = contentRef.current.querySelector<HTMLElement>(
        'input, select, button[type="button"], textarea'
      );
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 350); // after animation
      }
    }
  }, [state]);

  return (
    <div
      className={`${s.section} ${s[`section--${state}`]}`}
      role="region"
      aria-labelledby={`accordion-header-${number}`}
    >
      {/* Header */}
      <button
        id={`accordion-header-${number}`}
        className={s.header}
        onClick={() => { if (state === 'complete') onReopen(); }}
        disabled={state === 'pending'}
        aria-expanded={state === 'active'}
        type="button"
      >
        {/* Number / Checkmark */}
        <span className={`${s.badge} ${s[`badge--${state}`]}`}>
          {state === 'complete' ? <FiCheck size={16} /> : number}
        </span>

        {/* Title + Summary */}
        <div className={s.titleWrap}>
          <span className={s.title}>{title}</span>
          {state === 'complete' && summary && (
            <p className={s.summary}>{summary}</p>
          )}
        </div>

        {/* Alterar link */}
        {state === 'complete' && (
          <span className={s.alterarLink}>Alterar</span>
        )}
      </button>

      {/* Content */}
      {state === 'active' && (
        <div className={s.content} ref={contentRef}>
          {children}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Create the CSS module**

```css
/* src/components/checkout/CheckoutAccordionSection.module.css */

.section {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;
}

.section--active {
  border-color: #d1d5db;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.section--pending {
  opacity: 0.5;
  pointer-events: none;
}

/* Header */
.header {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
}

.header:disabled {
  cursor: default;
}

/* Number badge */
.badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.badge--active {
  background: #2B2B2B;
  color: #fff;
}

.badge--complete {
  background: #10B981;
  color: #fff;
}

.badge--pending {
  background: #f3f4f6;
  color: #9ca3af;
}

/* Title */
.titleWrap {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 15px;
  font-weight: 600;
  color: #171717;
}

.summary {
  margin: 2px 0 0;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Alterar link */
.alterarLink {
  font-size: 13px;
  font-weight: 500;
  color: #E6A57E;
  white-space: nowrap;
  flex-shrink: 0;
}

/* Content */
.content {
  padding: 0 20px 20px;
  border-top: 1px solid #f3f4f6;
}

/* Responsive */
@media (max-width: 768px) {
  .header {
    padding: 14px 16px;
  }

  .content {
    padding: 0 16px 16px;
  }

  .badge {
    width: 28px;
    height: 28px;
    font-size: 13px;
  }

  .title {
    font-size: 14px;
  }

  .summary {
    font-size: 12px;
  }
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/checkout/CheckoutAccordionSection.tsx src/components/checkout/CheckoutAccordionSection.module.css
git commit -m "feat: CheckoutAccordionSection component with expand/collapse states"
```

---

## Task 3: Create `CheckoutDeliveryDate` utility

**Files:**
- Create: `src/components/checkout/CheckoutDeliveryDate.tsx`

- [ ] **Step 1: Create the utility component**

The Melhor Envio returns `delivery_time` as a single number (max days). We estimate min as `delivery_time - 2` (minimum 1).

```tsx
// src/components/checkout/CheckoutDeliveryDate.tsx

/**
 * Converts estimatedDays (from Melhor Envio delivery_time) into a human-readable
 * delivery date range in pt-BR: "Chega entre 1 e 4 de abril"
 */
export function formatDeliveryDate(estimatedDays: number | null | undefined): string {
  if (!estimatedDays || estimatedDays <= 0) return '';

  const maxDate = new Date(Date.now() + estimatedDays * 24 * 60 * 60 * 1000);
  const minDays = Math.max(1, estimatedDays - 2);
  const minDate = new Date(Date.now() + minDays * 24 * 60 * 60 * 1000);

  const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

  if (minDays === estimatedDays) {
    return `Chega em ${fmt(maxDate)}`;
  }

  // If same month, simplify: "entre 1 e 4 de abril"
  if (minDate.getMonth() === maxDate.getMonth()) {
    const minDay = minDate.getDate();
    return `Chega entre ${minDay} e ${fmt(maxDate)}`;
  }

  // Different months: "entre 28 de marco e 2 de abril"
  return `Chega entre ${fmt(minDate)} e ${fmt(maxDate)}`;
}

/**
 * Builds a one-line shipping summary for the collapsed accordion section.
 * Example: "PAC · Chega entre 1 e 4 de abril · R$ 18,90"
 */
export function formatShippingSummary(
  name: string | null,
  estimatedDays: number | null | undefined,
  cost: number,
): string {
  const parts: string[] = [];
  if (name) parts.push(name);

  const dateStr = formatDeliveryDate(estimatedDays);
  if (dateStr) parts.push(dateStr);

  if (cost === 0) {
    parts.push('Gratis');
  } else {
    parts.push(`R$ ${cost.toFixed(2).replace('.', ',')}`);
  }

  return parts.join(' · ');
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/checkout/CheckoutDeliveryDate.tsx
git commit -m "feat: delivery date formatter — converts days to pt-BR date range"
```

---

## Task 4: Create `CheckoutSummaryPanel` component

**Files:**
- Create: `src/components/checkout/CheckoutSummaryPanel.tsx`
- Create: `src/components/checkout/CheckoutSummaryPanel.module.css`

- [ ] **Step 1: Create the component**

This component replaces `CheckoutOrderSummary` + `CheckoutOrderReview`. It shows compact read-only items, totals, coupon inline, and 3x installment line. It works as sidebar (desktop) and collapsible (mobile).

```tsx
// src/components/checkout/CheckoutSummaryPanel.tsx
import React, { useState } from 'react';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useValidateCoupon } from '@hooks/checkout/useValidateCoupon';
import { PENDING_COUPON_KEY } from '@components/coupons/CouponCard';
import { formatCurrency } from '@utils/formatters';
import { ROUTES } from '@constants/routes';
import s from './CheckoutSummaryPanel.module.css';

interface CheckoutSummaryPanelProps {
  mode: 'sidebar' | 'collapsible';
}

export const CheckoutSummaryPanel: React.FC<CheckoutSummaryPanelProps> = ({ mode }) => {
  const { checkoutItems: items, checkoutTotalPrice: subtotal } = useCart();
  const { state, applyCoupon, removeCoupon } = useCheckoutContext();
  const { validateCoupon } = useValidateCoupon();
  const total = subtotal + state.shippingCost - state.discountAmount;

  const [isOpen, setIsOpen] = useState(false);
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Auto-apply pending coupon from CouponCard
  const [hasAutoApplied, setHasAutoApplied] = useState(false);
  React.useEffect(() => {
    if (state.couponCode || hasAutoApplied) return;
    try {
      const pending = localStorage.getItem(PENDING_COUPON_KEY);
      if (pending) {
        localStorage.removeItem(PENDING_COUPON_KEY);
        setHasAutoApplied(true);
        handleCouponApply(pending);
      }
    } catch { /* localStorage blocked */ }
  }, [state.couponCode, hasAutoApplied]);

  const handleCouponApply = async (code?: string) => {
    const codeToApply = (code || couponCode).trim().toUpperCase();
    if (!codeToApply) {
      setCouponError('Insira um codigo de cupom');
      return;
    }
    setCouponLoading(true);
    setCouponError(null);
    try {
      const result = await validateCoupon(codeToApply, items);
      applyCoupon(codeToApply, result.discountAmount, result.subsidyType);
      setCouponCode('');
      setShowCouponInput(false);
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Erro ao aplicar cupom');
    } finally {
      setCouponLoading(false);
    }
  };

  const content = (
    <div className={s.content}>
      {/* Items */}
      <div className={s.items}>
        {items.map(item => (
          <div key={item.id} className={s.item}>
            <img
              src={item.image}
              alt={item.name}
              className={s.itemImage}
              loading="lazy"
            />
            <div className={s.itemInfo}>
              <p className={s.itemName}>{item.name}</p>
              <p className={s.itemDetails}>
                Tam {item.size} · {item.color.name} · Qty {item.quantity}
              </p>
            </div>
            <span className={s.itemPrice}>{formatCurrency(item.price * item.quantity)}</span>
          </div>
        ))}
      </div>

      {/* Edit cart link */}
      <a href={ROUTES.HOME} className={s.editCart}>Editar carrinho</a>

      {/* Totals */}
      <div className={s.totals}>
        <div className={s.totalRow}>
          <span>Subtotal ({items.reduce((sum, i) => sum + i.quantity, 0)} itens)</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>
        {state.selectedShippingId && (
          <div className={s.totalRow}>
            <span>Frete</span>
            <span className={state.shippingCost === 0 ? s.freeShipping : ''}>
              {state.shippingCost === 0 ? 'Gratis' : formatCurrency(state.shippingCost)}
            </span>
          </div>
        )}
        {state.discountAmount > 0 && (
          <div className={`${s.totalRow} ${s.discount}`}>
            <span>Desconto ({state.couponCode})</span>
            <span>-{formatCurrency(state.discountAmount)}</span>
          </div>
        )}
      </div>

      {/* Coupon */}
      <div className={s.couponArea}>
        {state.couponCode ? (
          <div className={s.couponApplied}>
            <span className={s.couponCode}>{state.couponCode}</span>
            <button className={s.couponRemove} onClick={removeCoupon} type="button">Remover</button>
          </div>
        ) : !showCouponInput ? (
          <button className={s.couponTrigger} onClick={() => setShowCouponInput(true)} type="button">
            Tem cupom de desconto?
          </button>
        ) : (
          <div className={s.couponForm}>
            <input
              className={s.couponInput}
              placeholder="Codigo"
              value={couponCode}
              onChange={e => { setCouponCode(e.target.value); setCouponError(null); }}
              onKeyDown={e => { if (e.key === 'Enter') handleCouponApply(); }}
              disabled={couponLoading}
            />
            <button
              className={s.couponApplyBtn}
              onClick={() => handleCouponApply()}
              disabled={couponLoading || !couponCode.trim()}
              type="button"
            >
              {couponLoading ? '...' : 'Aplicar'}
            </button>
          </div>
        )}
        {couponError && <p className={s.couponError}>{couponError}</p>}
      </div>

      {/* Total */}
      <div className={s.totalFinal}>
        <span className={s.totalLabel}>Total</span>
        <div>
          <span className={s.totalValue}>{formatCurrency(total)}</span>
          <p className={s.installmentHint}>ou 3x de {formatCurrency(total / 3)}</p>
        </div>
      </div>
    </div>
  );

  // Sidebar mode (desktop)
  if (mode === 'sidebar') {
    return (
      <div className={s.sidebar}>
        <h3 className={s.sidebarTitle}>Resumo do Pedido</h3>
        {content}
      </div>
    );
  }

  // Collapsible mode (mobile)
  return (
    <div className={s.collapsible}>
      <button
        className={s.collapsibleTrigger}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        type="button"
      >
        <span className={s.collapsibleLabel}>
          Ver resumo do pedido {isOpen ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
        </span>
        <span className={s.collapsibleTotal}>{formatCurrency(total)}</span>
      </button>
      {isOpen && content}
    </div>
  );
};
```

- [ ] **Step 2: Create the CSS module**

```css
/* src/components/checkout/CheckoutSummaryPanel.module.css */

/* Sidebar (desktop) */
.sidebar {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  position: sticky;
  top: 24px;
}

.sidebarTitle {
  font-size: 16px;
  font-weight: 600;
  padding: 16px 20px;
  margin: 0;
  border-bottom: 1px solid #f3f4f6;
  color: #171717;
}

/* Collapsible (mobile) */
.collapsible {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.collapsibleTrigger {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-family: inherit;
}

.collapsibleLabel {
  font-size: 14px;
  font-weight: 500;
  color: #4a5568;
  display: flex;
  align-items: center;
  gap: 6px;
}

.collapsibleTotal {
  font-size: 16px;
  font-weight: 700;
  color: #171717;
}

/* Shared content */
.content {
  padding: 16px 20px;
}

/* Items */
.items {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 12px;
}

.item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.itemImage {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
  background: #f3f4f6;
}

.itemInfo {
  flex: 1;
  min-width: 0;
}

.itemName {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: #171717;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.itemDetails {
  margin: 2px 0 0;
  font-size: 11px;
  color: #9ca3af;
}

.itemPrice {
  font-size: 13px;
  font-weight: 600;
  color: #171717;
  white-space: nowrap;
  flex-shrink: 0;
}

/* Edit cart */
.editCart {
  display: block;
  font-size: 12px;
  color: #E6A57E;
  text-decoration: none;
  margin-bottom: 16px;
}

.editCart:hover {
  text-decoration: underline;
}

/* Totals */
.totals {
  border-top: 1px solid #e5e7eb;
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.totalRow {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #6b7280;
}

.freeShipping {
  color: #10B981;
  font-weight: 600;
}

.discount {
  color: #10B981;
  font-weight: 500;
}

/* Coupon */
.couponArea {
  margin-top: 12px;
}

.couponTrigger {
  background: none;
  border: none;
  font-size: 13px;
  color: #E6A57E;
  cursor: pointer;
  padding: 0;
  font-weight: 500;
  font-family: inherit;
}

.couponTrigger:hover {
  text-decoration: underline;
}

.couponForm {
  display: flex;
  gap: 8px;
}

.couponInput {
  flex: 1;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px;
  outline: none;
  font-family: inherit;
}

.couponInput:focus {
  border-color: #E6A57E;
}

.couponApplyBtn {
  background: #2B2B2B;
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}

.couponApplyBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.couponApplied {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f0fdf4;
  border-radius: 6px;
  padding: 8px 12px;
}

.couponCode {
  font-size: 13px;
  font-weight: 600;
  color: #166534;
}

.couponRemove {
  background: none;
  border: none;
  font-size: 12px;
  color: #ef4444;
  cursor: pointer;
  font-family: inherit;
}

.couponError {
  font-size: 12px;
  color: #ef4444;
  margin: 4px 0 0;
}

/* Total final */
.totalFinal {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 2px solid #e5e7eb;
}

.totalLabel {
  font-size: 15px;
  font-weight: 600;
  color: #171717;
}

.totalValue {
  font-size: 20px;
  font-weight: 700;
  color: #171717;
  display: block;
  text-align: right;
}

.installmentHint {
  margin: 4px 0 0;
  font-size: 12px;
  color: #6b7280;
  text-align: right;
}

/* Responsive */
@media (max-width: 768px) {
  .content {
    padding: 14px 16px;
  }

  .totalValue {
    font-size: 18px;
  }
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/checkout/CheckoutSummaryPanel.tsx src/components/checkout/CheckoutSummaryPanel.module.css
git commit -m "feat: CheckoutSummaryPanel — compact items, inline coupon, installment hint"
```

---

## Task 5: Modify `CheckoutPaymentStepV2` — remove back button

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Remove "Voltar" button and adjust navigation**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Remove `previousStep` from the `useCheckout()` destructure (may cause unused import — remove `useCheckout` import if nothing else uses it).

2. Replace the navigation section. Find:
```tsx
{/* Navegacao */}
<div className="ct-payment__navigation">
  <button className="btn-secondary" onClick={previousStep} disabled={isLoading}>
    Voltar
  </button>
  <button
    className="btn-primary btn-payment"
    ...
```

Replace with a single CTA button (no "Voltar"):
```tsx
{/* CTA */}
<button
  className="btn-primary btn-payment ct-payment__cta"
  disabled={isLoading || !canPay}
  onClick={activeTab === 'credit_card' ? handleCardPayment : handlePixPayment}
>
  {isLoading ? (
    <><span className="spinner" /> {loadingMessage}</>
  ) : (
    <>Finalizar Compra · {formatCurrency(total)}</>
  )}
</button>
```

3. Check if `useCheckout` is still used. If only `previousStep` was used from it, remove the import entirely.

- [ ] **Step 2: Update CSS — replace navigation styles with CTA**

In `src/components/checkout/CheckoutPaymentStepV2.css`:

Replace the `.ct-payment__navigation` block and its children with:

```css
/* ── CTA Button ── */
.ct-payment__cta {
  width: 100%;
  padding: 1rem;
  background: #2B2B2B;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 1.0625rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.ct-payment__cta:hover:not(:disabled) {
  background: #1F1F1F;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.ct-payment__cta:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}
```

Remove the old `.ct-payment__navigation` rules (the block with `.btn-secondary`, `.btn-primary` inside navigation).

Also remove the responsive overrides for navigation in the `@media (max-width: 768px)` and `@media (max-width: 480px)` blocks.

- [ ] **Step 3: Verify build + tests**

Run: `npx tsc --noEmit && npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`
Expected: No type errors. Tests may need button name regex update — the button text changed from "Pagar com Cartao" to "Finalizar Compra". Update the test's button query if needed.

- [ ] **Step 4: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "refactor: replace back+pay buttons with single CTA in payment step"
```

---

## Task 6: Rewrite `CheckoutPageV2` with accordion layout

**Files:**
- Modify: `src/pages/checkout/CheckoutPageV2.tsx`
- Modify: `src/pages/checkout/CheckoutPage.module.css`

- [ ] **Step 1: Rewrite the page component**

This is the biggest change. The page goes from 2-step to accordion. It wires together:
- `useCheckoutAccordion` for state management
- `CheckoutAccordionSection` for each section shell
- `CheckoutAddressSection` inside section 1
- `CheckoutShippingSection` inside section 2
- `CheckoutPaymentStepV2` inside section 3
- `CheckoutSummaryPanel` as sidebar (desktop) and collapsible (mobile)
- `MobileStickyTotal` at the bottom

The full component code should:

1. Import `useCheckoutAccordion`, `CheckoutAccordionSection`, `CheckoutSummaryPanel`, `CheckoutAddressSection`, `CheckoutShippingSection`, `CheckoutPaymentStepV2`, `MobileStickyTotal`, `formatShippingSummary`, `formatDeliveryDate`
2. Remove imports: `CheckoutStepIndicator`, `CheckoutReviewStep`, `CheckoutOrderSummary`, `useCheckout`
3. The accordion auto-advances via `completeSection` callbacks
4. Address section: when user selects address, build summary string and call `completeSection('address', summary)`
5. Shipping section: when user selects shipping, build summary with `formatShippingSummary` and call `completeSection('shipping', summary)`
6. Payment section: renders `CheckoutPaymentStepV2` as-is (it handles its own CTA)
7. Desktop: grid `1fr 380px`, sidebar with `<CheckoutSummaryPanel mode="sidebar" />`
8. Mobile (<=1024px): single column, `<CheckoutSummaryPanel mode="collapsible" />` at top
9. Keep all existing auth checks, seller check, analytics, SEO, etc.

Note: `CheckoutAddressSection` and `CheckoutShippingSection` currently communicate via `CheckoutContext` (setAddress, setShipping). When the user selects, the context updates. We need to detect when address/shipping are set and auto-complete the accordion section. Use `useEffect` watching `checkoutState.selectedAddressId` and `checkoutState.selectedShippingId`.

For the address summary, we need to fetch the address details. The `CheckoutAddressSection` already has the address data internally — we can watch the context state change and query the address.

- [ ] **Step 2: Update CSS module**

Update `src/pages/checkout/CheckoutPage.module.css`:

1. Keep: `.checkout-page`, `.checkout-container`, `.checkout-header`, `.checkout-title`, `.btn-cancel-checkout`, `.checkout-loading`
2. Update `.checkout-content` grid: keep `1fr 400px` but rename sidebar column width
3. Add `.checkout-accordion` for the main column (flex column, gap 12px)
4. Remove: `.checkout-step-content`, `.checkout-navigation`, `.checkout-nav-buttons`, `.btn-cancel`
5. Update colors: change any blue (#3b82f6) to dark (#2B2B2B) or peach (#E6A57E)
6. Ensure responsive rules at 1024px switch to single column with sidebar order -1 (collapsible appears at top)

- [ ] **Step 3: Verify build + tests**

Run: `npx tsc --noEmit && npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`
Expected: No errors, tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/pages/checkout/CheckoutPageV2.tsx src/pages/checkout/CheckoutPage.module.css
git commit -m "feat: rewrite checkout as single-page accordion layout"
```

---

## Task 7: Update `CheckoutShippingSection` — delivery dates

**Files:**
- Modify: `src/components/checkout/CheckoutShippingSection.tsx`

- [ ] **Step 1: Update shipping options to show delivery date range**

In `CheckoutShippingSection.tsx`, find where `option.estimatedDays` is displayed (currently shows "Entrega em até X dias úteis"). Replace with the formatted delivery date:

1. Import `formatDeliveryDate` from `./CheckoutDeliveryDate`
2. Replace the delivery time display:

```tsx
// BEFORE
Entrega em até {option.estimatedDays} dias úteis

// AFTER
{formatDeliveryDate(option.estimatedDays)}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/checkout/CheckoutShippingSection.tsx
git commit -m "feat: show delivery date range instead of day count in shipping options"
```

---

## Task 8: Update preview page and final cleanup

**Files:**
- Modify: `src/pages/dev/CheckoutPreviewPage.tsx`
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

- [ ] **Step 1: Update preview to reflect accordion layout**

The preview page (`CheckoutPreviewPage.tsx`) should show the new payment form layout (without "Voltar" button, with the new CTA). Since this is a mockup page with static data, just update:

1. Remove the "Voltar" button from the form preview
2. Change the CTA button text to "Finalizar Compra · R$ XXX"
3. Style the CTA with dark background (#2B2B2B)

- [ ] **Step 2: Update 3DS test if needed**

If the test queries for a button by text "Pagar com Cart" or similar, update to match "Finalizar Compra". Check the test file and adjust the button matcher.

- [ ] **Step 3: Run all tests**

Run: `npx tsc --noEmit && npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`
Expected: No errors, 4/4 tests pass.

- [ ] **Step 4: Production build**

Run: `npx vite build`
Expected: Build succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/pages/dev/CheckoutPreviewPage.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "chore: update preview page and tests for accordion checkout layout"
```

---

## Summary

| Task | Description | Files | Impact |
|------|-------------|-------|--------|
| 1 | Accordion state hook | 1 new | Foundation |
| 2 | Accordion section component | 2 new | UI building block |
| 3 | Delivery date formatter | 1 new | UX improvement |
| 4 | Summary panel (sidebar + mobile) | 2 new | Core layout change |
| 5 | Remove back button from payment | 2 modified | Prep for accordion |
| 6 | Rewrite page with accordion | 2 modified | **Main layout change** |
| 7 | Delivery dates in shipping | 1 modified | UX improvement |
| 8 | Update preview + tests | 2 modified | Cleanup |

**Total: 8 tasks, 6 new files, 7 modified files, ~8 commits**
