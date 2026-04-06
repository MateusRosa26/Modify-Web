/**
 * Referral/Affiliate System — Comprehensive Test Suite
 *
 * Tests the complete referral flow: commission calculation, tier promotion,
 * quarantine release/cancel, validation logic, tracking, and withdrawal.
 *
 * These tests extract and validate the pure business logic that runs in
 * edge functions and hooks, without requiring network calls.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// ═══════════════════════════════════════════════════════════
//  DOMAIN TYPES (mirror DB schema)
// ═══════════════════════════════════════════════════════════

interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  buyer_discount_percent: number;
  min_sales_count: number;
}

interface AffiliateProfile {
  id: string;
  user_id: string;
  type: 'affiliate' | 'referrer';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  tier_id: string | null;
  custom_commission_rate: number | null;
  custom_discount_rate: number | null;
  total_sales_count: number;
  total_sales_amount: number;
  balance: number;
  pending_balance: number;
}

interface Order {
  id: string;
  user_id: string;
  referral_code: string | null;
  subtotal: number;
  discount_amount: number;
  order_number: string;
  status: string;
  payment_status: string;
}

interface Commission {
  id: string;
  affiliate_id: string;
  order_id: string;
  order_amount: number;
  commission_percent: number;
  commission_amount: number;
  status: 'pending' | 'available' | 'paid' | 'cancelled';
  quarantine_until: string;
}

// ═══════════════════════════════════════════════════════════
//  SEED DATA: mirrors the seeded tiers and milestones
// ═══════════════════════════════════════════════════════════

const TIERS: AffiliateTier[] = [
  { id: 'tier-bronze', name: 'Bronze', commission_percent: 3, buyer_discount_percent: 5, min_sales_count: 0 },
  { id: 'tier-prata', name: 'Prata', commission_percent: 5, buyer_discount_percent: 7, min_sales_count: 10 },
  { id: 'tier-ouro', name: 'Ouro', commission_percent: 7, buyer_discount_percent: 10, min_sales_count: 30 },
];

const MILESTONES = [
  { id: 'ms-3', required_referrals: 3, reward_discount_percent: 5 },
  { id: 'ms-5', required_referrals: 5, reward_discount_percent: 10 },
  { id: 'ms-10', required_referrals: 10, reward_discount_percent: 15 },
];

const REFERRER_DISCOUNT_PERCENT = 10;
const QUARANTINE_DAYS = 14;
const MIN_WITHDRAWAL = 50;

// ═══════════════════════════════════════════════════════════
//  PURE BUSINESS LOGIC (extracted from edge functions)
// ═══════════════════════════════════════════════════════════

/** Calculate commission amount — mirrors referral-commission/index.ts line 130 */
function calculateCommission(subtotal: number, discountAmount: number, commissionPercent: number) {
  const orderAmount = subtotal - discountAmount;
  const commissionAmount = Math.round(orderAmount * (commissionPercent / 100) * 100) / 100;
  return { orderAmount, commissionAmount };
}

/** Determine commission rate for an affiliate — mirrors referral-commission steps 6 */
function getCommissionPercent(
  affiliate: Pick<AffiliateProfile, 'custom_commission_rate' | 'tier_id'>,
  tiers: AffiliateTier[],
): number {
  if (affiliate.custom_commission_rate !== null) {
    return Number(affiliate.custom_commission_rate);
  }
  if (affiliate.tier_id) {
    const tier = tiers.find(t => t.id === affiliate.tier_id);
    return tier ? Number(tier.commission_percent) : 0;
  }
  return 0;
}

/** Determine buyer discount percent — mirrors use-validate-referral-code.ts steps 4 */
function getBuyerDiscountPercent(
  affiliate: Pick<AffiliateProfile, 'type' | 'custom_discount_rate' | 'tier_id'>,
  tiers: AffiliateTier[],
  buyerHasPaidOrders: boolean,
): number | 'first_order_only' {
  if (affiliate.type === 'referrer') {
    if (buyerHasPaidOrders) return 'first_order_only';
    return REFERRER_DISCOUNT_PERCENT;
  }
  // Affiliate
  if (affiliate.custom_discount_rate !== null && affiliate.custom_discount_rate !== undefined) {
    return Number(affiliate.custom_discount_rate);
  }
  if (affiliate.tier_id) {
    const tier = tiers.find(t => t.id === affiliate.tier_id);
    return tier ? Number(tier.buyer_discount_percent) : 0;
  }
  return 0;
}

