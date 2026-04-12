# Design: 3DS Debit Card Support — Mercado Pago Transparent Checkout

**Date:** 2026-03-05
**Status:** Approved
**Scope:** Enable 3DS authentication flow for debit card payments in CheckoutPaymentStepV2

---

## Problem

Debit card payments via Mercado Pago Transparent Checkout require 3DS (3D Secure) authentication. Currently the implementation:
1. Does not send `three_d_secure_mode: "optional"` in the payment payload, causing MP to reject debit cards
2. Has no challenge UI — when MP returns `pending_challenge`, no iframe is shown
3. Result: payment set to PENDING, webhook quickly marks it FAILED, user sees "pagamento failed" on order page

Confirmed via Supabase logs: both recent debit card attempts returned HTTP 200 from `mp-process-payment` with `status: "pending"` (or immediate `rejected`), then webhooks marked them FAILED within seconds.

---

## Solution

Implement the MP 3DS challenge flow inline in the checkout page:

1. Send `three_d_secure_mode: "optional"` and `binary_mode: false` with all card payments
2. Detect `status_detail: "pending_challenge"` in the response
3. Open an iframe modal with `three_ds_info.external_resource_url`
4. Listen for `postMessage { status: "COMPLETE" }` from the iframe
5. Poll order status (up to 3×, 2s apart) to confirm PAID/FAILED
6. Map to existing success/rejected/pending result screens
7. On success, redirect to `/user/orders/{id}`

---

## Architecture

```
handleCardPayment()
    │
    ├─ result.status_detail === "pending_challenge"
    │       └─ setThreeDsInfo(result.three_ds_info)
    │               └─ renders <ThreeDsChallengeModal>
    │                       └─ postMessage COMPLETE
    │                               └─ handleChallengeComplete()
    │                                       └─ poll Supabase orders
    │                                               └─ success / rejected / pending_card
    │
    ├─ result.status === "approved"   → success screen → navigate to order
    ├─ result.status === "rejected"   → rejected screen (retry available)
    └─ result.status === "pending"    → pending_card screen (non-3DS pending)
```

---

## Files Changed

### 1. `supabase/functions/mp-process-payment/index.ts`
- Add `three_d_secure_mode: "optional"` and `binary_mode: false` to card payment payload
- Pass `three_ds_info` from MP response back to client in `responseData`
- No change to order status logic (PENDING covers `pending_challenge` correctly)

### 2. `src/hooks/checkout/useTransparentPayment.ts`
- Add `three_ds_info?: { external_resource_url: string }` to `TransparentPaymentResult`
- No logic changes — the field flows through automatically from `invokeEdgeFunction`

### 3. `src/components/checkout/ThreeDsChallengeModal.tsx` (new file)
- Props: `challengeUrl: string`, `onComplete: () => void`, `onTimeout: () => void`
- Renders fullscreen overlay modal with iframe
- Registers `window.addEventListener("message")` — checks `e.data?.status === "COMPLETE"`
- 40-minute timeout calls `onTimeout`
- Loading spinner while iframe loads

### 4. `src/components/checkout/CheckoutPaymentStepV2.tsx`
- New state: `threeDsInfo: { external_resource_url: string } | null`
- In `handleCardPayment`: detect `pending_challenge`, set `threeDsInfo`
- New `handleChallengeComplete()`: dismiss modal, poll Supabase `orders` (3 attempts, 2s apart), map to result screens
- New `handleChallengeTimeout()`: dismiss modal, set `pending_card` result (webhook will resolve)
- Render `<ThreeDsChallengeModal>` when `threeDsInfo` is set

---

## 3DS Payload Details (from MP docs)

**Request additions:**
```json
{
  "three_d_secure_mode": "optional",
  "binary_mode": false
}
```

**Response when challenge required:**
```json
{
  "status": "pending",
  "status_detail": "pending_challenge",
  "three_ds_info": {
    "external_resource_url": "https://...",
    "creq": "...",
    "acs_url": "...",
    "threeds_server_transaction_id": "...",
    "ds_transaction_id": "..."
  }
}
```

**postMessage from iframe on completion:**
```json
{ "status": "COMPLETE" }
```

---

## Error Handling

| Scenario | Handling |
|---|---|
| 3DS rejected by bank | Poll finds FAILED → rejected screen with retry |
| 3DS timeout (40min) | `onTimeout` → `pending_card` screen, webhook resolves eventually |
| Poll never finds PAID/FAILED | After 3 attempts → fallback to `pending_card` screen |
| Non-3DS debit rejection | Existing `rejected` screen (MP returns `rejected` immediately) |
| Credit card (no 3DS needed) | `three_d_secure_mode: "optional"` is safe — MP skips challenge if not needed |

---

## Non-Goals
- No changes to Pix or Boleto flows
- No 3DS for the legacy Checkout Preference flow (`mp-create-preference`)
- No changes to the webhook handler (`mp-webhook-2-0`) — already handles PAID/FAILED correctly
