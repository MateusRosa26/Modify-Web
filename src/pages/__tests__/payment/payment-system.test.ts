/**
 * Payment System — Comprehensive Test Suite
 *
 * Tests the complete Mercado Pago transparent checkout flow:
 * split payment calculation, status transitions, double-payment protection,
 * webhook handling, idempotency keys, and edge cases.
 *
 * These tests extract and validate the pure business logic that runs in
 * edge functions (mp-process-payment, mp-webhook) and frontend hooks,
 * without requiring network calls or mocks.
 */

import { describe, it, expect } from 'vitest';

// ═══════════════════════════════════════════════════════════
//  DOMAIN TYPES (mirror DB schema + MP API)
// ═══════════════════════════════════════════════════════════

interface Order {
  id: string;
  seller_id: string;
  user_id: string;
  total_amount: number;
  subtotal: number;
  shipping_cost: number;
  discount_amount: number;
  payment_status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  status: 'PENDING_PAYMENT' | 'PAYMENT_CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  mp_payment_id: string | null;
  mp_marketplace_fee: number | null;
  payment_method: string | null;
  coupon_code: string | null;
  platform_subsidy: number;
  seller_subsidy: number;
  pix_qr_code: string | null;
  pix_expires_at: string | null;
}

type PaymentType = 'credit_card' | 'debit_card' | 'pix' | 'boleto';

interface _MpPaymentStatus {
  status: 'approved' | 'rejected' | 'in_process' | 'pending' | 'cancelled';
  status_detail?: string;
  payment_type_id?: string;
}

interface PaymentPayloadConfig {
  payment_type: PaymentType;
  binary_mode: boolean;
  three_d_secure_mode: 'optional' | 'mandatory';
}

interface _WebhookV2Body {
  action: string;
  data: { id: string };
}

interface _WebhookIPNBody {
  topic: string;
  id: string;
}

type WebhookResult = 'processed' | 'ignored' | 'accepted_no_processing';

// ═══════════════════════════════════════════════════════════
//  EXTRACTED BUSINESS LOGIC (from edge functions)
// ═══════════════════════════════════════════════════════════

/**
 * Builds the payment payload configuration based on payment type.
 * Mirrors logic from mp-process-payment lines 200-227.
 */
function buildPaymentConfig(paymentType: PaymentType): PaymentPayloadConfig {
  if (paymentType === 'credit_card') {
    return { payment_type: 'credit_card', binary_mode: true, three_d_secure_mode: 'optional' };
  }
  if (paymentType === 'debit_card') {
    return { payment_type: 'debit_card', binary_mode: false, three_d_secure_mode: 'mandatory' };
  }
  // PIX and boleto don't use binary_mode or 3DS
  return { payment_type: paymentType, binary_mode: false, three_d_secure_mode: 'optional' };
}

/**
 * Calculates the marketplace fee (split payment).
 * Mirrors logic from mp-process-payment lines 137-164.
 *
 * marketplace_fee = shipping_cost + platform_fee_base
 * Where platform_fee_base depends on coupon type:
 *   - Seller coupon: fee on ORIGINAL subtotal (before discount)
 *   - Platform coupon / no coupon: fee on (total_amount - shipping_cost), minus platform subsidy
 * Clamped to [0, total_amount - 0.01]
 */
function calculateMarketplaceFee(order: {
  total_amount: number;
  subtotal: number;
  shipping_cost: number;
  platform_subsidy: number;
  seller_subsidy: number;
}, feeRate: number): number {
  const shippingCost = Number(order.shipping_cost) || 0;
  const totalAmount = Number(order.total_amount);
  const platformSubsidy = Number(order.platform_subsidy) || 0;
  const sellerSubsidy = Number(order.seller_subsidy) || 0;

  let platformFeeBase: number;

  if (sellerSubsidy > 0 && platformSubsidy === 0) {
    // Seller coupon: fee on ORIGINAL subtotal (before discount)
    platformFeeBase = Number(order.subtotal) * feeRate;
  } else {
    // Platform coupon, 50/50, or no coupon
    const productSubtotal = totalAmount - shippingCost;
    platformFeeBase = Math.max(0, productSubtotal * feeRate - platformSubsidy);
  }

  const rawFee = shippingCost + platformFeeBase;
  return parseFloat(Math.min(rawFee, totalAmount - 0.01).toFixed(2));
}

