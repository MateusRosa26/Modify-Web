/**
 * useValidateReferralCode — Validates a referral/affiliate code at checkout.
 * Looks up the code, verifies the affiliate is approved, blocks self-purchase,
 * determines the buyer discount, and returns a ReferralValidationResult.
 */

import { useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

const REFERRER_DISCOUNT_PERCENT = 10;

export interface ReferralValidationResult {
  affiliateId: string;
  code: string;
  discountPercent: number;
  discountAmount: number;
  affiliateName: string;
}

export const useValidateReferralCode = () => {
  const { user } = useAuthSupabase();

  const validateReferralCode = useCallback(async (
    code: string,
    subtotal: number,
  ): Promise<ReferralValidationResult> => {
    if (!user) throw new Error('Faça login para aplicar um código de indicação');

    const normalizedCode = code.trim().toUpperCase();

    // 1. Look up the active referral code
    const { data: referralCode, error: codeError } = await supabase
      .from('referral_codes')
      .select('code, affiliate_id, type, custom_discount_rate')
      .eq('code', normalizedCode)
      .eq('is_active', true)
      .maybeSingle();

    if (codeError || !referralCode) {
      throw new Error('Código de indicação inválido ou não encontrado');
    }

    // 2. Fetch the affiliate profile and verify approval
    const { data: affiliate, error: affiliateError } = await supabase
      .from('affiliate_profiles')
      .select('id, user_id, status, tier_id, custom_discount_rate')
      .eq('id', referralCode.affiliate_id)
      .maybeSingle();

    if (affiliateError || !affiliate) {
      throw new Error('Código de indicação inválido ou não encontrado');
    }

    if (affiliate.status !== 'approved') {
      throw new Error('Este código de indicação não está disponível no momento');
    }

    // 3. Block self-purchase
    if (affiliate.user_id === user.id) {
      throw new Error('Você não pode usar o seu próprio código de indicação');
    }

    // 4. Determine discount percent based on code type
    let discountPercent: number;

    if (referralCode.type === 'referrer') {
      // Referrer codes are valid only for the buyer's first paid order
      const { count: paidOrdersCount } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('payment_status', 'PAID');

      if (paidOrdersCount !== null && paidOrdersCount > 0) {
        throw new Error('Este código é válido apenas para a primeira compra');
      }

      discountPercent = REFERRER_DISCOUNT_PERCENT;
    } else {
      // Affiliate code: prefer custom_discount_rate, fall back to tier's buyer_discount_percent
      const customRate = referralCode.custom_discount_rate ?? affiliate.custom_discount_rate;

      if (customRate !== null && customRate !== undefined) {
        discountPercent = customRate;
      } else if (affiliate.tier_id) {
        const { data: tier, error: tierError } = await supabase
          .from('affiliate_tiers')
          .select('buyer_discount_percent')
          .eq('id', affiliate.tier_id)
          .maybeSingle();

        if (tierError || !tier) {
          throw new Error('Não foi possível calcular o desconto para este código');
        }

        discountPercent = tier.buyer_discount_percent;
      } else {
        throw new Error('Não foi possível calcular o desconto para este código');
      }
    }

    // 5. Calculate discount amount, capped at subtotal
    const rawDiscount = subtotal * (discountPercent / 100);
    const discountAmount = Math.round(Math.min(rawDiscount, subtotal) * 100) / 100;

    // 6. Fetch affiliate's first name for display
    const { data: userData } = await supabase
      .from('users')
      .select('name')
      .eq('id', affiliate.user_id)
      .maybeSingle();

    const fullName: string = userData?.name ?? '';
    const affiliateName = fullName.split(' ')[0] || 'Afiliado';

    return {
      affiliateId: affiliate.id,
      code: normalizedCode,
      discountPercent,
      discountAmount,
      affiliateName,
    };
  }, [user]);

  return { validateReferralCode };
};
