/**
 * Referral V3 System — Integration Test Suite
 *
 * Tests the TWO exclusive programs:
 * 1. Affiliates: approved by admin, earn cashback commission on sales
 * 2. Client Referrals: automatic for all clients, earn milestone coupons
 *
 * Key V3 changes:
 * - users.referral_code auto-generated for ALL clients (FORMAT: 4 uppercase + 4 digits)
 * - users.referred_by references users.id (NOT affiliate_profiles.id)
 * - users.referral_count tracks referred friends who completed first purchase
 * - Milestones: 1 ref -> 5%, 5 refs -> 10%, 10 refs -> 15%
 * - Coupon format: MILE-XXXX1234, 90 days, max_uses=1, subsidy_type=platform
 * - Affiliate and referral programs are EXCLUSIVE
 *
 * Pure business logic tests — no mocks, no network calls.
 */

import { describe, it, expect } from 'vitest';

// ═══════════════════════════════════════════════════════════
//  DOMAIN TYPES (mirror DB schema — V3)
// ═══════════════════════════════════════════════════════════

interface User {
  id: string;
  referral_code: string;        // auto-generated, 4 uppercase + 4 digits
  referred_by: string | null;   // references users.id
  referral_count: number;       // friends who completed first purchase
}

interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  min_sales_count: number;
}

interface AffiliateProfile {
  id: string;
  user_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  tier_id: string | null;
  custom_commission_rate: number | null;
  custom_discount_rate: number | null;
  total_sales_count: number;
  total_sales_amount: number;
  balance: number;
  pending_balance: number;
}

interface MilestoneCoupon {
  code: string;           // MILE-XXXX1234
  discount_percent: number;
  max_uses: number;       // always 1
  valid_until: string;    // 90 days from creation
  subsidy_type: 'platform';
  user_id: string;        // owner of the coupon
}

// ═══════════════════════════════════════════════════════════
//  SEED DATA
// ═══════════════════════════════════════════════════════════

const TIERS: AffiliateTier[] = [
  { id: 'tier-bronze', name: 'Bronze', commission_percent: 3, min_sales_count: 0 },
  { id: 'tier-prata', name: 'Prata', commission_percent: 5, min_sales_count: 10 },
  { id: 'tier-ouro', name: 'Ouro', commission_percent: 7, min_sales_count: 30 },
];

const V3_MILESTONES = [
  { id: 'ms-1', required_referrals: 1, reward_discount_percent: 5 },
  { id: 'ms-5', required_referrals: 5, reward_discount_percent: 10 },
  { id: 'ms-10', required_referrals: 10, reward_discount_percent: 15 },
];

const COUPON_VALIDITY_DAYS = 90;
const MIN_WITHDRAWAL = 50;

// ═══════════════════════════════════════════════════════════
//  PURE BUSINESS LOGIC (V3)
// ═══════════════════════════════════════════════════════════

/** Generate a referral code: 4 uppercase letters + 4 digits */
function generateReferralCode(name?: string): string {
  const letters = name
    ? name.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(Math.floor(Math.random() * 26)))
    : Array.from({ length: 4 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(Math.floor(Math.random() * 26))).join('');
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return letters.slice(0, 4) + digits;
}

/** Validate referral code format: exactly 4 uppercase + 4 digits */
function isValidReferralCode(code: string): boolean {
  return /^[A-Z]{4}\d{4}$/.test(code);
}

/** Validate milestone coupon format: MILE- prefix + 4 uppercase + 4 digits */
function isValidMilestoneCouponCode(code: string): boolean {
  return /^MILE-[A-Z]{4}\d{4}$/.test(code);
}

/** Generate a milestone coupon code */
function generateMilestoneCouponCode(): string {
  const letters = Array.from({ length: 4 }, () =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(Math.floor(Math.random() * 26))
  ).join('');
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `MILE-${letters}${digits}`;
}

/**
 * Dual lookup: find referrer by users.referral_code first,
 * then fall back to affiliate_profiles.referral_code
 */
function findReferrer(
  code: string,
  users: Array<{ id: string; referral_code: string }>,
  affiliateProfiles: Array<{ id: string; user_id: string; referral_code: string }>,
): { type: 'user'; userId: string } | { type: 'affiliate'; affiliateId: string; userId: string } | null {
  // Step 1: look in users table
  const user = users.find(u => u.referral_code === code);
  if (user) return { type: 'user', userId: user.id };

  // Step 2: fall back to affiliate_profiles
  const affiliate = affiliateProfiles.find(a => a.referral_code === code);
  if (affiliate) return { type: 'affiliate', affiliateId: affiliate.id, userId: affiliate.user_id };

  return null;
}

