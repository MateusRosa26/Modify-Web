# Checkout Transparente Pro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the transparent checkout into a high-conversion, mobile-first payment experience with installments, card brand detection, inline Pix countdown, trust signals, and intelligent error recovery.

**Architecture:** The plan modifies the existing `CheckoutPaymentStepV2` component and its `useTransparentPayment` hook. New capabilities are added as focused helper components/hooks. Boleto is removed. The Pix inline result screen inherits proven patterns from the existing `PixPaymentPage.tsx`. All changes are CSS-first for responsiveness.

**Tech Stack:** React 19, TypeScript, Mercado Pago SDK v2 (`getInstallments`, `getPaymentMethods`), CSS (no Tailwind in checkout components), react-icons/fi.

**Regra de idioma:** Todos os textos visíveis ao usuário devem ser em pt-BR.

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/hooks/checkout/useTransparentPayment.ts` | Modify | Add `getInstallments`, expose `getCardBrand`, remove boleto |
| `src/hooks/checkout/usePixCountdown.ts` | Create | Countdown timer + polling for Pix payment confirmation |
| `src/components/checkout/CardBrandIcon.tsx` | Create | SVG icons for Visa/Master/Elo/Amex/Hiper + detection display |
| `src/components/checkout/InstallmentSelector.tsx` | Create | Dropdown with installment options from MP SDK |
| `src/components/checkout/PixResultInline.tsx` | Create | Inline Pix result with countdown, copy feedback, polling |
| `src/components/checkout/CheckoutTrustBadges.tsx` | Create | Security badges + payment method icons row |
| `src/components/checkout/MobileStickyTotal.tsx` | Create | Sticky bottom bar on mobile with total + CTA |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Modify | Wire new components, remove boleto, add autocomplete, inline validation |
| `src/components/checkout/CheckoutPaymentStepV2.css` | Modify | Styles for new components + mobile sticky |
| `src/components/checkout/CheckoutOrderSummary.tsx` | Modify | Show order number in result screens |
| `src/pages/dev/CheckoutPreviewPage.tsx` | Modify | Update preview with new components |
| `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` | Modify | Update mocks for new hook shape |
| `supabase/functions/mp-process-payment/index.ts` | No change | Already accepts `installments` param |

---

## Task 1: Remove Boleto Payment Method

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/hooks/checkout/useTransparentPayment.ts`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Remove boleto tab, form, and handler from CheckoutPaymentStepV2.tsx**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Change the `PaymentTab` type:
```typescript
// BEFORE
type PaymentTab = 'credit_card' | 'pix' | 'boleto';

// AFTER
type PaymentTab = 'credit_card' | 'pix';
```

2. Remove `'pending_boleto'` from the `PaymentResult.type` union:
```typescript
// BEFORE
type: 'success' | 'pending_pix' | 'pending_boleto' | 'pending_card' | 'rejected';

// AFTER
type: 'success' | 'pending_pix' | 'pending_card' | 'rejected';
```

3. Remove these state variables:
```typescript
// DELETE these lines
const [payerFirstName, setPayerFirstName] = useState('');
const [payerLastName, setPayerLastName] = useState('');
```

4. Remove the `useEffect` lines that pre-fill `payerFirstName` and `payerLastName`:
```typescript
// DELETE these lines from the useEffect
if (userData.first_name && !payerFirstName) setPayerFirstName(userData.first_name);
if (userData.last_name && !payerLastName) setPayerLastName(userData.last_name);
```

5. Remove the entire `handleBoletoPayment` function (lines 191-219).

6. In the tabs `.map`, change the array:
```tsx
// BEFORE
{(['credit_card', 'pix', 'boleto'] as PaymentTab[]).map(tab => (

// AFTER
{(['credit_card', 'pix'] as PaymentTab[]).map(tab => (
```

7. Remove the tab label for boleto:
```tsx
// BEFORE
{tab === 'credit_card' ? '💳 Cartão' : tab === 'pix' ? '📱 Pix' : '📄 Boleto'}

// AFTER
{tab === 'credit_card' ? 'Cartao' : 'Pix'}
```

8. Remove the entire `{activeTab === 'boleto' && (...)}` JSX block (the boleto form).

9. Remove the entire `{paymentResult.type === 'pending_boleto' && (...)}` JSX block (boleto result screen).

10. In the CTA button `onClick`, remove the boleto branch:
```tsx
// BEFORE
onClick={
  activeTab === 'credit_card' ? handleCardPayment
  : activeTab === 'pix' ? handlePixPayment
  : handleBoletoPayment
}

// AFTER
onClick={activeTab === 'credit_card' ? handleCardPayment : handlePixPayment}
```

11. Update the CTA button text:
```tsx
// BEFORE
<>{activeTab === 'credit_card' ? 'Pagar com Cartão' : activeTab === 'pix' ? 'Gerar Pix' : 'Gerar Boleto'} · {formatCurrency(total)}</>

// AFTER
<>{activeTab === 'credit_card' ? 'Pagar com Cartao' : 'Gerar Pix'} · {formatCurrency(total)}</>
```

- [ ] **Step 2: Remove `processBoletoPayment` from useTransparentPayment.ts**

In `src/hooks/checkout/useTransparentPayment.ts`:

1. Remove `processBoletoPayment` from `UseTransparentPaymentReturn` interface:
```typescript
// DELETE these lines from the interface
processBoletoPayment: (params: {
  orderId: string;
  payerEmail: string;
  payerCpf: string;
  payerFirstName: string;
  payerLastName: string;
}) => Promise<TransparentPaymentResult>;
```

2. Remove the entire `processBoletoPayment` callback function (lines 267-292).

