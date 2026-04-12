# 3DS Debit Card Support Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enable 3DS authentication for debit card payments via Mercado Pago Transparent Checkout so users can complete debit purchases without the payment being silently rejected.

**Architecture:** Add `three_d_secure_mode: "optional"` to the MP payment payload in the edge function and pass `three_ds_info` back to the client. On the frontend, detect `pending_challenge`, show an iframe modal with the bank's auth URL, listen for postMessage COMPLETE, then poll the order status and map to existing result screens.

**Tech Stack:** Deno (Supabase Edge Functions), React 19, TypeScript, Mercado Pago JS SDK v2, Supabase JS client, Vitest + React Testing Library

---

### Task 1: Update edge function — send 3DS fields and return three_ds_info

**Files:**
- Modify: `supabase/functions/mp-process-payment/index.ts`

**Context:** The MP `/v1/payments` endpoint needs `three_d_secure_mode: "optional"` and `binary_mode: false` in the card payload. Without these, MP rejects debit cards requiring 3DS. When a challenge is needed, MP returns `three_ds_info.external_resource_url` in the response — we must pass it back to the client.

**Step 1: Add the 3DS fields to the card payment payload**

In `supabase/functions/mp-process-payment/index.ts`, find the `if (payment_type === "credit_card")` block (around line 181) and add two fields:

```typescript
if (payment_type === "credit_card") {
  paymentPayload.token = token;
  paymentPayload.payment_method_id = payment_method_id;
  paymentPayload.issuer_id = issuer_id;
  paymentPayload.installments = installments ?? 1;
  paymentPayload.three_d_secure_mode = "optional"; // ADD THIS
  paymentPayload.binary_mode = false;               // ADD THIS
}
```

**Step 2: Extend the mpData type to include three_ds_info**

Find the `mpData` type declaration (around line 214) and add the field:

```typescript
const mpData = await mpResponse.json() as {
  id?: number;
  status?: string;
  status_detail?: string;
  three_ds_info?: {                        // ADD THIS
    external_resource_url?: string;
    creq?: string;
    acs_url?: string;
    threeds_server_transaction_id?: string;
    ds_transaction_id?: string;
  };
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
  transaction_details?: {
    external_resource_url?: string;
  };
  barcode?: { content?: string };
  error?: string;
  message?: string;
  cause?: Array<{ description?: string; code?: number }>;
};
```

**Step 3: Pass three_ds_info back in responseData**

Find the `responseData` block near the end (around line 271) and add after the existing fields:

```typescript
if (mpData.three_ds_info?.external_resource_url) {
  responseData.three_ds_info = mpData.three_ds_info;
}
```

**Step 4: Verify the full modified block looks correct**

After changes, the response-building section should look like:

```typescript
const responseData: Record<string, unknown> = {
  success: true,
  payment_id: paymentId,
  status: paymentStatus,
  status_detail: mpData.status_detail,
  order_id,
};

if (mpData.three_ds_info?.external_resource_url) {
  responseData.three_ds_info = mpData.three_ds_info;
}

if (payment_type === "pix" && ...) { ... }
if (payment_type === "boleto") { ... }
```

**Step 5: Deploy the edge function**

```bash
npx supabase functions deploy mp-process-payment
```

Expected: "Deployed mp-process-payment successfully"

**Step 6: Commit**

```bash
git add supabase/functions/mp-process-payment/index.ts
git commit -m "feat: add 3DS fields to mp-process-payment and return three_ds_info"
```

---

### Task 2: Extend TransparentPaymentResult type in the hook

**Files:**
- Modify: `src/hooks/checkout/useTransparentPayment.ts`

**Context:** The `three_ds_info` object from the edge function needs to flow through to the component. Only a type change is needed — `invokeEdgeFunction` already returns the raw data object.

**Step 1: Add three_ds_info to TransparentPaymentResult**

Find the `TransparentPaymentResult` interface (around line 36) and add:

```typescript
export interface TransparentPaymentResult {
  payment_id: number;
  status: string;
  status_detail?: string;
  order_id: string;
  three_ds_info?: {                        // ADD THIS
    external_resource_url: string;
    creq?: string;
    acs_url?: string;
  };
  qr_code?: string;
  qr_code_base64?: string;
  ticket_url?: string;
  barcode?: string;
}
```

**Step 2: Verify TypeScript compiles cleanly**

```bash
npx tsc --noEmit
```

Expected: no errors

**Step 3: Commit**

```bash
git add src/hooks/checkout/useTransparentPayment.ts
git commit -m "feat: add three_ds_info to TransparentPaymentResult type"
```

---

### Task 3: Create ThreeDsChallengeModal component (test first)

**Files:**
- Create: `src/components/checkout/ThreeDsChallengeModal.tsx`
- Create: `src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx`

**Context:** This component renders a fullscreen overlay with an iframe pointing at `challengeUrl`. It listens for `window.postMessage({ status: "COMPLETE" })` and calls `onComplete`. It has a 40-minute timeout calling `onTimeout`. It shows a loading spinner until the iframe fires `onLoad`.

**Step 1: Write the failing tests**

Create `src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx`:

```typescript
import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ThreeDsChallengeModal } from '../ThreeDsChallengeModal';

describe('ThreeDsChallengeModal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders iframe with the challenge URL', () => {
    const onComplete = vi.fn();
    const onTimeout = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={onTimeout}
      />
    );
    const iframe = screen.getByTitle('Autenticação 3DS');
    expect(iframe).toHaveAttribute('src', 'https://bank.example.com/3ds');
  });

  it('shows loading spinner initially', () => {
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={vi.fn()}
      />
    );
    expect(screen.getByText(/carregando/i)).toBeInTheDocument();
  });

  it('calls onComplete when postMessage status COMPLETE arrives', () => {
    const onComplete = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={vi.fn()}
      />
    );
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('does not call onComplete for unrelated postMessages', () => {
    const onComplete = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={vi.fn()}
      />
    );
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'OTHER' } }));
      window.dispatchEvent(new MessageEvent('message', { data: null }));
      window.dispatchEvent(new MessageEvent('message', { data: {} }));
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('calls onTimeout after 40 minutes', () => {
    const onTimeout = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={onTimeout}
      />
    );
    act(() => {
      vi.advanceTimersByTime(40 * 60 * 1000);
    });
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('removes event listener on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={vi.fn()}
      />
    );
    unmount();
    expect(removeEventListenerSpy).toHaveBeenCalledWith('message', expect.any(Function));
  });
});
```

**Step 2: Run tests — verify they fail**

```bash
npx vitest run src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx
```

Expected: FAIL — "Cannot find module '../ThreeDsChallengeModal'"

**Step 3: Implement ThreeDsChallengeModal**

Create `src/components/checkout/ThreeDsChallengeModal.tsx`:

```typescript
import React, { useEffect, useRef, useState } from 'react';

interface Props {
  challengeUrl: string;
  onComplete: () => void;
  onTimeout: () => void;
}

const TIMEOUT_MS = 40 * 60 * 1000; // 40 minutes — MP's limit

export const ThreeDsChallengeModal: React.FC<Props> = ({ challengeUrl, onComplete, onTimeout }) => {
  const [isLoading, setIsLoading] = useState(true);
  const onCompleteRef = useRef(onComplete);
  const onTimeoutRef = useRef(onTimeout);

  // Keep refs current without re-registering listeners
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onTimeoutRef.current = onTimeout; }, [onTimeout]);

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.status === 'COMPLETE') {
        onCompleteRef.current();
      }
    };

    window.addEventListener('message', handleMessage);
    const timer = setTimeout(() => onTimeoutRef.current(), TIMEOUT_MS);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(timer);
    };
  }, []); // only register once

  return (
    <div className="tds-modal__overlay">
      <div className="tds-modal__container">
        <p className="tds-modal__title">Autenticação do banco</p>
        <p className="tds-modal__subtitle">
          Complete a verificação solicitada pelo seu banco para confirmar o pagamento.
        </p>
        {isLoading && (
          <div className="tds-modal__loading">
            <span className="spinner" />
            <span>Carregando autenticação...</span>
          </div>
        )}
        <iframe
          title="Autenticação 3DS"
          src={challengeUrl}
          className="tds-modal__iframe"
          onLoad={() => setIsLoading(false)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </div>
  );
};
```