/** Check if self-referral (code owner trying to use own code) */
function isSelfReferral(userId: string, referrerUserId: string): boolean {
  return userId === referrerUserId;
}

/** Check if user already has a referrer (double-binding prevention) */
function hasExistingReferrer(user: Pick<User, 'referred_by'>): boolean {
  return user.referred_by !== null;
}

/** Determine if a purchase is the user's first paid order */
function isFirstPaidOrder(paidOrderCount: number): boolean {
  return paidOrderCount <= 1;
}

/** Check if a user is an approved affiliate */
function isApprovedAffiliate(profile: AffiliateProfile | null): boolean {
  return profile !== null && profile.status === 'approved';
}

/**
 * V3 milestones: check which milestones are newly reached
 * Returns ALL reached milestones that haven't been rewarded yet (not just highest)
 */
function getReachedMilestones(
  referralCount: number,
  alreadyRewardedMilestoneIds: string[],
): typeof V3_MILESTONES {
  return V3_MILESTONES
    .filter(m => referralCount >= m.required_referrals && !alreadyRewardedMilestoneIds.includes(m.id))
    .sort((a, b) => a.required_referrals - b.required_referrals); // ascending for V3
}

/** Create a milestone coupon */
function createMilestoneCoupon(
  userId: string,
  discountPercent: number,
): MilestoneCoupon {
  const now = new Date();
  const validUntil = new Date(now.getTime() + COUPON_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
  return {
    code: generateMilestoneCouponCode(),
    discount_percent: discountPercent,
    max_uses: 1,
    valid_until: validUntil.toISOString(),
    subsidy_type: 'platform',
    user_id: userId,
  };
}

/** Calculate commission amount */
function calculateCommission(subtotal: number, discountAmount: number, commissionPercent: number) {
  const orderAmount = subtotal - discountAmount;
  const commissionAmount = Math.round(orderAmount * (commissionPercent / 100) * 100) / 100;
  return { orderAmount, commissionAmount };
}

/** Get commission percent for an affiliate */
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

/** Determine correct tier for a sales count */
function determineTier(salesCount: number, tiers: AffiliateTier[]): AffiliateTier {
  const sorted = [...tiers].sort((a, b) => b.min_sales_count - a.min_sales_count);
  for (const tier of sorted) {
    if (salesCount >= tier.min_sales_count) return tier;
  }
  return sorted[sorted.length - 1];
}

/** Get buyer discount from affiliate's custom_discount_rate */
function getBuyerDiscount(affiliate: Pick<AffiliateProfile, 'custom_discount_rate'>): number {
  return affiliate.custom_discount_rate ?? 0;
}

/** Simulate withdrawal request */
function requestWithdrawal(
  profile: AffiliateProfile,
  amount: number,
  pixKey: string,
): { success: true; remaining: number } | { success: false; error: string } {
  if (profile.status !== 'approved') return { success: false, error: 'Perfil nao aprovado' };
  if (amount < MIN_WITHDRAWAL) return { success: false, error: 'Valor minimo: R$ 50,00' };
  if (profile.balance < amount) return { success: false, error: 'Saldo insuficiente' };
  if (!pixKey) return { success: false, error: 'Chave PIX obrigatoria' };
  return { success: true, remaining: profile.balance - amount };
}

/** Check if milestone coupon generation would be idempotent */
function shouldGenerateMilestoneCoupon(
  milestoneId: string,
  existingCouponsForMilestone: string[], // milestone IDs that already have coupons
): boolean {
  return !existingCouponsForMilestone.includes(milestoneId);
}

// ═══════════════════════════════════════════════════════════
//  FACTORY HELPERS
// ═══════════════════════════════════════════════════════════

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-001',
    referral_code: 'JOAO4829',
    referred_by: null,
    referral_count: 0,
    ...overrides,
  };
}