3. Remove it from the return statement:
```typescript
// BEFORE
return { isSdkLoaded, processCardPayment, processPixPayment, processBoletoPayment, isProcessing, error };

// AFTER
return { isSdkLoaded, processCardPayment, processPixPayment, isProcessing, error };
```

- [ ] **Step 3: Remove boleto CSS**

In `src/components/checkout/CheckoutPaymentStepV2.css`, remove:
```css
/* DELETE this entire block */
.ct-payment__boleto-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
```

And remove `.ct-payment__boleto-info` from the combined selector:
```css
/* BEFORE */
.ct-payment__pix-info,
.ct-payment__boleto-info {

/* AFTER */
.ct-payment__pix-info {
```

Also remove the boleto result icon style:
```css
/* DELETE */
.ct-result__icon-wrap--boleto {
  background: #f0f4ff;
  color: #3c4fe0;
  border: 2px solid #c3cffe;
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors, `built in` message.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/hooks/checkout/useTransparentPayment.ts src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "refactor: remove boleto payment method from checkout"
```

---

## Task 2: Add Card Brand Detection

**Files:**
- Create: `src/components/checkout/CardBrandIcon.tsx`
- Modify: `src/hooks/checkout/useTransparentPayment.ts`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Create CardBrandIcon component**

Create `src/components/checkout/CardBrandIcon.tsx`:

```tsx
// src/components/checkout/CardBrandIcon.tsx
import React from 'react';

export type CardBrand = 'visa' | 'master' | 'elo' | 'amex' | 'hipercard' | 'unknown';

const BRAND_COLORS: Record<CardBrand, string> = {
  visa: '#1A1F71',
  master: '#EB001B',
  elo: '#00A4E0',
  amex: '#006FCF',
  hipercard: '#822124',
  unknown: '#CBD5E0',
};

const BRAND_LABELS: Record<CardBrand, string> = {
  visa: 'Visa',
  master: 'Mastercard',
  elo: 'Elo',
  amex: 'American Express',
  hipercard: 'Hipercard',
  unknown: '',
};

/**
 * Detects card brand from the first digits (BIN).
 * This is a quick client-side check — the definitive brand comes from MP SDK.
 */
export function detectBrandFromBin(bin: string): CardBrand {
  const d = bin.replace(/\D/g, '');
  if (!d) return 'unknown';

  if (d[0] === '4') return 'visa';
  if (/^5[1-5]/.test(d) || /^2[2-7]/.test(d)) return 'master';
  if (/^3[47]/.test(d)) return 'amex';
  if (/^606282/.test(d) || /^3841/.test(d)) return 'hipercard';
  // Elo has many BIN ranges — simplified detection
  if (/^(636368|438935|504175|451416|636297|506[67])/.test(d)) return 'elo';

  return 'unknown';
}

interface CardBrandIconProps {
  brand: CardBrand;
  size?: number;
  active?: boolean;
}

export const CardBrandIcon: React.FC<CardBrandIconProps> = ({ brand, size = 32, active = true }) => {
  if (brand === 'unknown') return null;

  const color = active ? BRAND_COLORS[brand] : '#CBD5E0';
  const label = BRAND_LABELS[brand];

  return (
    <span
      className="ct-brand-icon"
      title={label}
      aria-label={label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size + 16,
        height: size,
        borderRadius: 4,
        border: `1.5px solid ${active ? color : '#E2E8F0'}`,
        background: active ? `${color}10` : '#F7FAFC',
        fontSize: size * 0.35,
        fontWeight: 700,
        color,
        letterSpacing: '0.02em',
        transition: 'all 0.2s',
        opacity: active ? 1 : 0.4,
      }}
    >
      {label}
    </span>
  );
};

interface CardBrandDisplayProps {
  detectedBrand: CardBrand;
}

export const CardBrandDisplay: React.FC<CardBrandDisplayProps> = ({ detectedBrand }) => {
  const ALL_BRANDS: CardBrand[] = ['visa', 'master', 'elo', 'amex', 'hipercard'];

  return (
    <div className="ct-brand-display" role="img" aria-label={`Bandeira detectada: ${BRAND_LABELS[detectedBrand] || 'nenhuma'}`}>
      {ALL_BRANDS.map(brand => (
        <CardBrandIcon
          key={brand}
          brand={brand}
          size={24}
          active={detectedBrand === 'unknown' || detectedBrand === brand}
        />
      ))}
    </div>
  );
};
```

- [ ] **Step 2: Expose `getCardBrand` from useTransparentPayment**

In `src/hooks/checkout/useTransparentPayment.ts`, add a new method that calls `getPaymentMethods` early (on BIN change):

1. Add to the `UseTransparentPaymentReturn` interface:
```typescript
getCardBrand: (bin: string) => Promise<{ brand: string; issuerId: string | null } | null>;
```

2. Add the callback inside the hook, before the `return`:
```typescript
const getCardBrand = useCallback(async (bin: string): Promise<{ brand: string; issuerId: string | null } | null> => {
  if (!mpInstanceRef.current || bin.length < 6) return null;
  try {
    const pm = await mpInstanceRef.current.getPaymentMethods({ bin });
    const method = pm.results.find(r => r.payment_type_id === 'credit_card') || pm.results[0];
    if (!method) return null;
    return { brand: method.id, issuerId: method.issuer?.id ?? null };
  } catch {
    return null;
  }
}, []);
```

3. Add it to the return:
```typescript
return { isSdkLoaded, processCardPayment, processPixPayment, getCardBrand, isProcessing, error };
```