**Step 4: Run tests — verify they pass**

```bash
npx vitest run src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx
```

Expected: All 6 tests PASS

**Step 5: Add CSS for the modal**

Open `src/components/checkout/CheckoutPaymentStepV2.css` and append at the end:

```css
/* ── 3DS Challenge Modal ─────────────────────────────────────────────────── */
.tds-modal__overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.tds-modal__container {
  background: #fff;
  border-radius: 12px;
  padding: 24px;
  width: min(480px, 95vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tds-modal__title {
  font-size: 1.1rem;
  font-weight: 600;
  margin: 0;
  color: #1a1a1a;
}

.tds-modal__subtitle {
  font-size: 0.875rem;
  color: #666;
  margin: 0;
}

.tds-modal__loading {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.875rem;
  color: #888;
  padding: 8px 0;
}

.tds-modal__iframe {
  width: 100%;
  min-height: 400px;
  border: none;
  border-radius: 8px;
  flex: 1;
}
```

**Step 6: Commit**

```bash
git add src/components/checkout/ThreeDsChallengeModal.tsx \
        src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx \
        src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: add ThreeDsChallengeModal component with postMessage listener"
```

---

### Task 4: Wire 3DS flow into CheckoutPaymentStepV2 (test first)

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Create: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

**Context:** The component needs new state (`threeDsInfo`), a new handler (`handleChallengeComplete`) that polls the order, and conditional rendering of `<ThreeDsChallengeModal>`. Polling uses the Supabase client directly — import it from `@lib/supabase`.

**Step 1: Write failing tests**

Create `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`:

```typescript
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CheckoutPaymentStepV2 } from '@components/checkout/CheckoutPaymentStepV2';

// Mock contexts and hooks so we can control payment results
vi.mock('@contexts/CartContext', () => ({
  useCart: () => ({
    checkoutItems: [{ id: '1', productId: 'p1', quantity: 1, price: 100 }],
    checkoutTotalPrice: 100,
    removeFromCart: vi.fn(),
    setCheckoutScope: vi.fn(),
  }),
}));

vi.mock('@contexts/CheckoutContext', () => ({
  useCheckoutContext: () => ({
    state: { selectedAddressId: 'addr1', selectedShippingId: 'ship1', shippingCost: 10, discountAmount: 0, couponCode: null },
  }),
}));

vi.mock('@hooks/checkout', () => ({ useCheckout: () => ({ previousStep: vi.fn() }) }));
vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({ useCanTrackMetaPixel: () => false }));
vi.mock('@hooks/auth/use-auth-supabase', () => ({ useAuthSupabase: () => ({ user: { email: 'test@test.com' } }) }));
vi.mock('@utils/meta-pixel', () => ({ trackMetaPixelEvent: vi.fn() }));

const mockCreateOrder = vi.fn();
vi.mock('@hooks/checkout/useCreateOrder', () => ({
  useCreateOrder: () => ({ createOrder: mockCreateOrder, isLoading: false, error: null }),
}));

const mockProcessCardPayment = vi.fn();
vi.mock('@hooks/checkout/useTransparentPayment', () => ({
  useTransparentPayment: () => ({
    isSdkLoaded: true,
    processCardPayment: mockProcessCardPayment,
    processPixPayment: vi.fn(),
    processBoletoPayment: vi.fn(),
    isProcessing: false,
    error: null,
  }),
}));

// Mock supabase for polling
const mockSingle = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single: mockSingle }) }) }),
  },
}));

function renderComponent() {
  return render(
    <MemoryRouter>
      <CheckoutPaymentStepV2 />
    </MemoryRouter>
  );
}

async function fillCardFormAndSubmit() {
  await userEvent.type(screen.getByLabelText(/número do cartão/i), '4111 1111 1111 1111');
  await userEvent.type(screen.getByLabelText(/validade/i), '12/28');
  await userEvent.type(screen.getByLabelText(/cvv/i), '123');
  await userEvent.type(screen.getByLabelText(/nome no cartão/i), 'JOAO SILVA');
  await userEvent.type(screen.getByLabelText(/cpf do titular/i), '12345678909');
  await userEvent.click(screen.getByRole('button', { name: /pagar com cartão/i }));
}

describe('CheckoutPaymentStepV2 — 3DS flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateOrder.mockResolvedValue({ id: 'order-123' });
  });

  it('shows ThreeDsChallengeModal when payment returns pending_challenge', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => {
      expect(screen.getByTitle('Autenticação 3DS')).toBeInTheDocument();
    });
    expect(screen.getByTitle('Autenticação 3DS')).toHaveAttribute('src', 'https://bank.example.com/3ds');
  });

  it('shows success screen after challenge completes with PAID order', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    mockSingle.mockResolvedValue({ data: { payment_status: 'PAID' }, error: null });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    await waitFor(() => {
      expect(screen.getByText(/pedido confirmado/i)).toBeInTheDocument();
    });
  });

  it('shows rejected screen after challenge completes with FAILED order', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    mockSingle.mockResolvedValue({ data: { payment_status: 'FAILED' }, error: null });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    await waitFor(() => {
      expect(screen.getByText(/pagamento recusado/i)).toBeInTheDocument();
    });
  });

  it('shows pending_card screen when poll does not resolve in time', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    // Simulate slow webhook — order stays PENDING through all poll attempts
    mockSingle.mockResolvedValue({ data: { payment_status: 'PENDING' }, error: null });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    await waitFor(() => {
      expect(screen.getByText(/pagamento em análise/i)).toBeInTheDocument();
    });
  });
});
```

**Step 2: Run tests — verify they fail**

```bash
npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
```

Expected: FAIL — modal never appears, success never shown

**Step 3: Add threeDsInfo state and imports to CheckoutPaymentStepV2**

At the top of `CheckoutPaymentStepV2.tsx`, add the import:

```typescript
import { supabase } from '@lib/supabase';
import { ThreeDsChallengeModal } from './ThreeDsChallengeModal';
```

Inside the component, after the existing `useState` declarations, add:

```typescript
const [threeDsInfo, setThreeDsInfo] = useState<{ external_resource_url: string } | null>(null);
```

**Step 4: Add the sleep helper (module-level, above the component)**

Add this above the component function:

```typescript
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
```

**Step 5: Add handleChallengeComplete and handleChallengeTimeout**

Add these two functions inside the component, after `handleBoletoPayment`:

```typescript
const handleChallengeComplete = async () => {
  setThreeDsInfo(null);
  if (!createdOrderId) return;

  for (let i = 0; i < 3; i++) {
    const { data } = await supabase
      .from('orders')
      .select('payment_status')
      .eq('id', createdOrderId)
      .single();

    if (data?.payment_status === 'PAID') {
      handleSuccess({ payment_id: 0, status: 'approved', order_id: createdOrderId });
      setPaymentResult({ type: 'success', data: { payment_id: 0, status: 'approved', order_id: createdOrderId } });
      return;
    }
    if (data?.payment_status === 'FAILED') {
      setPaymentResult({ type: 'rejected', data: { payment_id: 0, status: 'rejected', order_id: createdOrderId } });
      return;
    }
    if (i < 2) await sleep(2000);
  }

  // Fallback: webhook is slow, let order page reflect the final state
  setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId } });
};

const handleChallengeTimeout = () => {
  setThreeDsInfo(null);
  setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId ?? '' } });
};
```