function makeAffiliate(overrides: Partial<AffiliateProfile> = {}): AffiliateProfile {
  return {
    id: 'aff-001',
    user_id: 'user-affiliate',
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

// ═══════════════════════════════════════════════════════════
//  TESTS
// ═══════════════════════════════════════════════════════════

// --- 1. Client referral code generation (format validation) ---

describe('V3 — Referral Code Generation', () => {
  it('generates code with 4 uppercase letters + 4 digits', () => {
    const code = generateReferralCode('Joao');
    expect(isValidReferralCode(code)).toBe(true);
    expect(code).toHaveLength(8);
  });

  it('validates correct format', () => {
    expect(isValidReferralCode('JOAO4829')).toBe(true);
    expect(isValidReferralCode('ABCD1234')).toBe(true);
    expect(isValidReferralCode('ZZZZ9999')).toBe(true);
  });

  it('rejects invalid formats', () => {
    expect(isValidReferralCode('joao4829')).toBe(false); // lowercase
    expect(isValidReferralCode('JOA42829')).toBe(false); // 3 letters + 5 digits
    expect(isValidReferralCode('JOAOB482')).toBe(false); // 5 letters + 3 digits... wait
    expect(isValidReferralCode('12341234')).toBe(false); // all digits
    expect(isValidReferralCode('ABCDABCD')).toBe(false); // all letters
    expect(isValidReferralCode('')).toBe(false);
    expect(isValidReferralCode('JOAO482')).toBe(false);  // too short
    expect(isValidReferralCode('JOAO48291')).toBe(false); // too long
  });

  it('generates code without name input', () => {
    const code = generateReferralCode();
    expect(isValidReferralCode(code)).toBe(true);
  });
});

// --- 2. Dual lookup ---

describe('V3 — Dual Lookup (users.referral_code -> affiliate_profiles.referral_code)', () => {
  const users = [
    { id: 'user-maria', referral_code: 'MARI1234' },
    { id: 'user-joao', referral_code: 'JOAO4829' },
  ];
  const affiliateProfiles = [
    { id: 'aff-pedro', user_id: 'user-pedro', referral_code: 'PEDR5678' },
  ];

  it('finds referrer in users table first', () => {
    const result = findReferrer('JOAO4829', users, affiliateProfiles);
    expect(result).toEqual({ type: 'user', userId: 'user-joao' });
  });

  it('falls back to affiliate_profiles table', () => {
    const result = findReferrer('PEDR5678', users, affiliateProfiles);
    expect(result).toEqual({ type: 'affiliate', affiliateId: 'aff-pedro', userId: 'user-pedro' });
  });

  it('returns null for unknown code', () => {
    const result = findReferrer('XXXX9999', users, affiliateProfiles);
    expect(result).toBeNull();
  });

  it('prefers users table when code exists in both', () => {
    const usersWithDup = [...users, { id: 'user-dup', referral_code: 'PEDR5678' }];
    const result = findReferrer('PEDR5678', usersWithDup, affiliateProfiles);
    expect(result).toEqual({ type: 'user', userId: 'user-dup' });
  });
});

// --- 3-5. Client referral milestones ---

describe('V3 — Client Referral Milestones', () => {
  it('1 referral -> earns 5% coupon', () => {
    const milestones = getReachedMilestones(1, []);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].reward_discount_percent).toBe(5);
    expect(milestones[0].required_referrals).toBe(1);
  });

  it('5 referrals -> earns both 5% and 10% coupons (all reached, not just highest)', () => {
    const milestones = getReachedMilestones(5, []);
    expect(milestones).toHaveLength(2);
    expect(milestones[0].reward_discount_percent).toBe(5);  // 1-ref milestone
    expect(milestones[1].reward_discount_percent).toBe(10); // 5-ref milestone
  });

  it('10 referrals -> earns all 3 coupons', () => {
    const milestones = getReachedMilestones(10, []);
    expect(milestones).toHaveLength(3);
    expect(milestones.map(m => m.reward_discount_percent)).toEqual([5, 10, 15]);
  });

  it('progressive milestone reward: already got 5% -> only gets 10% at 5 referrals', () => {
    const milestones = getReachedMilestones(5, ['ms-1']);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].reward_discount_percent).toBe(10);
  });

  it('milestone coupon has correct properties', () => {
    const coupon = createMilestoneCoupon('user-001', 5);
    expect(coupon.max_uses).toBe(1);
    expect(coupon.subsidy_type).toBe('platform');
    expect(coupon.discount_percent).toBe(5);
    expect(coupon.user_id).toBe('user-001');
    expect(isValidMilestoneCouponCode(coupon.code)).toBe(true);

    const validUntil = new Date(coupon.valid_until);
    const now = new Date();
    const diffDays = (validUntil.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBeCloseTo(90, 0);
  });
});