- [ ] **Step 3: Wire card brand detection into CheckoutPaymentStepV2**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Import the new components:
```typescript
import { CardBrandDisplay, detectBrandFromBin, type CardBrand } from './CardBrandIcon';
```

2. Add state for detected brand:
```typescript
const [detectedBrand, setDetectedBrand] = useState<CardBrand>('unknown');
```

3. Update the `getCardBrand` destructure from the hook:
```typescript
const {
  isSdkLoaded,
  processCardPayment,
  processPixPayment,
  getCardBrand,
  isProcessing,
  error: paymentError,
} = useTransparentPayment();
```

4. In the card number `onChange`, add brand detection:
```tsx
onChange={e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
  const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
  setCardNumber(formatted);
  // Quick client-side detection
  setDetectedBrand(detectBrandFromBin(digits));
  // Precise detection from MP SDK when 6+ digits
  if (digits.length >= 6) {
    getCardBrand(digits.slice(0, 8)).then(result => {
      if (result) setDetectedBrand(result.brand as CardBrand);
    });
  }
}}
```

5. Add the `CardBrandDisplay` below the card number input:
```tsx
<div className="ct-form-group">
  <label htmlFor="ct-card-number">Numero do cartao</label>
  <input ... />
  <CardBrandDisplay detectedBrand={detectedBrand} />
</div>
```

- [ ] **Step 4: Add CSS for brand display**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Card brand display ── */
.ct-brand-display {
  display: flex;
  gap: 0.375rem;
  margin-top: 0.375rem;
  flex-wrap: wrap;
}
```

- [ ] **Step 5: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/checkout/CardBrandIcon.tsx src/hooks/checkout/useTransparentPayment.ts src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: card brand detection with visual icons in checkout"
```

---

## Task 3: Add Installment Selector

**Files:**
- Create: `src/components/checkout/InstallmentSelector.tsx`
- Modify: `src/hooks/checkout/useTransparentPayment.ts`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Extend MP SDK interface and add getInstallments**

In `src/hooks/checkout/useTransparentPayment.ts`:

1. Add `getInstallments` to the `MPInstance` interface:
```typescript
interface MPInstance {
  createCardToken: (data: { ... }) => Promise<{ id: string }>;
  getPaymentMethods: (options: { bin: string }) => Promise<{
    results: Array<{ id: string; payment_type_id: string; issuer: { id: string } | null }>;
  }>;
  getInstallments: (options: {
    amount: string;
    bin: string;
    payment_type_id?: string;
  }) => Promise<Array<{
    payment_method_id: string;
    payment_type_id: string;
    issuer: { id: string; name: string };
    payer_costs: Array<{
      installments: number;
      installment_rate: number;
      installment_amount: number;
      total_amount: number;
      labels: string[];
      recommended_message: string;
    }>;
  }>>;
}
```

2. Export a type for installment options:
```typescript
export interface InstallmentOption {
  installments: number;
  installmentAmount: number;
  totalAmount: number;
  interestFree: boolean;
  label: string; // e.g. "6x de R$ 31,65 sem juros"
}
```

3. Add `getInstallmentOptions` to `UseTransparentPaymentReturn`:
```typescript
getInstallmentOptions: (bin: string, amount: number) => Promise<InstallmentOption[]>;
```

4. Add the callback:
```typescript
const getInstallmentOptions = useCallback(async (bin: string, amount: number): Promise<InstallmentOption[]> => {
  if (!mpInstanceRef.current || bin.length < 6) return [];
  try {
    const result = await mpInstanceRef.current.getInstallments({
      amount: amount.toFixed(2),
      bin,
    });
    if (!result.length || !result[0].payer_costs) return [];

    return result[0].payer_costs.map(cost => ({
      installments: cost.installments,
      installmentAmount: cost.installment_amount,
      totalAmount: cost.total_amount,
      interestFree: cost.installment_rate === 0,
      label: cost.recommended_message,
    }));
  } catch {
    return [];
  }
}, []);
```

5. Add to return:
```typescript
return { isSdkLoaded, processCardPayment, processPixPayment, getCardBrand, getInstallmentOptions, isProcessing, error };
```

6. Change the hardcoded `installments: 1` in `processCardPayment` to accept it as a parameter. Add `installments` to the function params:

Change the function signature:
```typescript
const processCardPayment = useCallback(async ({ orderId, payerEmail, cardInputs, installments = 1 }: {
  orderId: string;
  payerEmail: string;
  cardInputs: CardInputs;
  installments?: number;
}): Promise<TransparentPaymentResult> => {
```

And update the payload:
```typescript
const payload: Record<string, unknown> = {
  order_id: orderId,
  payment_type: method.payment_type_id,
  token: tokenResponse.id,
  payment_method_id: method.id,
  installments,  // was hardcoded to 1
  payer_email: payerEmail,
};
```

- [ ] **Step 2: Create InstallmentSelector component**

Create `src/components/checkout/InstallmentSelector.tsx`:

```tsx
// src/components/checkout/InstallmentSelector.tsx
import React from 'react';
import type { InstallmentOption } from '@hooks/checkout/useTransparentPayment';

interface InstallmentSelectorProps {
  options: InstallmentOption[];
  selected: number;
  onChange: (installments: number) => void;
  loading: boolean;
  disabled?: boolean;
}

export const InstallmentSelector: React.FC<InstallmentSelectorProps> = ({
  options,
  selected,
  onChange,
  loading,
  disabled,
}) => {
  if (loading) {
    return (
      <div className="ct-form-group">
        <label>Parcelas</label>
        <div className="ct-installments-loading">Calculando parcelas...</div>
      </div>
    );
  }

  if (options.length === 0) return null;

  return (
    <div className="ct-form-group">
      <label htmlFor="ct-installments">Parcelas</label>
      <select
        id="ct-installments"
        className="ct-input ct-select"
        value={selected}
        onChange={e => onChange(Number(e.target.value))}
        disabled={disabled}
      >
        {options.map(opt => (
          <option key={opt.installments} value={opt.installments}>
            {opt.installments}x de R$ {opt.installmentAmount.toFixed(2).replace('.', ',')}
            {opt.interestFree ? ' sem juros' : ` (total R$ ${opt.totalAmount.toFixed(2).replace('.', ',')})`}
          </option>
        ))}
      </select>
    </div>
  );
};
```

