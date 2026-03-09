import { useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export interface CouponValidationResult {
  couponId: string;
  discountAmount: number;
}

export const useValidateCoupon = () => {
  const { user } = useAuthSupabase();

  const validateCoupon = useCallback(async (
    code: string,
    productSubtotal: number,
  ): Promise<CouponValidationResult> => {
    if (!user) throw new Error('Faça login para aplicar um cupom');

    // 1. Buscar cupom ativo
    const { data: coupon, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', code.toUpperCase())
      .eq('is_active', true)
      .maybeSingle();

    if (error || !coupon) throw new Error('Cupom inválido ou não encontrado');

    // 2. Validar datas
    const now = new Date();
    if (coupon.valid_from && new Date(coupon.valid_from) > now) {
      throw new Error('Este cupom ainda não está ativo');
    }
    if (coupon.valid_until && new Date(coupon.valid_until) < now) {
      throw new Error('Este cupom está expirado');
    }

    // 3. Validar limite global de usos
    if (coupon.max_uses !== null && coupon.current_uses >= coupon.max_uses) {
      throw new Error('Este cupom já foi utilizado o número máximo de vezes');
    }

    // 4. Validar valor mínimo (apenas sobre produtos, sem frete)
    const minAmount = Number(coupon.min_purchase_amount) || 0;
    if (minAmount > 0 && productSubtotal < minAmount) {
      throw new Error(
        `Valor mínimo para este cupom: R$ ${minAmount.toFixed(2).replace('.', ',')}`,
      );
    }

    // 5. Validar elegibilidade do usuário
    if (coupon.applicable_to !== 'all') {
      const userIds: string[] = coupon.applicable_user_ids ?? [];
      const userEmails: string[] = coupon.applicable_user_emails ?? [];
      const byId = userIds.length === 0 || userIds.includes(user.id);
      const byEmail = userEmails.length === 0 || userEmails.includes(user.email ?? '');
      if (!byId && !byEmail) {
        throw new Error('Este cupom não está disponível para o seu perfil');
      }
    }

    // 6. Validar limite de usos por usuário
    const maxPerUser = coupon.max_uses_per_user ?? 1;
    const { count } = await supabase
      .from('coupon_usage')
      .select('id', { count: 'exact', head: true })
      .eq('coupon_id', coupon.id)
      .eq('user_id', user.id);

    if (count !== null && count >= maxPerUser) {
      throw new Error('Você já utilizou este cupom o número máximo de vezes');
    }

    // 7. Calcular desconto apenas sobre o subtotal de produtos
    let discountAmount = 0;
    if (coupon.discount_type === 'percentage') {
      discountAmount = productSubtotal * (Number(coupon.discount_value) / 100);
    } else {
      // fixed
      discountAmount = Number(coupon.discount_value);
    }

    // Limitar ao max_discount_amount (se configurado)
    const maxDiscount = coupon.max_discount_amount ? Number(coupon.max_discount_amount) : null;
    if (maxDiscount !== null) {
      discountAmount = Math.min(discountAmount, maxDiscount);
    }

    // Limitar ao subtotal de produtos (desconto não pode ser maior que os produtos)
    discountAmount = Math.min(discountAmount, productSubtotal);

    // Arredondar para 2 casas decimais
    discountAmount = Math.round(discountAmount * 100) / 100;

    return { couponId: coupon.id, discountAmount };
  }, [user]);

  return { validateCoupon };
};