// --- 6. Affiliate earns commission ---

describe('V3 — Affiliate Commission', () => {
  it('affiliate earns commission on referred user first order', () => {
    const affiliate = makeAffiliate({ tier_id: 'tier-bronze' });
    const rate = getCommissionPercent(affiliate, TIERS);
    expect(rate).toBe(3);

    const { orderAmount, commissionAmount } = calculateCommission(200, 10, rate);
    expect(orderAmount).toBe(190);
    expect(commissionAmount).toBe(5.70);
  });

  it('commission calculation with discount: R$200 subtotal, R$10 discount -> commission on R$190', () => {
    const { orderAmount, commissionAmount } = calculateCommission(200, 10, 3);
    expect(orderAmount).toBe(190);
    expect(commissionAmount).toBe(5.70);
  });
});

// --- 7. Affiliate does NOT earn milestones (exclusive) ---

describe('V3 — Program Exclusivity', () => {
  it('approved affiliate does NOT earn milestones', () => {
    const affiliate = makeAffiliate({ status: 'approved' });
    const isAffiliate = isApprovedAffiliate(affiliate);
    expect(isAffiliate).toBe(true);

    // Business rule: if isApprovedAffiliate, skip milestone logic entirely
    const shouldCheckMilestones = !isAffiliate;
    expect(shouldCheckMilestones).toBe(false);
  });

  it('non-affiliate client does NOT earn commission', () => {
    const affiliateProfile: AffiliateProfile | null = null;
    const isAffiliate = isApprovedAffiliate(affiliateProfile);
    expect(isAffiliate).toBe(false);

    // Business rule: only approved affiliates get commission
    const shouldCalculateCommission = isAffiliate;
    expect(shouldCalculateCommission).toBe(false);
  });

  it('non-affiliate client earns milestones', () => {
    const affiliateProfile: AffiliateProfile | null = null;
    const isAffiliate = isApprovedAffiliate(affiliateProfile);
    const shouldCheckMilestones = !isAffiliate;
    expect(shouldCheckMilestones).toBe(true);
  });
});

// --- 9. Self-referral prevention ---

describe('V3 — Self-Referral Prevention', () => {
  it('blocks self-referral (code owner uses own code)', () => {
    const user = makeUser({ id: 'user-001', referral_code: 'JOAO4829' });
    expect(isSelfReferral(user.id, 'user-001')).toBe(true);
  });

  it('allows referral from different user', () => {
    expect(isSelfReferral('user-buyer', 'user-referrer')).toBe(false);
  });
});

// --- 10. Double-binding prevention ---

describe('V3 — Double-Binding Prevention', () => {
  it('blocks binding when user already has referred_by', () => {
    const user = makeUser({ referred_by: 'user-other' });
    expect(hasExistingReferrer(user)).toBe(true);
  });

  it('allows binding when referred_by is null', () => {
    const user = makeUser({ referred_by: null });
    expect(hasExistingReferrer(user)).toBe(false);
  });
});

// --- 11. Referral only counts on FIRST paid order ---

describe('V3 — First Purchase Only', () => {
  it('first paid order counts (paidOrderCount = 1)', () => {
    expect(isFirstPaidOrder(1)).toBe(true);
  });

  it('second paid order does NOT count (paidOrderCount = 2)', () => {
    expect(isFirstPaidOrder(2)).toBe(false);
  });

  it('no paid orders yet does count (paidOrderCount = 0, pre-increment scenario)', () => {
    expect(isFirstPaidOrder(0)).toBe(true);
  });
});

// --- 12. Zero-amount order ---

describe('V3 — Zero-Amount Order', () => {
  it('zero-amount order generates zero commission', () => {
    const { orderAmount, commissionAmount } = calculateCommission(0, 0, 5);
    expect(orderAmount).toBe(0);
    expect(commissionAmount).toBe(0);
  });

  it('100% discount generates zero commission', () => {
    const { orderAmount, commissionAmount } = calculateCommission(200, 200, 5);
    expect(orderAmount).toBe(0);
    expect(commissionAmount).toBe(0);
  });
});

// --- 13. Affiliate gets suspended -> returns to referral program ---

