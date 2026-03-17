import { useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { CartItem } from '@contexts/CartContext';

export interface CouponValidationResult {
  couponId: string;
  discountAmount: number;
  subsidyType: 'seller' | 'platform';
}

export const useValidateCoupon = () => {
  const { user } = useAuthSupabase();

  const validateCoupon = useCallback(async (
    code: string,
    cartItems: CartItem[],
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

    // 4. Determinar itens elegíveis
    let eligibleItems = [...cartItems];

    if (coupon.seller_id) {
      // Buscar seller_id de todos os produtos do carrinho em uma query
      const productIds = cartItems.map(item => item.productId);
      const { data: products } = await supabase
        .from('products')
        .select('id, seller_id')
        .in('id', productIds);

      const productSellerMap = new Map(
        (products ?? []).map((p: { id: string; seller_id: string }) => [p.id, p.seller_id])
      );

      eligibleItems = cartItems.filter(
        item => productSellerMap.get(item.productId) === coupon.seller_id
      );

      if (eligibleItems.length === 0) {
        // Buscar nome da loja para mensagem de erro mais clara
        const { data: sellerProfile } = await supabase
          .from('seller_profiles')
          .select('brand_name')
          .eq('id', coupon.seller_id)
          .maybeSingle();
        const storeName = sellerProfile?.brand_name ?? 'esta loja';
        throw new Error(`Este cupom é válido apenas para produtos de ${storeName}`);
      }
    }

    // 5. Aplicar restrição de produtos específicos
    const applicableIds: string[] | null = coupon.applicable_product_ids ?? null;
    if (applicableIds && applicableIds.length > 0) {
      eligibleItems = eligibleItems.filter(item =>
        applicableIds.includes(item.productId)
      );
      if (eligibleItems.length === 0) {
        throw new Error('Este cupom não é válido para os produtos selecionados');
      }
    }

    // 6. Calcular subtotal elegível
    const eligibleSubtotal = eligibleItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // 7. Validar valor mínimo sobre subtotal elegível
    const minAmount = Number(coupon.min_purchase_amount) || 0;
    if (minAmount > 0 && eligibleSubtotal < minAmount) {
      throw new Error(
        `Valor mínimo para este cupom: R$ ${minAmount.toFixed(2).replace('.', ',')}`,
      );
    }

    // 8. Validar elegibilidade do usuário
    if (coupon.applicable_to === 'first_order_only') {
      const { count: paidOrdersCount } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('payment_status', 'PAID');
      if (paidOrdersCount !== null && paidOrdersCount > 0) {
        throw new Error('Este cupom é válido apenas na primeira compra');
      }
    } else if (coupon.applicable_to !== 'all') {
      const userIds: string[] = coupon.applicable_user_ids ?? [];
      const userEmails: string[] = coupon.applicable_user_emails ?? [];
      const byId = userIds.length === 0 || userIds.includes(user.id);
      const byEmail = userEmails.length === 0 || userEmails.includes(user.email ?? '');
      if (!byId && !byEmail) {
        throw new Error('Este cupom não está disponível para o seu perfil');
      }
    }

    // 9. Validar limite de usos por usuário
    const maxPerUser = coupon.max_uses_per_user ?? 1;
    const { count } = await supabase
      .from('coupon_usage')
      .select('id', { count: 'exact', head: true })
      .eq('coupon_id', coupon.id)
      .eq('user_id', user.id);

    if (count !== null && count >= maxPerUser) {
      throw new Error('Você já utilizou este cupom o número máximo de vezes');
    }

    // 10. Calcular desconto sobre o subtotal elegível
    let discountAmount = 0;
    if (coupon.discount_type === 'percentage') {
      discountAmount = eligibleSubtotal * (Number(coupon.discount_value) / 100);
    } else {
      discountAmount = Number(coupon.discount_value);
    }

    // Limitar ao max_discount_amount (se configurado)
    const maxDiscount = coupon.max_discount_amount ? Number(coupon.max_discount_amount) : null;
    if (maxDiscount !== null) {
      discountAmount = Math.min(discountAmount, maxDiscount);
    }

    // Limitar ao subtotal elegível
    discountAmount = Math.min(discountAmount, eligibleSubtotal);

    // Arredondar para 2 casas decimais
    discountAmount = Math.round(discountAmount * 100) / 100;

    const subsidyType: 'seller' | 'platform' = coupon.subsidy_type === 'seller' ? 'seller' : 'platform';

    return { couponId: coupon.id, discountAmount, subsidyType };
  }, [user]);

  return { validateCoupon };
};