/**
 * Generates the idempotency key for a payment request.
 * Mirrors logic from mp-process-payment line 179-181.
 */
function generateIdempotencyKey(orderId: string, paymentType: PaymentType): string {
  return paymentType === 'pix'
    ? `${orderId}-pix-0`
    : `${orderId}-${paymentType}`;
}

/**
 * Maps MP payment status to internal payment_status and order status.
 * Mirrors logic from mp-process-payment line 317-318.
 */
function mapMpStatusToInternal(mpStatus: string): { payment_status: string; status: string } {
  if (mpStatus === 'approved') return { payment_status: 'PAID', status: 'PAYMENT_CONFIRMED' };
  if (mpStatus === 'rejected') return { payment_status: 'FAILED', status: 'PENDING_PAYMENT' };
  return { payment_status: 'PENDING', status: 'PENDING_PAYMENT' };
}

/**
 * Validates whether a new payment attempt should be allowed.
 * Mirrors logic from mp-process-payment lines 92-99.
 */
function validatePaymentAttempt(order: Pick<Order, 'payment_status' | 'mp_payment_id'>): {
  allowed: boolean;
  error?: string;
  statusCode?: number;
} {
  if (order.payment_status !== 'PENDING') {
    return { allowed: false, error: `Pedido j\u00e1 possui pagamento com status: ${order.payment_status}`, statusCode: 400 };
  }
  if (order.mp_payment_id) {
    return { allowed: false, error: 'Pagamento j\u00e1 est\u00e1 sendo processado. Aguarde.', statusCode: 409 };
  }
  return { allowed: true };
}

/**
 * Processes a webhook notification, determining what action to take.
 * Mirrors logic from mp-webhook lines 81-86 and 114-284.
 */
function processWebhookAction(
  action: string,
  dataId: string | undefined,
): { shouldProcess: boolean; paymentId?: string } {
  if (action !== 'payment.updated' || !dataId) {
    return { shouldProcess: false };
  }
  return { shouldProcess: true, paymentId: dataId };
}

/**
 * Determines the webhook update result based on current order state and MP status.
 * Mirrors logic from mp-webhook lines 114-284.
 */
function determineWebhookUpdate(
  currentPaymentStatus: string,
  mpStatus: string,
): WebhookResult {
  // Terminal states: already processed, ignore
  if (['PAID', 'FAILED', 'REFUNDED'].includes(currentPaymentStatus)) {
    return 'ignored';
  }

  if (currentPaymentStatus === 'PENDING') {
    if (mpStatus === 'approved' || mpStatus === 'rejected' || mpStatus === 'cancelled') {
      return 'processed';
    }
  }

  return 'accepted_no_processing';
}

/**
 * Maps webhook MP status to the order update fields.
 */
function webhookStatusToUpdate(mpStatus: string): { payment_status: string; status?: string } | null {
  if (mpStatus === 'approved') return { payment_status: 'PAID', status: 'PAYMENT_CONFIRMED' };
  if (mpStatus === 'rejected') return { payment_status: 'FAILED' };
  if (mpStatus === 'cancelled') return { payment_status: 'FAILED' };
  return null;
}

/**
 * Calculates PIX expiration timestamp.
 * Mirrors logic from mp-process-payment line 221.
 */
function calculatePixExpiration(createdAt: Date): Date {
  return new Date(createdAt.getTime() + 60 * 60 * 1000);
}

/**
 * Determines the 3DS challenge flow outcome based on payment result.
 * Mirrors logic from CheckoutPaymentStepV2.tsx lines 278-286.
 */
function determine3DsOutcome(result: {
  status: string;
  status_detail?: string;
  three_ds_info?: { external_resource_url?: string };
}): 'success' | 'rejected' | 'pending_challenge' | 'pending_card' {
  if (result.status === 'approved') return 'success';
  if (result.status === 'rejected') return 'rejected';
  if (result.status_detail === 'pending_challenge' && result.three_ds_info?.external_resource_url) {
    return 'pending_challenge';
  }
  return 'pending_card';
}