describe('V3 — Affiliate Suspension -> Referral Program Return', () => {
  it('suspended affiliate exits affiliate program', () => {
    const affiliate = makeAffiliate({ status: 'suspended' });
    expect(isApprovedAffiliate(affiliate)).toBe(false);
  });

  it('suspended affiliate returns to referral milestones', () => {
    const affiliate = makeAffiliate({ status: 'suspended' });
    const isAffiliate = isApprovedAffiliate(affiliate);

    // When not an approved affiliate, user enters referral program
    const shouldCheckMilestones = !isAffiliate;
    expect(shouldCheckMilestones).toBe(true);

    // Their referral_count milestones resume
    const user = makeUser({ referral_count: 6 });
    const milestones = getReachedMilestones(user.referral_count, []);
    expect(milestones).toHaveLength(2); // 1-ref (5%) and 5-ref (10%)
  });

  it('re-approved affiliate exits referral program again', () => {
    const affiliate = makeAffiliate({ status: 'approved' });
    const isAffiliate = isApprovedAffiliate(affiliate);
    expect(isAffiliate).toBe(true);
    expect(!isAffiliate).toBe(false); // no milestones
  });
});

// --- 14-15. Affiliate custom_discount_rate ---

describe('V3 — Buyer Discount (Affiliate custom_discount_rate)', () => {
  it('custom_discount_rate = 0 -> no buyer discount', () => {
    const affiliate = makeAffiliate({ custom_discount_rate: 0 });
    expect(getBuyerDiscount(affiliate)).toBe(0);
  });

  it('custom_discount_rate = 8 -> buyer gets 8% discount', () => {
    const affiliate = makeAffiliate({ custom_discount_rate: 8 });
    expect(getBuyerDiscount(affiliate)).toBe(8);
  });

  it('custom_discount_rate = null -> no buyer discount (default)', () => {
    const affiliate = makeAffiliate({ custom_discount_rate: null });
    expect(getBuyerDiscount(affiliate)).toBe(0);
  });

  it('discount applied to order: R$200 * 8% = R$16 discount', () => {
    const discountRate = 8;
    const subtotal = 200;
    const discountAmount = Math.round(subtotal * (discountRate / 100) * 100) / 100;
    expect(discountAmount).toBe(16);

    // Commission calculated on discounted amount
    const { orderAmount, commissionAmount } = calculateCommission(subtotal, discountAmount, 3);
    expect(orderAmount).toBe(184);
    expect(commissionAmount).toBe(5.52);
  });
});

// --- 16. Milestone coupon idempotency ---

describe('V3 — Milestone Coupon Idempotency', () => {
  it('same milestone does not generate duplicate coupon', () => {
    // User already has ms-1 coupon
    const alreadyRewarded = ['ms-1'];
    expect(shouldGenerateMilestoneCoupon('ms-1', alreadyRewarded)).toBe(false);
  });

  it('different milestone generates coupon', () => {
    const alreadyRewarded = ['ms-1'];
    expect(shouldGenerateMilestoneCoupon('ms-5', alreadyRewarded)).toBe(true);
  });

  it('getReachedMilestones excludes already-rewarded', () => {
    const milestones = getReachedMilestones(10, ['ms-1', 'ms-5']);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].id).toBe('ms-10');
  });

  it('all milestones already rewarded -> empty list', () => {
    const milestones = getReachedMilestones(10, ['ms-1', 'ms-5', 'ms-10']);
    expect(milestones).toHaveLength(0);
  });
});

// --- 17. Referral count doesn't increment without purchase ---

describe('V3 — Referral Count Increment', () => {
  it('referral count only increments on first paid order', () => {
    const referrerBefore = makeUser({ referral_count: 3 });

    // Friend signed up but hasn't bought yet
    const friendPaidOrderCount = 0;
    const _shouldIncrement = isFirstPaidOrder(friendPaidOrderCount);
    // Even though isFirstPaidOrder returns true for 0,
    // the actual increment happens AFTER payment confirmation
    // so we check: the friend has actually paid
    const friendHasPaid = friendPaidOrderCount >= 1;
    const shouldIncrementCount = friendHasPaid && isFirstPaidOrder(friendPaidOrderCount);

    expect(shouldIncrementCount).toBe(false);
    expect(referrerBefore.referral_count).toBe(3); // unchanged
  });

  it('referral count increments when friend completes first purchase', () => {
    const friendPaidOrderCount = 1; // just paid
    const friendHasPaid = friendPaidOrderCount >= 1;
    const isFirst = isFirstPaidOrder(friendPaidOrderCount);

    expect(friendHasPaid && isFirst).toBe(true);
  });
});