**Step 6: Update handleCardPayment to detect pending_challenge**

Inside `handleCardPayment`, replace the current result mapping block:

```typescript
// BEFORE:
if (result.status === 'approved') {
  handleSuccess(result);
  setPaymentResult({ type: 'success', data: result });
} else if (result.status === 'rejected') {
  setPaymentResult({ type: 'rejected', data: result });
} else {
  setPaymentResult({ type: 'pending_card', data: result });
}

// AFTER:
if (result.status === 'approved') {
  handleSuccess(result);
  setPaymentResult({ type: 'success', data: result });
} else if (result.status === 'rejected') {
  setPaymentResult({ type: 'rejected', data: result });
} else if (result.status_detail === 'pending_challenge' && result.three_ds_info?.external_resource_url) {
  setThreeDsInfo(result.three_ds_info);
} else {
  setPaymentResult({ type: 'pending_card', data: result });
}
```

**Step 7: Render ThreeDsChallengeModal conditionally**

In the JSX return of the component, just before the closing `</div>` of the main form container, add:

```tsx
{threeDsInfo && (
  <ThreeDsChallengeModal
    challengeUrl={threeDsInfo.external_resource_url}
    onComplete={handleChallengeComplete}
    onTimeout={handleChallengeTimeout}
  />
)}
```

**Step 8: Run tests — verify they pass**

```bash
npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
```

Expected: All 4 tests PASS

**Step 9: Run full test suite to check for regressions**

```bash
npx vitest run
```

Expected: All existing tests still pass

**Step 10: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx \
        src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat: wire 3DS challenge flow into CheckoutPaymentStepV2"
```

---

### Task 5: Deploy edge function and smoke test

**Step 1: Confirm edge function was deployed in Task 1**

If not yet deployed, run:

```bash
npx supabase functions deploy mp-process-payment
```

**Step 2: Build the frontend to check for TypeScript errors**

```bash
npm run build
```

Expected: Build succeeds with no TypeScript errors

**Step 3: Manual smoke test — credit card (regression check)**

Run dev server (`npm run dev`), attempt a credit card payment:
- Should proceed exactly as before (no 3DS modal, approved/rejected/pending_card as expected)
- `three_d_secure_mode: "optional"` is safe for credit cards — MP will skip 3DS if not needed

**Step 4: Commit final build verification**

```bash
git add -p  # stage any build artifacts if applicable
git commit -m "feat: complete 3DS debit card support — deploy and verify"
```

---

## Summary of All Changed Files

| File | Change |
|---|---|
| `supabase/functions/mp-process-payment/index.ts` | Add 3DS payload fields, pass three_ds_info in response |
| `src/hooks/checkout/useTransparentPayment.ts` | Add three_ds_info to TransparentPaymentResult type |
| `src/components/checkout/ThreeDsChallengeModal.tsx` | New: iframe modal with postMessage listener |
| `src/components/checkout/__tests__/ThreeDsChallengeModal.test.tsx` | New: component tests |
| `src/components/checkout/CheckoutPaymentStepV2.css` | Add modal overlay styles |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Wire 3DS state, handlers, modal render |
| `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` | New: integration tests for 3DS flow |

## Known Limitations

- The `payment_id: 0` in `handleChallengeComplete`'s result objects is a placeholder — the actual payment ID is stored in the order record and not needed for the result screen. If needed in the future, pass it through `three_ds_info` or fetch it from the polled order.
- Polling waits 2s between attempts. In practice, the webhook arrives within ~1s of the postMessage COMPLETE, so the first poll should succeed.