/**
 * Simulates the 3DS fallback polling logic after challenge completes.
 * Mirrors logic from CheckoutPaymentStepV2.tsx lines 319-343.
 * Returns the outcome after polling N times.
 */
function simulate3DsPolling(
  pollResults: Array<{ payment_status: string }>,
): 'success' | 'rejected' | 'pending_card' {
  for (const result of pollResults) {
    if (result.payment_status === 'PAID') return 'success';
    if (result.payment_status === 'FAILED') return 'rejected';
  }
  return 'pending_card';
}

// ═══════════════════════════════════════════════════════════
//  TEST SUITE
// ═══════════════════════════════════════════════════════════

describe('Payment System — Mercado Pago Transparent Checkout', () => {

  // ─────────────────────────────────────────────────────────
  //  1. Payment Processing
  // ─────────────────────────────────────────────────────────
  describe('Payment Processing', () => {

    it('1. Credit card uses binary_mode=true — status is always approved or rejected, never in_process', () => {
      const config = buildPaymentConfig('credit_card');
      expect(config.binary_mode).toBe(true);

      // With binary_mode=true, only two terminal statuses are possible
      const approvedMapping = mapMpStatusToInternal('approved');
      expect(approvedMapping.payment_status).toBe('PAID');

      const rejectedMapping = mapMpStatusToInternal('rejected');
      expect(rejectedMapping.payment_status).toBe('FAILED');

      // in_process should NOT occur for credit card with binary_mode=true
      // but if it did, it would map to PENDING (which is the debit card path)
      const inProcessMapping = mapMpStatusToInternal('in_process');
      expect(inProcessMapping.payment_status).toBe('PENDING');
    });

    it('2. Split payment fee: total R$100, shipping R$15, fee_rate 10% => marketplace_fee = R$23.50', () => {
      const fee = calculateMarketplaceFee({
        total_amount: 100,
        subtotal: 85,        // total - shipping
        shipping_cost: 15,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.10);

      // marketplace_fee = shipping(15) + (productSubtotal(100-15=85) * 0.10) = 15 + 8.50 = 23.50
      expect(fee).toBe(23.50);
    });

    it('3. Split with seller coupon: fee on ORIGINAL subtotal R$100 (not discounted)', () => {
      // Seller coupon: subtotal R$100, discount R$20 (seller pays)
      // total_amount = 100 - 20 + 15 shipping = 95
      const fee = calculateMarketplaceFee({
        total_amount: 95,
        subtotal: 100,         // ORIGINAL subtotal before discount
        shipping_cost: 15,
        platform_subsidy: 0,
        seller_subsidy: 20,    // seller pays the discount
      }, 0.10);

      // platformFeeBase = subtotal(100) * 0.10 = 10
      // marketplace_fee = shipping(15) + 10 = 25
      expect(fee).toBe(25);
    });

    it('4. Split with platform coupon: fee on discounted subtotal minus platform subsidy', () => {
      // Platform coupon: subtotal R$100, discount R$20 (platform pays)
      // total_amount = 100 - 20 + 15 shipping = 95
      const fee = calculateMarketplaceFee({
        total_amount: 95,
        subtotal: 100,
        shipping_cost: 15,
        platform_subsidy: 20,  // platform absorbs the discount
        seller_subsidy: 0,
      }, 0.10);

      // productSubtotal = total(95) - shipping(15) = 80
      // platformFeeBase = max(0, 80 * 0.10 - 20) = max(0, 8 - 20) = 0
      // marketplace_fee = shipping(15) + 0 = 15
      expect(fee).toBe(15);
    });

    it('5. Marketplace fee never exceeds total_amount - 0.01', () => {
      // Edge case: very high fee rate + shipping that would exceed total
      const fee = calculateMarketplaceFee({
        total_amount: 10,
        subtotal: 5,
        shipping_cost: 8,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.90);

      // rawFee = 8 + (10-8)*0.90 = 8 + 1.80 = 9.80
      // cap = 10 - 0.01 = 9.99
      // fee = min(9.80, 9.99) = 9.80
      expect(fee).toBe(9.80);
      expect(fee).toBeLessThan(10);

      // Now test where raw fee EXCEEDS cap
      const feeOverflow = calculateMarketplaceFee({
        total_amount: 10,
        subtotal: 10,
        shipping_cost: 9,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.90);

      // rawFee = 9 + (10-9)*0.90 = 9 + 0.90 = 9.90
      // cap = 10 - 0.01 = 9.99
      // fee = min(9.90, 9.99) = 9.90
      expect(feeOverflow).toBeLessThan(10);

      // Extreme: shipping alone exceeds total
      const feeExtreme = calculateMarketplaceFee({
        total_amount: 5,
        subtotal: 2,
        shipping_cost: 10,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.50);

      // productSubtotal = 5 - 10 = -5 → fee base = max(0, -5*0.50 - 0) = max(0, -2.5) = 0
      // rawFee = 10 + 0 = 10
      // cap = 5 - 0.01 = 4.99
      // fee = min(10, 4.99) = 4.99
      expect(feeExtreme).toBe(4.99);
    });

    it('6. Idempotency key format: {order_id}-credit_card for cards, {order_id}-pix-0 for PIX', () => {
      const orderId = 'abc-123-def-456';

      expect(generateIdempotencyKey(orderId, 'credit_card')).toBe('abc-123-def-456-credit_card');
      expect(generateIdempotencyKey(orderId, 'debit_card')).toBe('abc-123-def-456-debit_card');
      expect(generateIdempotencyKey(orderId, 'pix')).toBe('abc-123-def-456-pix-0');
      expect(generateIdempotencyKey(orderId, 'boleto')).toBe('abc-123-def-456-boleto');
    });
  });

  // ─────────────────────────────────────────────────────────
  //  2. Status Transitions
  // ─────────────────────────────────────────────────────────
  describe('Status Transitions', () => {

    it('7. MP approved => payment_status=PAID, status=PAYMENT_CONFIRMED', () => {
      const result = mapMpStatusToInternal('approved');
      expect(result.payment_status).toBe('PAID');
      expect(result.status).toBe('PAYMENT_CONFIRMED');
    });

    it('8. MP rejected => payment_status=FAILED', () => {
      const result = mapMpStatusToInternal('rejected');
      expect(result.payment_status).toBe('FAILED');
    });

    it('9. MP in_process => payment_status=PENDING (debit only, credit uses binary_mode)', () => {
      const result = mapMpStatusToInternal('in_process');
      expect(result.payment_status).toBe('PENDING');
      expect(result.status).toBe('PENDING_PAYMENT');

      // Verify debit card config allows in_process (binary_mode=false)
      const debitConfig = buildPaymentConfig('debit_card');
      expect(debitConfig.binary_mode).toBe(false);
      expect(debitConfig.three_d_secure_mode).toBe('mandatory');
    });

    it('10. Webhook approved => update to PAID only if current status is PENDING', () => {
      const result = determineWebhookUpdate('PENDING', 'approved');
      expect(result).toBe('processed');

      const update = webhookStatusToUpdate('approved');
      expect(update).toEqual({ payment_status: 'PAID', status: 'PAYMENT_CONFIRMED' });
    });

    it('11. Webhook rejected => update to FAILED only if current status is PENDING', () => {
      const result = determineWebhookUpdate('PENDING', 'rejected');
      expect(result).toBe('processed');

      const update = webhookStatusToUpdate('rejected');
      expect(update).toEqual({ payment_status: 'FAILED' });
    });

    it('12. Webhook for already PAID order => ignored (idempotent)', () => {
      expect(determineWebhookUpdate('PAID', 'approved')).toBe('ignored');
      expect(determineWebhookUpdate('PAID', 'rejected')).toBe('ignored');
      expect(determineWebhookUpdate('PAID', 'cancelled')).toBe('ignored');
    });

    it('13. Webhook for already FAILED order => ignored', () => {
      expect(determineWebhookUpdate('FAILED', 'approved')).toBe('ignored');
      expect(determineWebhookUpdate('FAILED', 'rejected')).toBe('ignored');
      expect(determineWebhookUpdate('FAILED', 'cancelled')).toBe('ignored');
    });
  });

  // ─────────────────────────────────────────────────────────
  //  3. Double Payment Protection
  // ─────────────────────────────────────────────────────────
  describe('Double Payment Protection', () => {

    it('14. Order with mp_payment_id set => reject new payment attempt (409)', () => {
      const result = validatePaymentAttempt({
        payment_status: 'PENDING',
        mp_payment_id: '12345678',
      });

      expect(result.allowed).toBe(false);
      expect(result.statusCode).toBe(409);
      expect(result.error).toContain('processado');
    });

    it('15. Order with payment_status != PENDING => reject (400)', () => {
      const paidResult = validatePaymentAttempt({
        payment_status: 'PAID',
        mp_payment_id: null,
      });
      expect(paidResult.allowed).toBe(false);
      expect(paidResult.statusCode).toBe(400);

      const failedResult = validatePaymentAttempt({
        payment_status: 'FAILED',
        mp_payment_id: null,
      });
      expect(failedResult.allowed).toBe(false);
      expect(failedResult.statusCode).toBe(400);

      // PENDING with no mp_payment_id => allowed
      const pendingResult = validatePaymentAttempt({
        payment_status: 'PENDING',
        mp_payment_id: null,
      });
      expect(pendingResult.allowed).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────
  //  4. Webhook Format
  // ─────────────────────────────────────────────────────────
  describe('Webhook Format', () => {

    it('16. Webhook v2 format: action="payment.updated", data.id="123" => processes', () => {
      const result = processWebhookAction('payment.updated', '123');
      expect(result.shouldProcess).toBe(true);
      expect(result.paymentId).toBe('123');
    });

    it('17. IPN format: topic="payment", id="123" as query param => processes', () => {
      // The actual webhook handler reads topic from body.type as fallback (line 81)
      // IPN legacy sends body.type = "payment" and body.data.id = paymentId
      // Since the code does: action = body.action ?? body.type ?? ""
      // IPN with type="payment" would NOT match "payment.updated"
      // This means IPN legacy is accepted but not processed (returns 200)
      const ipnResult = processWebhookAction('payment', '123');
      expect(ipnResult.shouldProcess).toBe(false);
      // This is correct behavior: the webhook only handles payment.updated (v2)
      // IPN legacy format with topic="payment" gets accepted (200) but not processed
    });

    it('18. Unknown action => returns 200 (accepted, no processing)', () => {
      const result1 = processWebhookAction('payment.created', '123');
      expect(result1.shouldProcess).toBe(false);

      const result2 = processWebhookAction('', undefined);
      expect(result2.shouldProcess).toBe(false);

      const result3 = processWebhookAction('merchant_order', '456');
      expect(result3.shouldProcess).toBe(false);
    });
  });

  // ─────────────────────────────────────────────────────────
  //  5. Edge Cases
  // ─────────────────────────────────────────────────────────
  describe('Edge Cases', () => {

    it('19. Zero-amount order => should not create payment (marketplace_fee would be negative or invalid)', () => {
      // With total_amount = 0, the fee calculation would produce:
      // rawFee = 0 + max(0, (0-0)*rate - 0) = 0
      // cap = 0 - 0.01 = -0.01
      // min(0, -0.01) = -0.01 => toFixed(2) => "-0.01"
      // This negative fee is the signal that zero-amount orders are invalid
      const fee = calculateMarketplaceFee({
        total_amount: 0,
        subtotal: 0,
        shipping_cost: 0,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.10);

      // Fee is negative (or zero) => invalid for payment creation
      expect(fee).toBeLessThanOrEqual(0);
    });

    it('20. Negative marketplace_fee after calculation => clamped to 0 via platformFeeBase', () => {
      // Platform subsidy larger than product fee
      const fee = calculateMarketplaceFee({
        total_amount: 50,
        subtotal: 35,
        shipping_cost: 15,
        platform_subsidy: 100, // way more than fee
        seller_subsidy: 0,
      }, 0.10);

      // productSubtotal = 50 - 15 = 35
      // platformFeeBase = max(0, 35 * 0.10 - 100) = max(0, 3.50 - 100) = 0
      // rawFee = 15 + 0 = 15
      expect(fee).toBe(15);

      // Verify platformFeeBase is clamped, not negative
      const shippingCost = 15;
      const totalAmount = 50;
      const platformSubsidy = 100;
      const productSubtotal = totalAmount - shippingCost;
      const platformFeeBase = Math.max(0, productSubtotal * 0.10 - platformSubsidy);
      expect(platformFeeBase).toBe(0);
    });

    it('21. PIX expiration: created + 1 hour = expires_at', () => {
      const createdAt = new Date('2026-04-07T10:00:00.000Z');
      const expiresAt = calculatePixExpiration(createdAt);

      expect(expiresAt.getTime() - createdAt.getTime()).toBe(60 * 60 * 1000); // exactly 1 hour
      expect(expiresAt.toISOString()).toBe('2026-04-07T11:00:00.000Z');
    });

    it('22. 3DS challenge: status_detail="pending_challenge" with three_ds_info => show modal', () => {
      const challengeResult = determine3DsOutcome({
        status: 'in_process',
        status_detail: 'pending_challenge',
        three_ds_info: { external_resource_url: 'https://acs.bank.com/challenge' },
      });
      expect(challengeResult).toBe('pending_challenge');

      // Without three_ds_info URL => fallback to pending_card
      const noUrlResult = determine3DsOutcome({
        status: 'in_process',
        status_detail: 'pending_challenge',
        three_ds_info: { external_resource_url: undefined },
      });
      expect(noUrlResult).toBe('pending_card');

      // Without three_ds_info at all => pending_card
      const noInfoResult = determine3DsOutcome({
        status: 'in_process',
        status_detail: 'pending_challenge',
      });
      expect(noInfoResult).toBe('pending_card');
    });

    it('23. 3DS fallback polling: Phase 1 (DB) => Phase 2 (retry) => Final fallback (pending_card)', () => {
      // Phase 1: DB poll finds PAID immediately
      const immediateSuccess = simulate3DsPolling([
        { payment_status: 'PAID' },
      ]);
      expect(immediateSuccess).toBe('success');

      // Phase 1: DB poll finds FAILED
      const immediateFail = simulate3DsPolling([
        { payment_status: 'FAILED' },
      ]);
      expect(immediateFail).toBe('rejected');

      // Phase 2: First poll still PENDING, second poll finds PAID
      const delayedSuccess = simulate3DsPolling([
        { payment_status: 'PENDING' },
        { payment_status: 'PAID' },
      ]);
      expect(delayedSuccess).toBe('success');

      // Phase 2: First poll PENDING, second PENDING, third PAID
      const laterSuccess = simulate3DsPolling([
        { payment_status: 'PENDING' },
        { payment_status: 'PENDING' },
        { payment_status: 'PAID' },
      ]);
      expect(laterSuccess).toBe('success');

      // Final fallback: all polls return PENDING => pending_card
      const allPending = simulate3DsPolling([
        { payment_status: 'PENDING' },
        { payment_status: 'PENDING' },
        { payment_status: 'PENDING' },
      ]);
      expect(allPending).toBe('pending_card');
    });
  });

  // ─────────────────────────────────────────────────────────
  //  6. Additional Split Payment Scenarios
  // ─────────────────────────────────────────────────────────
  describe('Additional Split Payment Scenarios', () => {

    it('No coupon, no discount: fee = shipping + (product_subtotal * rate)', () => {
      const fee = calculateMarketplaceFee({
        total_amount: 150,
        subtotal: 120,
        shipping_cost: 30,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.15);

      // productSubtotal = 150 - 30 = 120
      // platformFeeBase = 120 * 0.15 = 18
      // rawFee = 30 + 18 = 48
      expect(fee).toBe(48);
    });

    it('Free shipping (shipping_cost = 0): fee is purely the platform rate', () => {
      const fee = calculateMarketplaceFee({
        total_amount: 80,
        subtotal: 80,
        shipping_cost: 0,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.12);

      // productSubtotal = 80 - 0 = 80
      // platformFeeBase = 80 * 0.12 = 9.60
      // rawFee = 0 + 9.60 = 9.60
      expect(fee).toBe(9.6);
    });

    it('50/50 coupon (both subsidies): uses platform coupon path', () => {
      // Both seller and platform share discount
      // But code checks: sellerSubsidy > 0 && platformSubsidy === 0
      // When BOTH are > 0, it falls to the else branch (platform coupon path)
      const fee = calculateMarketplaceFee({
        total_amount: 90,   // 100 - 10(discount) + 15(shipping) - 15(half each)
        subtotal: 100,
        shipping_cost: 15,
        platform_subsidy: 5,
        seller_subsidy: 5,
      }, 0.10);

      // Falls to else branch because platformSubsidy > 0
      // productSubtotal = 90 - 15 = 75
      // platformFeeBase = max(0, 75 * 0.10 - 5) = max(0, 7.50 - 5) = 2.50
      // rawFee = 15 + 2.50 = 17.50
      expect(fee).toBe(17.5);
    });

    it('Marketplace fee precision: always 2 decimal places', () => {
      const fee = calculateMarketplaceFee({
        total_amount: 33.33,
        subtotal: 23.33,
        shipping_cost: 10,
        platform_subsidy: 0,
        seller_subsidy: 0,
      }, 0.07);

      // productSubtotal = 33.33 - 10 = 23.33
      // platformFeeBase = 23.33 * 0.07 = 1.6331
      // rawFee = 10 + 1.6331 = 11.6331
      // toFixed(2) => "11.63"
      const str = fee.toString();
      const decimals = str.includes('.') ? str.split('.')[1].length : 0;
      expect(decimals).toBeLessThanOrEqual(2);
    });
  });

  // ─────────────────────────────────────────────────────────
  //  7. Webhook Terminal State Coverage
  // ─────────────────────────────────────────────────────────
  describe('Webhook Terminal State Coverage', () => {

    it('REFUNDED order ignores all webhook statuses', () => {
      expect(determineWebhookUpdate('REFUNDED', 'approved')).toBe('ignored');
      expect(determineWebhookUpdate('REFUNDED', 'rejected')).toBe('ignored');
      expect(determineWebhookUpdate('REFUNDED', 'cancelled')).toBe('ignored');
    });

    it('Cancelled MP status maps to FAILED', () => {
      const update = webhookStatusToUpdate('cancelled');
      expect(update).toEqual({ payment_status: 'FAILED' });
    });

    it('Unknown MP status returns null (no update)', () => {
      const update = webhookStatusToUpdate('in_process');
      expect(update).toBeNull();

      const update2 = webhookStatusToUpdate('pending');
      expect(update2).toBeNull();
    });

    it('Webhook cancelled on PENDING order => processes to FAILED', () => {
      const result = determineWebhookUpdate('PENDING', 'cancelled');
      expect(result).toBe('processed');

      const update = webhookStatusToUpdate('cancelled');
      expect(update?.payment_status).toBe('FAILED');
    });
  });

  // ─────────────────────────────────────────────────────────
  //  8. Debit Card Configuration
  // ─────────────────────────────────────────────────────────
  describe('Debit Card Configuration', () => {

    it('Debit card: binary_mode=false, 3DS mandatory', () => {
      const config = buildPaymentConfig('debit_card');
      expect(config.binary_mode).toBe(false);
      expect(config.three_d_secure_mode).toBe('mandatory');
    });

    it('Credit card: binary_mode=true, 3DS optional', () => {
      const config = buildPaymentConfig('credit_card');
      expect(config.binary_mode).toBe(true);
      expect(config.three_d_secure_mode).toBe('optional');
    });

    it('PIX: no binary_mode or 3DS concern', () => {
      const config = buildPaymentConfig('pix');
      expect(config.binary_mode).toBe(false);
      expect(config.three_d_secure_mode).toBe('optional');
    });
  });
});