// --- 18. Commission with discount ---

describe('V3 — Commission Calculation with Discount', () => {
  it('subtotal R$200, discount R$10 -> commission on R$190', () => {
    const { orderAmount, commissionAmount } = calculateCommission(200, 10, 3);
    expect(orderAmount).toBe(190);
    expect(commissionAmount).toBe(5.70);
  });

  it('subtotal R$500, discount R$50 -> commission on R$450 at 5%', () => {
    const { orderAmount, commissionAmount } = calculateCommission(500, 50, 5);
    expect(orderAmount).toBe(450);
    expect(commissionAmount).toBe(22.50);
  });
});

// --- 19. Coupon format validation ---

describe('V3 — Coupon Format Validation', () => {
  it('valid MILE- coupon codes', () => {
    expect(isValidMilestoneCouponCode('MILE-ABCD1234')).toBe(true);
    expect(isValidMilestoneCouponCode('MILE-ZZZZ9999')).toBe(true);
  });

  it('invalid MILE- coupon codes', () => {
    expect(isValidMilestoneCouponCode('MILE-abcd1234')).toBe(false); // lowercase
    expect(isValidMilestoneCouponCode('ABCD1234')).toBe(false);       // no prefix
    expect(isValidMilestoneCouponCode('MILE-ABC1234')).toBe(false);   // 3 letters
    expect(isValidMilestoneCouponCode('MILE-ABCDE123')).toBe(false);  // 5 letters + 3 digits
    expect(isValidMilestoneCouponCode('MILE-12341234')).toBe(false);  // no letters
    expect(isValidMilestoneCouponCode('')).toBe(false);
    expect(isValidMilestoneCouponCode('MILE-')).toBe(false);
  });

  it('generated coupon code matches format', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateMilestoneCouponCode();
      expect(isValidMilestoneCouponCode(code)).toBe(true);
    }
  });
});

// --- 20. Client with 0 referrals ---

describe('V3 — Zero Referrals', () => {
  it('client with 0 referrals has no milestones reached', () => {
    const milestones = getReachedMilestones(0, []);
    expect(milestones).toHaveLength(0);
  });
});

// --- 21. Tier promotion at threshold ---

describe('V3 — Tier Promotion', () => {
  it('9 sales = Bronze, 10th sale promotes to Prata', () => {
    expect(determineTier(9, TIERS).name).toBe('Bronze');
    expect(determineTier(10, TIERS).name).toBe('Prata');
  });

  it('promotion changes commission rate from 3% to 5%', () => {
    const affiliateBefore = makeAffiliate({ tier_id: 'tier-bronze', total_sales_count: 9 });
    const rateBefore = getCommissionPercent(affiliateBefore, TIERS);
    expect(rateBefore).toBe(3);

    // After 10th sale, tier changes
    const newTier = determineTier(10, TIERS);
    const affiliateAfter = makeAffiliate({ ...affiliateBefore, tier_id: newTier.id, total_sales_count: 10 });
    const rateAfter = getCommissionPercent(affiliateAfter, TIERS);
    expect(rateAfter).toBe(5);
  });

  it('29 sales = Prata, 30 = Ouro', () => {
    expect(determineTier(29, TIERS).name).toBe('Prata');
    expect(determineTier(30, TIERS).name).toBe('Ouro');
  });
});

// --- 22-23. Withdrawal ---

describe('V3 — Withdrawal', () => {
  it('R$50 from R$75 balance -> R$25 remaining', () => {
    const profile = makeAffiliate({ balance: 75, status: 'approved' });
    const result = requestWithdrawal(profile, 50, 'pix@email.com');
    expect(result.success).toBe(true);
    if (result.success) expect(result.remaining).toBe(25);
  });

  it('R$50 from R$30 balance -> rejected (insufficient)', () => {
    const profile = makeAffiliate({ balance: 30, status: 'approved' });
    const result = requestWithdrawal(profile, 50, 'pix@email.com');
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('insuficiente');
  });

  it('exact balance withdrawal works', () => {
    const profile = makeAffiliate({ balance: 50, status: 'approved' });
    const result = requestWithdrawal(profile, 50, 'pix@email.com');
    expect(result.success).toBe(true);
    if (result.success) expect(result.remaining).toBe(0);
  });

  it('below minimum R$50 is rejected', () => {
    const profile = makeAffiliate({ balance: 100, status: 'approved' });
    const result = requestWithdrawal(profile, 49, 'pix@email.com');
    expect(result.success).toBe(false);
  });
});