- [ ] **Step 3: Wire InstallmentSelector into CheckoutPaymentStepV2**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Import:
```typescript
import { InstallmentSelector } from './InstallmentSelector';
import type { InstallmentOption } from '@hooks/checkout/useTransparentPayment';
```

2. Add state:
```typescript
const [installmentOptions, setInstallmentOptions] = useState<InstallmentOption[]>([]);
const [selectedInstallments, setSelectedInstallments] = useState(1);
const [loadingInstallments, setLoadingInstallments] = useState(false);
```

3. Add `getInstallmentOptions` to the hook destructure.

4. Fetch installments when card number has 6+ digits. Update the card number `onChange` (extend the existing one from Task 2):

```tsx
onChange={e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
  const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
  setCardNumber(formatted);
  setDetectedBrand(detectBrandFromBin(digits));
  if (digits.length >= 6) {
    getCardBrand(digits.slice(0, 8)).then(result => {
      if (result) setDetectedBrand(result.brand as CardBrand);
    });
    // Fetch installments for credit cards
    if (cardType === 'credit') {
      setLoadingInstallments(true);
      getInstallmentOptions(digits.slice(0, 8), total).then(options => {
        setInstallmentOptions(options);
        setSelectedInstallments(1);
        setLoadingInstallments(false);
      });
    }
  } else {
    setInstallmentOptions([]);
    setSelectedInstallments(1);
  }
}}
```

5. Add the selector in the card form, after the CPF field and before the security note. Only show for credit (not debit):

```tsx
{cardType === 'credit' && (
  <InstallmentSelector
    options={installmentOptions}
    selected={selectedInstallments}
    onChange={setSelectedInstallments}
    loading={loadingInstallments}
    disabled={!isSdkLoaded}
  />
)}
```

6. Pass `selectedInstallments` to `processCardPayment` in `handleCardPayment`:
```typescript
const result = await processCardPayment({
  orderId,
  payerEmail: user.email,
  cardInputs: inputs,
  installments: cardType === 'credit' ? selectedInstallments : 1,
});
```

7. Reset installments when switching card type:
```tsx
// In the credit/debit toggle buttons, add:
onClick={() => { setCardType('credit'); }}
onClick={() => { setCardType('debit'); setInstallmentOptions([]); setSelectedInstallments(1); }}
```

- [ ] **Step 4: Add CSS for installment selector**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Installment selector ── */
.ct-select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23718096' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.875rem center;
  padding-right: 2.5rem;
  cursor: pointer;
}

.ct-installments-loading {
  font-size: 0.8125rem;
  color: #718096;
  padding: 0.625rem 0;
}
```

- [ ] **Step 5: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/checkout/InstallmentSelector.tsx src/hooks/checkout/useTransparentPayment.ts src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: installment selector (parcelamento) in checkout"
```

---

## Task 4: Inline Pix Result with Countdown, Copy Feedback, and Polling

**Files:**
- Create: `src/hooks/checkout/usePixCountdown.ts`
- Create: `src/components/checkout/PixResultInline.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Create usePixCountdown hook**

Create `src/hooks/checkout/usePixCountdown.ts`:

```typescript
// src/hooks/checkout/usePixCountdown.ts
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';

interface UsePixCountdownParams {
  expiresAt: string | null;
  orderId: string;
  enabled: boolean;
}

interface UsePixCountdownReturn {
  display: string;
  expired: boolean;
  secondsLeft: number;
  isPaid: boolean;
}

