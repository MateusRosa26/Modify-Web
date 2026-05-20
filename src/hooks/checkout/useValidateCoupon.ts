import { useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { CartItem } from '@contexts/CartContext';

export interface CouponValidationResult {
  couponId: string;
  discountAmount: number;
  subsidyType: 'seller' | 'platform';
  source: 'coupon' | 'campaign';
  discountType?: 'percentage' | 'fixed' | 'free_shipping';
  campaignId?: string;
  couponCodeId?: string;
  maxDiscountAmount?: number | null;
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

    if (error || !coupon) {
      const campaignResult = await validateCampaignCode(code, cartItems, user.id);
      if (!campaignResult) throw new Error('Cupom inválido ou não encontrado');
      return campaignResult;
    }

    // Gate de aprovação: cupom de seller não aprovado é tratado como inválido
    // (mensagem genérica para não revelar status de curadoria ao usuário).
    let sellerBrandName = 'esta loja';
    if (coupon.seller_id) {
      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('brand_name, approval_status')
        .eq('id', coupon.seller_id)
        .maybeSingle();
      if (!seller || seller.approval_status !== 'approved') {
        throw new Error('Cupom inválido.');
      }
      sellerBrandName = seller.brand_name ?? 'esta loja';
    }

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
        throw new Error(`Este cupom é válido apenas para produtos de ${sellerBrandName}`);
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
    const couponDiscountType = coupon.discount_type as 'percentage' | 'fixed' | 'free_shipping';

    if (couponDiscountType === 'free_shipping') {
      // Frete grátis: desconto real é calculado no CheckoutContext com base no shippingCost
      discountAmount = 0;
    } else if (couponDiscountType === 'percentage') {
      discountAmount = eligibleSubtotal * (Number(coupon.discount_value) / 100);
    } else {
      discountAmount = Number(coupon.discount_value);
    }

    // Limitar ao max_discount_amount (se configurado)
    const maxDiscount = coupon.max_discount_amount ? Number(coupon.max_discount_amount) : null;
    if (maxDiscount !== null && couponDiscountType !== 'free_shipping') {
      discountAmount = Math.min(discountAmount, maxDiscount);
    }

    // Limitar ao subtotal elegível
    if (couponDiscountType !== 'free_shipping') {
      discountAmount = Math.min(discountAmount, eligibleSubtotal);
    }

    // Arredondar para 2 casas decimais
    discountAmount = Math.round(discountAmount * 100) / 100;

    const subsidyType: 'seller' | 'platform' = coupon.subsidy_type === 'seller' ? 'seller' : 'platform';

    return {
      couponId: coupon.id,
      discountAmount,
      subsidyType,
      source: 'coupon' as const,
      discountType: couponDiscountType,
      maxDiscountAmount: maxDiscount,
    };
  }, [user]);

  async function validateCampaignCode(
    code: string,
    cartItems: CartItem[],
    userId: string | undefined,
  ): Promise<CouponValidationResult | null> {
    if (!userId) return null;

    const { data: codeRow, error: codeErr } = await supabase
      .from('coupon_codes')
      .select('id, campaign_id, customer_id, status')
      .eq('code', code.toUpperCase())
      .maybeSingle();

    if (codeErr || !codeRow) return null;

    if (codeRow.status !== 'sent') {
      if (codeRow.status === 'used') throw new Error('Este cupom já foi utilizado');
      if (codeRow.status === 'expired') throw new Error('Este cupom expirou');
      return null;
    }

    if (codeRow.customer_id !== userId) {
      throw new Error('Este cupom é exclusivo para outro cliente');
    }

    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', codeRow.campaign_id)
      .eq('is_active', true)
      .single();

    if (campaignErr || !campaign) throw new Error('Campanha inativa ou não encontrada');

    // Gate de aprovação: campanha de seller não aprovado é tratada como inválida
    if (campaign.seller_id) {
      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('approval_status')
        .eq('id', campaign.seller_id)
        .maybeSingle();
      if (!seller || seller.approval_status !== 'approved') {
        throw new Error('Cupom inválido.');
      }
    }

    const now = new Date();
    if (campaign.valid_from && new Date(campaign.valid_from) > now) {
      throw new Error('Este cupom ainda não está válido');
    }
    if (campaign.valid_until && new Date(campaign.valid_until) < now) {
      throw new Error('Este cupom expirou');
    }

    // Filter cart items by seller
    const productIds = cartItems.map((item) => item.productId);
    const { data: products } = await supabase
      .from('products')
      .select('id, seller_id')
      .in('id', productIds);

    const eligibleItems = cartItems.filter((item) =>
      (products || []).some((p) => p.id === item.productId && p.seller_id === campaign.seller_id),
    );

    if (eligibleItems.length === 0) {
      throw new Error('Nenhum item do carrinho é desta loja');
    }

    const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    if (campaign.min_purchase_amount && eligibleSubtotal < campaign.min_purchase_amount) {
      throw new Error(`Compra mínima de R$ ${Number(campaign.min_purchase_amount).toFixed(2).replace('.', ',')} para este cupom`);
    }

    let discountAmount: number;
    if (campaign.discount_type === 'percentage') {
      discountAmount = eligibleSubtotal * (campaign.discount_value / 100);
    } else if (campaign.discount_type === 'free_shipping') {
      discountAmount = 0;
    } else {
      discountAmount = Number(campaign.discount_value);
    }

    if (campaign.max_discount_amount && campaign.discount_type !== 'free_shipping') {
      discountAmount = Math.min(discountAmount, Number(campaign.max_discount_amount));
    }
    if (campaign.discount_type !== 'free_shipping') {
      discountAmount = Math.min(discountAmount, eligibleSubtotal);
    }
    discountAmount = Math.round(discountAmount * 100) / 100;

    return {
      couponId: campaign.id,
      discountAmount,
      subsidyType: 'seller',
      source: 'campaign',
      discountType: campaign.discount_type as 'percentage' | 'fixed' | 'free_shipping',
      campaignId: campaign.id,
      couponCodeId: codeRow.id,
      maxDiscountAmount: campaign.max_discount_amount ? Number(campaign.max_discount_amount) : null,
    };
  }

  return { validateCoupon };
};