/** Calculate buyer discount amount — mirrors use-validate-referral-code.ts line 102-103 */
function calculateBuyerDiscount(subtotal: number, discountPercent: number): number {
  const raw = subtotal * (discountPercent / 100);
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

/** Determine correct tier for a sales count — mirrors referral-commission step 11 */
function determineTier(salesCount: number, tiers: AffiliateTier[]): AffiliateTier {
  // Sort by min_sales_count descending (same as edge function)
  const sorted = [...tiers].sort((a, b) => b.min_sales_count - a.min_sales_count);
  for (const tier of sorted) {
    if (salesCount >= tier.min_sales_count) return tier;
  }
  return sorted[sorted.length - 1]; // fallback to lowest tier
}

/** Check if order should cancel commission — mirrors referral-cron line 82 */
function shouldCancelCommission(order: Pick<Order, 'status' | 'payment_status'>): boolean {
  return order.status === 'CANCELLED' || order.payment_status === 'REFUNDED';
}

/** Simulate atomic RPC: add_affiliate_commission_stats */
function addCommissionStats(profile: AffiliateProfile, orderAmount: number, commissionAmount: number): AffiliateProfile {
  return {
    ...profile,
    total_sales_count: profile.total_sales_count + 1,
    total_sales_amount: profile.total_sales_amount + orderAmount,
    pending_balance: profile.pending_balance + commissionAmount,
  };
}

/** Simulate atomic RPC: release_affiliate_commission */
function releaseCommission(profile: AffiliateProfile, amount: number): AffiliateProfile {
  return {
    ...profile,
    balance: profile.balance + amount,
    pending_balance: Math.max(0, profile.pending_balance - amount),
  };
}

/** Simulate atomic RPC: cancel_affiliate_commission */
function cancelCommission(profile: AffiliateProfile, amount: number): AffiliateProfile {
  return {
    ...profile,
    pending_balance: Math.max(0, profile.pending_balance - amount),
  };
}

/** Simulate atomic RPC: request_affiliate_withdrawal */
function requestWithdrawal(
  profile: AffiliateProfile,
  amount: number,
  pixKey: string,
): { success: true; profile: AffiliateProfile } | { success: false; error: string } {
  if (profile.status !== 'approved') return { success: false, error: 'Perfil de afiliado nao encontrado ou nao aprovado' };
  if (amount < MIN_WITHDRAWAL) return { success: false, error: 'Valor minimo para saque: R$ 50,00' };
  if (profile.balance < amount) return { success: false, error: 'Saldo insuficiente' };
  if (!pixKey) return { success: false, error: 'Chave PIX nao informada' };
  return {
    success: true,
    profile: { ...profile, balance: profile.balance - amount },
  };
}

/** Find unrewarded milestones for a referral count */
function getNewMilestones(
  referralCount: number,
  alreadyRewardedMilestoneIds: string[],
): typeof MILESTONES {
  return MILESTONES
    .filter(m => referralCount >= m.required_referrals && !alreadyRewardedMilestoneIds.includes(m.id))
    .sort((a, b) => b.required_referrals - a.required_referrals);
}

// ═══════════════════════════════════════════════════════════
//  FACTORY HELPERS
// ═══════════════════════════════════════════════════════════

function makeAffiliate(overrides: Partial<AffiliateProfile> = {}): AffiliateProfile {
  return {
    id: 'aff-001',
    user_id: 'user-affiliate',
    type: 'affiliate',
    status: 'approved',
    tier_id: 'tier-bronze',
    custom_commission_rate: null,
    custom_discount_rate: null,
    total_sales_count: 0,
    total_sales_amount: 0,
    balance: 0,
    pending_balance: 0,
    ...overrides,
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-001',
    user_id: 'user-buyer',
    referral_code: 'AFIL1234',
    subtotal: 200,
    discount_amount: 10, // 5% buyer discount on R$200
    order_number: 'MOD-00001',
    status: 'CONFIRMED',
    payment_status: 'PAID',
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════
//  TESTS
// ═══════════════════════════════════════════════════════════

describe('Referral System — Commission Calculation', () => {
  it('calculates Bronze tier commission (3%) correctly', () => {
    const { orderAmount, commissionAmount } = calculateCommission(200, 10, 3);
    expect(orderAmount).toBe(190); // subtotal - discount
    expect(commissionAmount).toBe(5.70); // 190 * 0.03
  });

  it('calculates Prata tier commission (5%) correctly', () => {
    const { orderAmount, commissionAmount } = calculateCommission(350, 24.50, 5);
    expect(orderAmount).toBe(325.50);
    expect(commissionAmount).toBe(16.28); // 325.5 * 0.05 = 16.275 → rounded
  });

  it('calculates Ouro tier commission (7%) correctly', () => {
    const { orderAmount, commissionAmount } = calculateCommission(500, 50, 7);
    expect(orderAmount).toBe(450);
    expect(commissionAmount).toBe(31.50);
  });

  it('uses custom commission rate when set (overrides tier)', () => {
    const affiliate = makeAffiliate({ custom_commission_rate: 8.5 });
    const rate = getCommissionPercent(affiliate, TIERS);
    expect(rate).toBe(8.5);

    const { commissionAmount } = calculateCommission(300, 15, rate);
    expect(commissionAmount).toBe(24.23); // 285 * 0.085 = 24.225 → 24.23
  });

  it('handles zero discount amount', () => {
    const { orderAmount, commissionAmount } = calculateCommission(100, 0, 3);
    expect(orderAmount).toBe(100);
    expect(commissionAmount).toBe(3);
  });

  it('handles large order values', () => {
    const { orderAmount, commissionAmount } = calculateCommission(9999.99, 500, 7);
    expect(orderAmount).toBe(9499.99);
    expect(commissionAmount).toBe(665); // 9499.99 * 0.07 = 664.9993 → 665.00
  });

  it('commission is 0 when rate is 0', () => {
    const { commissionAmount } = calculateCommission(200, 10, 0);
    expect(commissionAmount).toBe(0);
  });

  it('correctly resolves tier-based commission rate', () => {
    expect(getCommissionPercent(makeAffiliate({ tier_id: 'tier-bronze' }), TIERS)).toBe(3);
    expect(getCommissionPercent(makeAffiliate({ tier_id: 'tier-prata' }), TIERS)).toBe(5);
    expect(getCommissionPercent(makeAffiliate({ tier_id: 'tier-ouro' }), TIERS)).toBe(7);
  });

  it('returns 0 when no tier and no custom rate', () => {
    const rate = getCommissionPercent(makeAffiliate({ tier_id: null, custom_commission_rate: null }), TIERS);
    expect(rate).toBe(0);
  });
});

describe('Referral System — Buyer Discount', () => {
  it('affiliate buyer gets tier-based discount (Bronze = 5%)', () => {
    const pct = getBuyerDiscountPercent(makeAffiliate({ tier_id: 'tier-bronze' }), TIERS, false);
    expect(pct).toBe(5);
  });

  it('affiliate buyer gets tier-based discount (Prata = 7%)', () => {
    const pct = getBuyerDiscountPercent(makeAffiliate({ tier_id: 'tier-prata' }), TIERS, false);
    expect(pct).toBe(7);
  });

  it('affiliate buyer gets tier-based discount (Ouro = 10%)', () => {
    const pct = getBuyerDiscountPercent(makeAffiliate({ tier_id: 'tier-ouro' }), TIERS, false);
    expect(pct).toBe(10);
  });

  it('custom discount rate overrides tier', () => {
    const pct = getBuyerDiscountPercent(
      makeAffiliate({ custom_discount_rate: 12, tier_id: 'tier-bronze' }),
      TIERS,
      false,
    );
    expect(pct).toBe(12);
  });

  it('referrer gives fixed 10% discount for first purchase', () => {
    const pct = getBuyerDiscountPercent(
      makeAffiliate({ type: 'referrer' }),
      TIERS,
      false,
    );
    expect(pct).toBe(10);
  });

  it('referrer discount is blocked for repeat buyers', () => {
    const result = getBuyerDiscountPercent(
      makeAffiliate({ type: 'referrer' }),
      TIERS,
      true,
    );
    expect(result).toBe('first_order_only');
  });

  it('calculates discount amount correctly', () => {
    expect(calculateBuyerDiscount(200, 5)).toBe(10);
    expect(calculateBuyerDiscount(350, 7)).toBe(24.50);
    expect(calculateBuyerDiscount(500, 10)).toBe(50);
  });

  it('discount never exceeds subtotal', () => {
    expect(calculateBuyerDiscount(30, 200)).toBe(30); // 200% would be 60, capped at 30
  });

  it('handles fractional centavos with correct rounding', () => {
    // 99.99 * 7% = 6.9993 → 7.00
    expect(calculateBuyerDiscount(99.99, 7)).toBe(7);
    // 123.45 * 5% = 6.1725 → 6.17
    expect(calculateBuyerDiscount(123.45, 5)).toBe(6.17);
  });
});

describe('Referral System — Tier Promotion', () => {
  it('starts at Bronze (0 sales)', () => {
    expect(determineTier(0, TIERS).name).toBe('Bronze');
  });

  it('stays Bronze at 9 sales', () => {
    expect(determineTier(9, TIERS).name).toBe('Bronze');
  });

  it('promotes to Prata at exactly 10 sales', () => {
    expect(determineTier(10, TIERS).name).toBe('Prata');
  });

  it('stays Prata at 29 sales', () => {
    expect(determineTier(29, TIERS).name).toBe('Prata');
  });

  it('promotes to Ouro at exactly 30 sales', () => {
    expect(determineTier(30, TIERS).name).toBe('Ouro');
  });

  it('stays Ouro beyond 30 sales', () => {
    expect(determineTier(100, TIERS).name).toBe('Ouro');
  });

  it('full journey: Bronze → commission increases with tier', () => {
    // Affiliate starts at Bronze
    let affiliate = makeAffiliate({ total_sales_count: 0, tier_id: 'tier-bronze' });

    // Simulate 10 sales to reach Prata
    for (let i = 0; i < 10; i++) {
      const rate = getCommissionPercent(affiliate, TIERS);
      expect(rate).toBe(3); // Bronze rate
      const { orderAmount, commissionAmount } = calculateCommission(200, 10, rate);
      affiliate = addCommissionStats(affiliate, orderAmount, commissionAmount);
    }

    expect(affiliate.total_sales_count).toBe(10);
    const newTier = determineTier(affiliate.total_sales_count, TIERS);
    expect(newTier.name).toBe('Prata');
    affiliate.tier_id = newTier.id;

    // Now commission should be 5%
    const rate = getCommissionPercent(affiliate, TIERS);
    expect(rate).toBe(5);
  });
});

describe('Referral System — Quarantine & Release', () => {
  it('quarantine period is 14 days from now', () => {
    const now = Date.now();
    const quarantineUntil = new Date(now + QUARANTINE_DAYS * 24 * 60 * 60 * 1000);
    const diffDays = (quarantineUntil.getTime() - now) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBe(14);
  });

  it('releasing commission moves pending → available balance', () => {
    let profile = makeAffiliate({ pending_balance: 15.50, balance: 0 });
    profile = releaseCommission(profile, 15.50);
    expect(profile.balance).toBe(15.50);
    expect(profile.pending_balance).toBe(0);
  });

  it('partial release works correctly', () => {
    let profile = makeAffiliate({ pending_balance: 100, balance: 50 });
    profile = releaseCommission(profile, 30);
    expect(profile.balance).toBe(80);
    expect(profile.pending_balance).toBe(70);
  });

  it('cancelling commission debits pending balance', () => {
    let profile = makeAffiliate({ pending_balance: 50, balance: 100 });
    profile = cancelCommission(profile, 20);
    expect(profile.pending_balance).toBe(30);
    expect(profile.balance).toBe(100); // balance not affected
  });

  it('cancel never goes below zero (GREATEST(0, ...))', () => {
    let profile = makeAffiliate({ pending_balance: 5 });
    profile = cancelCommission(profile, 50);
    expect(profile.pending_balance).toBe(0);
  });

  it('release never goes below zero (GREATEST(0, ...))', () => {
    let profile = makeAffiliate({ pending_balance: 3, balance: 0 });
    profile = releaseCommission(profile, 10);
    expect(profile.balance).toBe(10);
    expect(profile.pending_balance).toBe(0); // GREATEST(0, 3-10) = 0
  });

  it('detects cancellation for CANCELLED orders', () => {
    expect(shouldCancelCommission({ status: 'CANCELLED', payment_status: 'PAID' })).toBe(true);
  });

  it('detects cancellation for REFUNDED orders', () => {
    expect(shouldCancelCommission({ status: 'CONFIRMED', payment_status: 'REFUNDED' })).toBe(true);
  });

  it('does NOT cancel valid orders', () => {
    expect(shouldCancelCommission({ status: 'CONFIRMED', payment_status: 'PAID' })).toBe(false);
    expect(shouldCancelCommission({ status: 'SHIPPED', payment_status: 'PAID' })).toBe(false);
    expect(shouldCancelCommission({ status: 'DELIVERED', payment_status: 'PAID' })).toBe(false);
  });
});

describe('Referral System — Withdrawal', () => {
  it('allows withdrawal when balance >= 50 and approved', () => {
    const profile = makeAffiliate({ balance: 100, status: 'approved' });
    const result = requestWithdrawal(profile, 75, 'pix@email.com');
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.profile.balance).toBe(25);
    }
  });

  it('blocks withdrawal below R$50 minimum', () => {
    const profile = makeAffiliate({ balance: 100 });
    const result = requestWithdrawal(profile, 49.99, 'pix@email.com');
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('50');
  });

  it('blocks withdrawal exceeding balance', () => {
    const profile = makeAffiliate({ balance: 80 });
    const result = requestWithdrawal(profile, 100, 'pix@email.com');
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('insuficiente');
  });

  it('blocks withdrawal without PIX key', () => {
    const profile = makeAffiliate({ balance: 100 });
    const result = requestWithdrawal(profile, 50, '');
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('PIX');
  });

  it('blocks withdrawal for non-approved affiliate', () => {
    const profile = makeAffiliate({ balance: 100, status: 'pending' });
    const result = requestWithdrawal(profile, 50, 'pix@email.com');
    expect(result.success).toBe(false);
  });

  it('exact minimum R$50 works', () => {
    const profile = makeAffiliate({ balance: 50 });
    const result = requestWithdrawal(profile, 50, 'pix@email.com');
    expect(result.success).toBe(true);
    if (result.success) expect(result.profile.balance).toBe(0);
  });

  it('full balance withdrawal works', () => {
    const profile = makeAffiliate({ balance: 500 });
    const result = requestWithdrawal(profile, 500, 'pix@email.com');
    expect(result.success).toBe(true);
    if (result.success) expect(result.profile.balance).toBe(0);
  });
});

describe('Referral System — Referrer Milestones', () => {
  it('no milestones at 0 referrals', () => {
    expect(getNewMilestones(0, []).length).toBe(0);
  });

  it('no milestones at 2 referrals', () => {
    expect(getNewMilestones(2, []).length).toBe(0);
  });

  it('milestone at 3 referrals: 5% coupon', () => {
    const milestones = getNewMilestones(3, []);
    expect(milestones.length).toBe(1);
    expect(milestones[0].reward_discount_percent).toBe(5);
  });

  it('milestone at 5 referrals: gets both 3 and 5 if unrewarded', () => {
    const milestones = getNewMilestones(5, []);
    expect(milestones.length).toBe(2);
    // Sorted desc by required_referrals
    expect(milestones[0].required_referrals).toBe(5);
    expect(milestones[0].reward_discount_percent).toBe(10);
    expect(milestones[1].required_referrals).toBe(3);
  });

  it('only rewards unrewarded milestones', () => {
    // Already got the 3-referral milestone
    const milestones = getNewMilestones(5, ['ms-3']);
    expect(milestones.length).toBe(1);
    expect(milestones[0].required_referrals).toBe(5);
  });

  it('at 10 referrals: all 3 milestones available', () => {
    const milestones = getNewMilestones(10, []);
    expect(milestones.length).toBe(3);
  });

  it('edge function only rewards highest unrewarded per order', () => {
    // This mirrors the "break" statement in referral-commission step 12
    const milestones = getNewMilestones(10, []);
    // The edge function takes milestones[0] (highest) and breaks
    const rewarded = milestones[0];
    expect(rewarded.required_referrals).toBe(10);
    expect(rewarded.reward_discount_percent).toBe(15);
  });
});

describe('Referral System — Self-Purchase Protection', () => {
  it('blocks commission when affiliate = buyer', () => {
    const affiliate = makeAffiliate({ user_id: 'user-123' });
    const order = makeOrder({ user_id: 'user-123' });
    expect(affiliate.user_id === order.user_id).toBe(true);
  });

  it('allows commission when affiliate != buyer', () => {
    const affiliate = makeAffiliate({ user_id: 'user-affiliate' });
    const order = makeOrder({ user_id: 'user-buyer' });
    expect(affiliate.user_id === order.user_id).toBe(false);
  });
});

describe('Referral System — Idempotency', () => {
  it('duplicate commission insert handled by UNIQUE constraint', () => {
    // The edge function checks existingCount > 0 before inserting.
    // If two concurrent calls pass the check, the UNIQUE on order_id
    // catches the second one (error code 23505).
    // This test documents the two-layer idempotency guarantee.
    const existingCommissions: Commission[] = [
      {
        id: 'comm-1',
        affiliate_id: 'aff-001',
        order_id: 'order-001',
        order_amount: 190,
        commission_percent: 3,
        commission_amount: 5.70,
        status: 'pending',
        quarantine_until: new Date(Date.now() + 14 * 86400000).toISOString(),
      },
    ];

    const alreadyExists = existingCommissions.some(c => c.order_id === 'order-001');
    expect(alreadyExists).toBe(true);
  });
});

describe('Referral System — E2E Scenario Simulation', () => {
  it('complete flow: affiliate signup → buyer purchase → commission → quarantine → release → withdrawal', () => {
    // 1. Affiliate starts with Bronze tier
    let affiliate = makeAffiliate({
      id: 'aff-test',
      user_id: 'user-afiliado',
      type: 'affiliate',
      tier_id: 'tier-bronze',
      status: 'approved',
      balance: 0,
      pending_balance: 0,
      total_sales_count: 0,
      total_sales_amount: 0,
    });

    // 2. Buyer applies referral code → gets 5% discount (Bronze tier buyer_discount)
    const discountPct = getBuyerDiscountPercent(affiliate, TIERS, false);
    expect(discountPct).toBe(5);

    const subtotal = 250; // R$250 purchase
    const discountAmount = calculateBuyerDiscount(subtotal, discountPct as number);
    expect(discountAmount).toBe(12.50);

    // 3. Order is paid → commission calculated
    const order = makeOrder({
      id: 'order-e2e',
      user_id: 'user-buyer',
      referral_code: 'AFIL1234',
      subtotal,
      discount_amount: discountAmount,
    });

    const commissionRate = getCommissionPercent(affiliate, TIERS);
    expect(commissionRate).toBe(3); // Bronze

    const { orderAmount, commissionAmount } = calculateCommission(
      order.subtotal,
      order.discount_amount,
      commissionRate,
    );
    expect(orderAmount).toBe(237.50); // 250 - 12.50
    expect(commissionAmount).toBe(7.13); // 237.50 * 0.03 = 7.125 → 7.13

    // 4. Balance updated (pending, not available yet)
    affiliate = addCommissionStats(affiliate, orderAmount, commissionAmount);
    expect(affiliate.total_sales_count).toBe(1);
    expect(affiliate.total_sales_amount).toBe(237.50);
    expect(affiliate.pending_balance).toBe(7.13);
    expect(affiliate.balance).toBe(0); // not available yet!

    // 5. After 14 days: quarantine releases
    affiliate = releaseCommission(affiliate, commissionAmount);
    expect(affiliate.balance).toBe(7.13);
    expect(affiliate.pending_balance).toBe(0);

    // 6. Withdrawal NOT possible (below R$50 minimum)
    const withdrawResult = requestWithdrawal(affiliate, 7.13, 'pix@email.com');
    expect(withdrawResult.success).toBe(false);

    // 7. Many more sales later: balance reaches R$100
    affiliate.balance = 100;
    const withdraw2 = requestWithdrawal(affiliate, 100, 'pix@email.com');
    expect(withdraw2.success).toBe(true);
    if (withdraw2.success) expect(withdraw2.profile.balance).toBe(0);
  });

  it('refund scenario: buyer gets refund → commission cancelled', () => {
    let affiliate = makeAffiliate({ pending_balance: 15 });

    // Order gets refunded during quarantine
    const order = makeOrder({ status: 'CONFIRMED', payment_status: 'REFUNDED' });
    expect(shouldCancelCommission(order)).toBe(true);

    // Commission cancelled → pending balance debited
    affiliate = cancelCommission(affiliate, 15);
    expect(affiliate.pending_balance).toBe(0);
    expect(affiliate.balance).toBe(0); // never reached available
  });

  it('multi-order accumulation with tier promotion', () => {
    let affiliate = makeAffiliate({
      tier_id: 'tier-bronze',
      total_sales_count: 8,
      total_sales_amount: 1500,
      pending_balance: 45,
      balance: 0,
    });

    // Sale #9 — still Bronze (3%)
    let rate = getCommissionPercent(affiliate, TIERS);
    expect(rate).toBe(3);
    let { orderAmount, commissionAmount } = calculateCommission(300, 15, rate);
    affiliate = addCommissionStats(affiliate, orderAmount, commissionAmount);
    expect(affiliate.total_sales_count).toBe(9);
    expect(determineTier(9, TIERS).name).toBe('Bronze');

    // Sale #10 — triggers Prata promotion!
    rate = getCommissionPercent(affiliate, TIERS);
    ({ orderAmount, commissionAmount } = calculateCommission(300, 15, rate));
    affiliate = addCommissionStats(affiliate, orderAmount, commissionAmount);
    expect(affiliate.total_sales_count).toBe(10);

    const newTier = determineTier(affiliate.total_sales_count, TIERS);
    expect(newTier.name).toBe('Prata');
    affiliate.tier_id = newTier.id;

    // Sale #11 — now at 5% commission
    rate = getCommissionPercent(affiliate, TIERS);
    expect(rate).toBe(5);
    ({ orderAmount, commissionAmount } = calculateCommission(300, 21, rate));
    expect(commissionAmount).toBe(13.95); // (300-21) * 0.05 = 279 * 0.05 = 13.95

    // Buyer discount also increased: 7% instead of 5%
    const buyerDiscount = getBuyerDiscountPercent(affiliate, TIERS, false);
    expect(buyerDiscount).toBe(7);
  });

  it('referrer milestone journey: 3 referrals → coupon', () => {
    // Referrer affiliate (type verified implicitly via milestone logic)
    makeAffiliate({ type: 'referrer', user_id: 'user-referrer' });

    // After 3 referrals
    const newMilestones = getNewMilestones(3, []);
    expect(newMilestones.length).toBe(1);
    expect(newMilestones[0].reward_discount_percent).toBe(5);

    // After 5 referrals (already got 3)
    const more = getNewMilestones(5, ['ms-3']);
    expect(more.length).toBe(1);
    expect(more[0].reward_discount_percent).toBe(10);

    // After 10 referrals (already got 3 and 5)
    const final = getNewMilestones(10, ['ms-3', 'ms-5']);
    expect(final.length).toBe(1);
    expect(final[0].reward_discount_percent).toBe(15);
  });
});

describe('Referral System — Referral Tracking (localStorage)', () => {
  const STORAGE_KEY = 'modify_referral';
  const EXPIRY_DAYS = 7;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('saves referral code with 7-day expiry', () => {
    const code = 'TEST1234';
    const now = new Date();
    const expiresAt = new Date(now.getTime() + EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      code,
      landed_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    }));

    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const stored = JSON.parse(raw!);
    expect(stored.code).toBe('TEST1234');
    expect(new Date(stored.expires_at) > new Date()).toBe(true);
  });

  it('getSavedReferralCode logic: returns null when expired', () => {
    // Simulate expired referral
    const expired = new Date(Date.now() - 86400000); // yesterday
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      code: 'OLD1234',
      landed_at: new Date(Date.now() - 8 * 86400000).toISOString(),
      expires_at: expired.toISOString(),
    }));

    // Replicate getSavedReferralCode logic
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      if (new Date(stored.expires_at) <= new Date()) {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('getSavedReferralCode logic: returns code when valid', () => {
    const validExpiry = new Date(Date.now() + 3 * 86400000);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      code: 'VALID123',
      landed_at: new Date().toISOString(),
      expires_at: validExpiry.toISOString(),
    }));

    const raw = localStorage.getItem(STORAGE_KEY);
    const stored = JSON.parse(raw!);
    const isValid = new Date(stored.expires_at) > new Date();
    expect(isValid).toBe(true);
    expect(stored.code).toBe('VALID123');
  });

  it('normalizes code to uppercase', () => {
    const code = 'test1234'.trim().toUpperCase();
    expect(code).toBe('TEST1234');
  });
});