export function usePixCountdown({ expiresAt, orderId, enabled }: UsePixCountdownParams): UsePixCountdownReturn {
  const [display, setDisplay] = useState('--:--');
  const [expired, setExpired] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isPaid, setIsPaid] = useState(false);

  // Countdown ticker
  useEffect(() => {
    if (!enabled || !expiresAt || isPaid) return;

    const tick = () => {
      const now = Date.now();
      const expiry = new Date(expiresAt).getTime();
      const diff = Math.max(0, Math.floor((expiry - now) / 1000));

      if (diff <= 0) {
        setDisplay('Expirado');
        setExpired(true);
        setSecondsLeft(0);
        return;
      }

      const minutes = Math.floor(diff / 60);
      const seconds = diff % 60;
      setDisplay(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      setExpired(false);
      setSecondsLeft(diff);
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, enabled, isPaid]);

  // Poll for payment confirmation
  const pollPayment = useCallback(async () => {
    if (!orderId || isPaid) return;
    try {
      const { data } = await supabase
        .from('orders')
        .select('payment_status')
        .eq('id', orderId)
        .maybeSingle();
      if (data?.payment_status === 'PAID') {
        setIsPaid(true);
      }
    } catch { /* ignore */ }
  }, [orderId, isPaid]);

  useEffect(() => {
    if (!enabled || isPaid || expired) return;

    // Poll every 5 seconds
    const interval = setInterval(pollPayment, 5000);
    return () => clearInterval(interval);
  }, [enabled, isPaid, expired, pollPayment]);

  return { display, expired, secondsLeft, isPaid };
}
```

- [ ] **Step 2: Create PixResultInline component**

Create `src/components/checkout/PixResultInline.tsx`:

```tsx
// src/components/checkout/PixResultInline.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePixCountdown } from '@hooks/checkout/usePixCountdown';
import { formatCurrency } from '@utils/formatters';
import type { TransparentPaymentResult } from '@hooks/checkout/useTransparentPayment';

interface PixResultInlineProps {
  result: TransparentPaymentResult;
  total: number;
  onSuccessNavigate: (orderId: string) => void;
}

export const PixResultInline: React.FC<PixResultInlineProps> = ({ result, total, onSuccessNavigate }) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // Pix expires in 1 hour from creation
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  const { display, expired, secondsLeft, isPaid } = usePixCountdown({
    expiresAt,
    orderId: result.order_id,
    enabled: true,
  });

  const handleCopy = async () => {
    if (!result.qr_code) return;
    try {
      await navigator.clipboard.writeText(result.qr_code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = result.qr_code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  // Auto-redirect on payment confirmed
  if (isPaid) {
    return (
      <div className="ct-result">
        <div className="ct-result__card ct-result__card--success">
          <div className="ct-result__icon-wrap ct-result__icon-wrap--success">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="ct-result__title">Pagamento Confirmado!</h2>
          <p className="ct-result__desc">Seu Pix foi recebido com sucesso.</p>
          <div className="ct-result__summary">
            <span className="ct-result__summary-label">Total pago</span>
            <span className="ct-result__summary-value">{formatCurrency(total)}</span>
          </div>
          <button className="ct-result__btn ct-result__btn--primary" onClick={() => onSuccessNavigate(result.order_id)}>
            Ver Meu Pedido
          </button>
        </div>
      </div>
    );
  }

  const isWarning = secondsLeft > 0 && secondsLeft <= 300; // 5 minutes
  const isCritical = secondsLeft > 0 && secondsLeft <= 60;

  return (
    <div className="ct-result">
      <div className="ct-result__card ct-result__card--pix">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--pix">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/>
          </svg>
        </div>
        <h2 className="ct-result__title">Pague com Pix</h2>

        {/* Countdown */}
        <div className={`ct-pix-countdown ${isWarning ? 'ct-pix-countdown--warning' : ''} ${isCritical ? 'ct-pix-countdown--critical' : ''} ${expired ? 'ct-pix-countdown--expired' : ''}`}>
          {expired ? 'Pix expirado' : `Expira em ${display}`}
        </div>

        {!expired && (
          <>
            <p className="ct-result__desc">Escaneie o QR Code ou copie o codigo abaixo.</p>

            {result.qr_code_base64 && (
              <img
                src={`data:image/png;base64,${result.qr_code_base64}`}
                alt="QR Code Pix"
                className="ct-result__qr"
              />
            )}

            {result.qr_code && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{result.qr_code}</code>
                <button
                  className={`ct-result__btn ct-result__btn--secondary ${copied ? 'ct-result__btn--copied' : ''}`}
                  onClick={handleCopy}
                >
                  {copied ? 'Copiado!' : 'Copiar codigo Pix'}
                </button>
              </div>
            )}

            <div className="ct-pix-status">
              <span className="ct-pix-status__dot" />
              Aguardando confirmacao do pagamento...
            </div>
          </>
        )}

        {expired && (
          <p className="ct-result__desc">
            O tempo para pagamento expirou. Acesse seus pedidos para gerar um novo Pix.
          </p>
        )}

        <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/user/orders')}>
          Meus Pedidos
        </button>
      </div>
    </div>
  );
};
```

- [ ] **Step 3: Wire PixResultInline into CheckoutPaymentStepV2**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Import:
```typescript
import { PixResultInline } from './PixResultInline';
```

2. Replace the `{paymentResult.type === 'pending_pix' && (...)}` block with:
```tsx
{paymentResult.type === 'pending_pix' && (
  <PixResultInline
    result={paymentResult.data}
    total={total}
    onSuccessNavigate={handleSuccessNavigate}
  />
)}
```

Since `PixResultInline` renders its own `<div className="ct-result">`, wrap the parent check accordingly — the `pending_pix` block should return early if `paymentResult.type === 'pending_pix'`:

Replace the entire `if (paymentResult)` block's inner content by adding an early return for pix:
```tsx
if (paymentResult) {
  if (paymentResult.type === 'pending_pix') {
    return (
      <PixResultInline
        result={paymentResult.data}
        total={total}
        onSuccessNavigate={handleSuccessNavigate}
      />
    );
  }

  return (
    <div className="ct-result">
      {paymentResult.type === 'success' && ( ... )}
      {paymentResult.type === 'pending_card' && ( ... )}
      {paymentResult.type === 'rejected' && ( ... )}
    </div>
  );
}
```

- [ ] **Step 4: Add CSS for countdown and polling status**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Pix countdown ── */
.ct-pix-countdown {
  font-size: 1.125rem;
  font-weight: 600;
  color: #2d3748;
  background: #f7fafc;
  border-radius: 8px;
  padding: 0.5rem 1rem;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ct-pix-countdown--warning {
  background: #fffbeb;
  color: #b7791f;
}

.ct-pix-countdown--critical {
  background: #fff5f5;
  color: #c53030;
  animation: ct-pulse 1s ease-in-out infinite;
}

.ct-pix-countdown--expired {
  background: #fff5f5;
  color: #c53030;
}

@keyframes ct-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

/* ── Pix polling status ── */
.ct-pix-status {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  color: #718096;
  justify-content: center;
}

.ct-pix-status__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #48bb78;
  animation: ct-blink 1.5s ease-in-out infinite;
}

@keyframes ct-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

/* ── Copy button feedback ── */
.ct-result__btn--copied {
  background: #c6f6d5 !important;
  color: #22543d !important;
}
```

- [ ] **Step 5: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/checkout/usePixCountdown.ts src/components/checkout/PixResultInline.tsx src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: inline Pix result with countdown, copy feedback, and auto-polling"
```

---

## Task 5: Trust Badges and Security Signals

**Files:**
- Create: `src/components/checkout/CheckoutTrustBadges.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Create CheckoutTrustBadges component**

Create `src/components/checkout/CheckoutTrustBadges.tsx`:

```tsx
// src/components/checkout/CheckoutTrustBadges.tsx
import React from 'react';
import { FiLock, FiShield, FiRefreshCw } from 'react-icons/fi';

export const CheckoutTrustBadges: React.FC = () => (
  <div className="ct-trust" role="complementary" aria-label="Informacoes de seguranca">
    <div className="ct-trust__item">
      <FiLock size={16} />
      <span>Pagamento seguro</span>
    </div>
    <div className="ct-trust__item">
      <FiShield size={16} />
      <span>Dados criptografados</span>
    </div>
    <div className="ct-trust__item">
      <FiRefreshCw size={16} />
      <span>Troca em ate 7 dias</span>
    </div>
  </div>
);

export const CheckoutProcessorBadge: React.FC = () => (
  <p className="ct-payment__security">
    <FiLock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
    Processado pelo Mercado Pago · PCI DSS
  </p>
);
```

- [ ] **Step 2: Wire into CheckoutPaymentStepV2**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Import:
```typescript
import { CheckoutTrustBadges, CheckoutProcessorBadge } from './CheckoutTrustBadges';
```

2. Replace the existing security text line:
```tsx
// BEFORE
<p className="ct-payment__security">🔒 Dados tokenizados pelo Mercado Pago (PCI DSS)</p>

// AFTER
<CheckoutProcessorBadge />
```

3. Add `<CheckoutTrustBadges />` just before the navigation buttons section:
```tsx
<CheckoutTrustBadges />

{/* Navegacao */}
<div className="ct-payment__navigation">
```

- [ ] **Step 3: Add CSS for trust badges**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Trust badges ── */
.ct-trust {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  padding: 0.75rem 0;
  border-top: 1px solid #f0f0f0;
  flex-wrap: wrap;
}

.ct-trust__item {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  color: #718096;
}

.ct-trust__item svg {
  color: #48bb78;
  flex-shrink: 0;
}

@media (max-width: 480px) {
  .ct-trust {
    gap: 1rem;
  }

  .ct-trust__item {
    font-size: 0.6875rem;
  }
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutTrustBadges.tsx src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: trust badges and security signals in checkout"
```

---

## Task 6: Mobile Sticky Total Bar

**Files:**
- Create: `src/components/checkout/MobileStickyTotal.tsx`
- Modify: `src/pages/checkout/CheckoutPageV2.tsx`
- Modify: `src/pages/checkout/CheckoutPage.module.css`

- [ ] **Step 1: Create MobileStickyTotal component**

Create `src/components/checkout/MobileStickyTotal.tsx`:

```tsx
// src/components/checkout/MobileStickyTotal.tsx
import React from 'react';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { formatCurrency } from '@utils/formatters';

export const MobileStickyTotal: React.FC = () => {
  const { checkoutTotalPrice: totalPrice } = useCart();
  const { state } = useCheckoutContext();
  const total = totalPrice + state.shippingCost - state.discountAmount;

  return (
    <div className="ct-mobile-sticky" aria-label="Resumo do pedido">
      <div className="ct-mobile-sticky__total">
        <span className="ct-mobile-sticky__label">Total</span>
        <span className="ct-mobile-sticky__value">{formatCurrency(total)}</span>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Wire into CheckoutPageV2**

In `src/pages/checkout/CheckoutPageV2.tsx`:

1. Import:
```typescript
import { MobileStickyTotal } from '@components/checkout/MobileStickyTotal';
```

2. Add just before the closing `</div>` of `checkout-page`:
```tsx
        </div>
      </div>
      <MobileStickyTotal />
    </div>
  );
```

- [ ] **Step 3: Add CSS**

In `src/pages/checkout/CheckoutPage.module.css`, add at the end (before any media queries or at the bottom):

Note: since MobileStickyTotal uses plain class names (not CSS modules), add this to `src/components/checkout/CheckoutPaymentStepV2.css` instead:

```css
/* ── Mobile sticky total ── */
.ct-mobile-sticky {
  display: none;
}

@media (max-width: 1024px) {
  .ct-mobile-sticky {
    display: flex;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: #fff;
    border-top: 1px solid #e2e8f0;
    box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.08);
    padding: 0.75rem 1rem;
    z-index: 40;
    justify-content: center;
  }

  .ct-mobile-sticky__total {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    max-width: 1200px;
    width: 100%;
    justify-content: space-between;
  }

  .ct-mobile-sticky__label {
    font-size: 0.875rem;
    font-weight: 500;
    color: #4a5568;
  }

  .ct-mobile-sticky__value {
    font-size: 1.25rem;
    font-weight: 700;
    color: #1a202c;
  }
}
```

Also add bottom padding to the checkout page so content isn't hidden behind the sticky bar. In `src/pages/checkout/CheckoutPage.module.css`, inside the `@media (max-width: 1024px)` block:

```css
@media (max-width: 1024px) {
  .checkout-content {
    grid-template-columns: 1fr;
    padding-bottom: 4rem; /* space for sticky bar */
  }
  /* ... existing sidebar rules ... */
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/MobileStickyTotal.tsx src/pages/checkout/CheckoutPageV2.tsx src/components/checkout/CheckoutPaymentStepV2.css src/pages/checkout/CheckoutPage.module.css
git commit -m "feat: mobile sticky total bar in checkout"
```

---

## Task 7: HTML Autocomplete Attributes + Inline Validation

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Add autocomplete attributes to all inputs**

In `src/components/checkout/CheckoutPaymentStepV2.tsx`, update each input:

Card number input — add:
```tsx
autoComplete="cc-number"
```

Expiry input — add:
```tsx
autoComplete="cc-exp"
```

CVV input — add:
```tsx
autoComplete="cc-csc"
```

Cardholder name input — add:
```tsx
autoComplete="cc-name"
```

Card CPF input — add:
```tsx
autoComplete="off"
```

Pix CPF input — add:
```tsx
autoComplete="off"
```

Customer notes textarea — add:
```tsx
autoComplete="off"
```

- [ ] **Step 2: Add inline validation (on blur) for card fields**

Add a state object for field-level errors:
```typescript
const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

const validateField = (name: string, value: string) => {
  let error = '';

  switch (name) {
    case 'cardNumber': {
      const digits = value.replace(/\D/g, '');
      if (digits.length > 0 && digits.length < 13) error = 'Numero incompleto';
      break;
    }
    case 'expiry': {
      if (value.length > 0 && value.length < 5) {
        error = 'Use o formato MM/AA';
      } else if (value.length === 5) {
        const [mm, yy] = value.split('/');
        const month = parseInt(mm, 10);
        const year = parseInt(`20${yy}`, 10);
        const now = new Date();
        if (month < 1 || month > 12) error = 'Mes invalido';
        else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
          error = 'Cartao expirado';
        }
      }
      break;
    }
    case 'cvv':
      if (value.length > 0 && value.length < 3) error = 'CVV incompleto';
      break;
    case 'cardholderName':
      if (value.length > 0 && value.trim().length < 3) error = 'Nome muito curto';
      break;
    case 'cardCpf':
    case 'payerCpf': {
      const digits = value.replace(/\D/g, '');
      if (digits.length > 0 && digits.length < 11) error = 'CPF incompleto';
      else if (digits.length === 11 && /^(\d)\1{10}$/.test(digits)) error = 'CPF invalido';
      break;
    }
  }

  setFieldErrors(prev => {
    if (error) return { ...prev, [name]: error };
    const next = { ...prev };
    delete next[name];
    return next;
  });
};
```

Add `onBlur` to each card input. Example for card number:
```tsx
<input
  id="ct-card-number"
  className={`ct-input ${fieldErrors.cardNumber ? 'ct-input--error' : ''}`}
  onBlur={() => validateField('cardNumber', cardNumber)}
  aria-invalid={!!fieldErrors.cardNumber}
  aria-describedby={fieldErrors.cardNumber ? 'ct-card-number-error' : undefined}
  // ... existing props
/>
{fieldErrors.cardNumber && (
  <span id="ct-card-number-error" className="ct-field-error" role="alert">
    {fieldErrors.cardNumber}
  </span>
)}
```

Apply the same pattern to: expiry, cvv, cardholderName, cardCpf, and payerCpf (Pix CPF).

- [ ] **Step 3: Add CSS for field-level errors**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Field-level validation ── */
.ct-input--error {
  border-color: #fc8181;
}

.ct-input--error:focus {
  border-color: #e6a57e;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.15);
}

.ct-field-error {
  font-size: 0.75rem;
  color: #e53e3e;
  margin-top: 0.125rem;
  display: block;
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: HTML autocomplete attributes and inline field validation"
```

---

## Task 8: Intelligent Retry and Order Number in Results

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Show order number in success/pending screens**

The `useCreateOrder` hook returns `order_number` in `CreatedOrder`. Store it when order is created.

In `src/components/checkout/CheckoutPaymentStepV2.tsx`:

1. Add state:
```typescript
const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
```

2. In `prepareOrder`, save the order number:
```typescript
const order = await createOrder({ ... });
setCreatedOrderId(order.id);
setCreatedOrderNumber(order.order_number);
return order.id;
```

3. In the success result screen, show the order number after the title:
```tsx
<h2 className="ct-result__title">Pedido Confirmado!</h2>
{createdOrderNumber && (
  <p className="ct-result__order-number">Pedido #{createdOrderNumber}</p>
)}
```

4. Similarly in the `pending_card` screen:
```tsx
<h2 className="ct-result__title">Pagamento em Analise</h2>
{createdOrderNumber && (
  <p className="ct-result__order-number">Pedido #{createdOrderNumber}</p>
)}
```

- [ ] **Step 2: Smart retry — keep valid fields, suggest Pix after 2 card failures**

1. Add a failure counter state:
```typescript
const [cardFailCount, setCardFailCount] = useState(0);
```

2. In the rejected screen, increment on render and change the retry handler:
```tsx
{paymentResult.type === 'rejected' && (
  <div className="ct-result__card ct-result__card--rejected">
    {/* ... existing icon and title ... */}
    <p className="ct-result__desc">
      {/* ... existing error messages ... */}
    </p>

    {cardFailCount >= 2 && (
      <div className="ct-pix-suggestion">
        <p>Pague com Pix para aprovacao imediata!</p>
        <button
          className="ct-result__btn ct-result__btn--primary"
          onClick={() => {
            setPaymentResult(null);
            setCreatedOrderId(null);
            setCreatedOrderNumber(null);
            setActiveTab('pix');
          }}
        >
          Pagar com Pix
        </button>
      </div>
    )}

    <button className="ct-result__btn ct-result__btn--primary" onClick={() => {
      setPaymentResult(null);
      setCreatedOrderId(null);
      setCreatedOrderNumber(null);
      setCardFailCount(prev => prev + 1);
      // DON'T clear card fields — keep them for retry
    }}>
      Tentar Novamente
    </button>

    <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/user/orders')}>
      Ver Meus Pedidos
    </button>
  </div>
)}
```

- [ ] **Step 3: Add CSS for order number and Pix suggestion**

In `src/components/checkout/CheckoutPaymentStepV2.css`, add:

```css
/* ── Order number ── */
.ct-result__order-number {
  font-size: 0.875rem;
  color: #718096;
  margin: -0.5rem 0 0.5rem;
  font-weight: 500;
}

/* ── Pix suggestion after card failures ── */
.ct-pix-suggestion {
  width: 100%;
  background: #ebf8ff;
  border: 1px solid #bee3f8;
  border-radius: 8px;
  padding: 1rem;
  text-align: center;
  margin-bottom: 0.5rem;
}

.ct-pix-suggestion p {
  font-size: 0.875rem;
  font-weight: 600;
  color: #2b6cb0;
  margin: 0 0 0.75rem;
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: order number in results, smart retry with Pix suggestion"
```

---

## Task 9: Update Preview Page and Tests

**Files:**
- Modify: `src/pages/dev/CheckoutPreviewPage.tsx`
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

- [ ] **Step 1: Update 3DS test mocks for new hook shape**

In `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`, update the `useTransparentPayment` mock to include the new methods:

```typescript
vi.mock('@hooks/checkout/useTransparentPayment', () => ({
  useTransparentPayment: () => ({
    isSdkLoaded: true,
    processCardPayment: mockProcessCardPayment,
    processPixPayment: vi.fn(),
    getCardBrand: vi.fn().mockResolvedValue(null),
    getInstallmentOptions: vi.fn().mockResolvedValue([]),
    isProcessing: false,
    error: null,
  }),
}));
```

- [ ] **Step 2: Update preview page — remove boleto, add new components**

In `src/pages/dev/CheckoutPreviewPage.tsx`:

1. Remove `'pending_boleto'` from `PreviewScreen` type and `SCREENS` array.

2. Remove the boleto tab from `PaymentFormPreview`.

3. Update tab labels to remove emoji:
```tsx
{tab === 'credit_card' ? 'Cartao' : 'Pix'}
```

4. Remove the boleto result section from `ResultPreview`.

- [ ] **Step 3: Run tests**

Run: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`
Expected: 4 tests pass.

- [ ] **Step 4: Verify full build**

Run: `npx tsc --noEmit && npx vite build 2>&1 | tail -3`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/pages/dev/CheckoutPreviewPage.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "chore: update preview page and tests for new checkout flow"
```

---

## Task 10: Final Polish — Loading States and preventUnload

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`

- [ ] **Step 1: Add progressive loading messages during payment**

Add a state and interval for loading messages:
```typescript
const [loadingMessage, setLoadingMessage] = useState('Processando...');

// In handleCardPayment/handlePixPayment, before the try block, start the message timer:
const loadingTimer = setInterval(() => {
  setLoadingMessage(prev => {
    if (prev === 'Processando...') return 'Comunicando com a operadora...';
    if (prev === 'Comunicando com a operadora...') return 'Quase la, aguarde...';
    return 'Ainda processando, nao feche esta pagina...';
  });
}, 4000);

// In the finally block, clear it:
clearInterval(loadingTimer);
setLoadingMessage('Processando...');
```

Use `loadingMessage` in the CTA button text:
```tsx
{isLoading ? (
  <><span className="spinner" /> {loadingMessage}</>
) : (
  // ... existing text
)}
```

- [ ] **Step 2: Add beforeunload warning during processing**

Add an effect:
```typescript
useEffect(() => {
  if (!isLoading) return;

  const handler = (e: BeforeUnloadEvent) => {
    e.preventDefault();
  };

  window.addEventListener('beforeunload', handler);
  return () => window.removeEventListener('beforeunload', handler);
}, [isLoading]);
```

- [ ] **Step 3: Add double-click prevention**

The existing `disabled={isLoading || !canPay}` already prevents this. Verify it's applied to all payment buttons. No code change needed if confirmed.

- [ ] **Step 4: Verify build and run tests**

Run: `npx tsc --noEmit && npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`
Expected: No errors, 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx
git commit -m "feat: progressive loading messages and beforeunload warning"
```

---

## Summary

| Task | Description | New Files | Impact |
|------|-------------|-----------|--------|
| 1 | Remove boleto | 0 | Cleanup |
| 2 | Card brand detection | 1 (`CardBrandIcon.tsx`) | Conversion |
| 3 | Installment selector | 1 (`InstallmentSelector.tsx`) | **Critical** — BR market |
| 4 | Pix inline result | 2 (`usePixCountdown.ts`, `PixResultInline.tsx`) | Conversion |
| 5 | Trust badges | 1 (`CheckoutTrustBadges.tsx`) | Trust |
| 6 | Mobile sticky total | 1 (`MobileStickyTotal.tsx`) | Mobile UX |
| 7 | Autocomplete + validation | 0 | UX quality |
| 8 | Smart retry + order number | 0 | Error recovery |
| 9 | Update preview + tests | 0 | Maintenance |
| 10 | Loading states + unload | 0 | Polish |

**Total: 10 tasks, 6 new files, ~15 commits**