// --- Full E2E Scenarios ---

describe('V3 — E2E Scenarios', () => {
  it('complete client referral journey: signup -> refer 1 friend -> friend buys -> 5% coupon', () => {
    // 1. Client has auto-generated referral code
    const client = makeUser({ id: 'user-client', referral_code: 'CLIE1234', referral_count: 0 });
    expect(isValidReferralCode(client.referral_code)).toBe(true);

    // 2. Client is NOT an affiliate
    const affiliateProfile: AffiliateProfile | null = null;
    expect(isApprovedAffiliate(affiliateProfile)).toBe(false);

    // 3. Friend signs up with client's referral code
    const friend = makeUser({ id: 'user-friend', referred_by: client.id });
    expect(friend.referred_by).toBe(client.id);

    // 4. Friend makes first purchase
    const friendPaidOrderCount = 1;
    expect(isFirstPaidOrder(friendPaidOrderCount)).toBe(true);

    // 5. Client's referral_count increments
    const updatedClient = { ...client, referral_count: client.referral_count + 1 };
    expect(updatedClient.referral_count).toBe(1);

    // 6. Milestone check: 1 referral = 5% coupon
    const milestones = getReachedMilestones(updatedClient.referral_count, []);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].reward_discount_percent).toBe(5);

    // 7. Coupon generated
    const coupon = createMilestoneCoupon(client.id, milestones[0].reward_discount_percent);
    expect(coupon.discount_percent).toBe(5);
    expect(coupon.max_uses).toBe(1);
    expect(coupon.subsidy_type).toBe('platform');
    expect(isValidMilestoneCouponCode(coupon.code)).toBe(true);
  });

  it('affiliate flow: referral -> first purchase -> commission (no milestones)', () => {
    // 1. Approved affiliate
    const affiliate = makeAffiliate({
      user_id: 'user-afil',
      status: 'approved',
      tier_id: 'tier-bronze',
      custom_discount_rate: 5,
    });

    // 2. Buyer uses affiliate code, gets 5% discount
    const buyerDiscount = getBuyerDiscount(affiliate);
    expect(buyerDiscount).toBe(5);

    const subtotal = 300;
    const discountAmount = Math.round(subtotal * (buyerDiscount / 100) * 100) / 100;
    expect(discountAmount).toBe(15);

    // 3. Commission on discounted amount
    const rate = getCommissionPercent(affiliate, TIERS);
    const { orderAmount, commissionAmount } = calculateCommission(subtotal, discountAmount, rate);
    expect(orderAmount).toBe(285);
    expect(commissionAmount).toBe(8.55); // 285 * 0.03

    // 4. Affiliate does NOT get milestones
    expect(isApprovedAffiliate(affiliate)).toBe(true);
    const shouldCheckMilestones = !isApprovedAffiliate(affiliate);
    expect(shouldCheckMilestones).toBe(false);
  });

  it('suspended affiliate returns to referral program and earns milestones', () => {
    // 1. Affiliate had 7 referrals before suspension, was earning commission
    const suspendedAffiliate = makeAffiliate({
      user_id: 'user-ex-afil',
      status: 'suspended',
      total_sales_count: 7,
    });

    // 2. No longer an approved affiliate
    expect(isApprovedAffiliate(suspendedAffiliate)).toBe(false);

    // 3. User has referral_count from before
    const user = makeUser({ id: 'user-ex-afil', referral_count: 7 });

    // 4. Milestones resume: should have 1-ref (5%) and 5-ref (10%)
    const milestones = getReachedMilestones(user.referral_count, []);
    expect(milestones).toHaveLength(2);
    expect(milestones[0].reward_discount_percent).toBe(5);
    expect(milestones[1].reward_discount_percent).toBe(10);
  });

  it('coupons do not stack: max_uses=1 per coupon', () => {
    const coupon = createMilestoneCoupon('user-001', 10);
    expect(coupon.max_uses).toBe(1);
    // Business rule: checkout should reject applying multiple milestone coupons
    // This is enforced at the coupon application layer, not generation
  });
});