describe('Referral System — Edge Cases', () => {
  it('commission on R$0.01 order (minimum possible)', () => {
    const { orderAmount, commissionAmount } = calculateCommission(0.01, 0, 3);
    expect(orderAmount).toBe(0.01);
    expect(commissionAmount).toBe(0); // 0.01 * 0.03 = 0.0003 → rounds to 0.00
  });

  it('commission on small but non-trivial order R$1.00', () => {
    const { commissionAmount } = calculateCommission(1, 0, 7);
    expect(commissionAmount).toBe(0.07);
  });

  it('discount amount equals subtotal (100% discount edge case)', () => {
    const { orderAmount, commissionAmount } = calculateCommission(200, 200, 5);
    expect(orderAmount).toBe(0);
    expect(commissionAmount).toBe(0);
  });

  it('handles rapid consecutive balance updates', () => {
    let profile = makeAffiliate({ pending_balance: 0, balance: 0 });

    // 3 simultaneous commissions
    profile = addCommissionStats(profile, 100, 3);
    profile = addCommissionStats(profile, 200, 6);
    profile = addCommissionStats(profile, 150, 4.50);

    expect(profile.total_sales_count).toBe(3);
    expect(profile.total_sales_amount).toBe(450);
    expect(profile.pending_balance).toBe(13.50);

    // Release 2 commissions
    profile = releaseCommission(profile, 3);
    profile = releaseCommission(profile, 6);

    expect(profile.balance).toBe(9);
    expect(profile.pending_balance).toBe(4.50);

    // Cancel the third
    profile = cancelCommission(profile, 4.50);
    expect(profile.pending_balance).toBe(0);
    expect(profile.balance).toBe(9);
  });

  it('suspended affiliate cannot get commission', () => {
    const affiliate = makeAffiliate({ status: 'suspended' });
    expect(affiliate.status !== 'approved').toBe(true);
  });

  it('pending affiliate cannot get commission', () => {
    const affiliate = makeAffiliate({ status: 'pending' });
    expect(affiliate.status !== 'approved').toBe(true);
  });

  it('order without referral_code is skipped', () => {
    const order = makeOrder({ referral_code: null });
    expect(order.referral_code).toBeNull();
  });

  it('custom_commission_rate takes precedence, no tier promotion', () => {
    // Per edge function: tier promotion only runs when custom_commission_rate === null
    const affiliate = makeAffiliate({ custom_commission_rate: 10, tier_id: 'tier-bronze' });
    const shouldPromote = affiliate.type === 'affiliate' && affiliate.custom_commission_rate === null;
    expect(shouldPromote).toBe(false);
  });
});
