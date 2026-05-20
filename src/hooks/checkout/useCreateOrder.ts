import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { CartItem } from '@contexts/CartContext';

export interface CreateOrderData {
  cartItems: CartItem[];
  subtotal: number;
  shippingAddressId: string;
  shippingCost: number;
  shippingOptionId: string;
  shippingOptionName?: string | null;
  shippingEstimatedDays?: number | null;
  couponCode?: string | null;
  discountAmount: number;
  couponSubsidyType?: 'seller' | 'platform' | null;
  couponSource?: 'coupon' | 'campaign' | null;
  campaignId?: string | null;
  couponCodeId?: string | null;
  customerNotes?: string;
}

export interface CreatedOrder {
  id: string;
  order_number: string | null;
  total_amount: number;
}

export const useCreateOrder = () => {
  const { user } = useAuthSupabase();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Função helper para buscar seller_id do primeiro item do carrinho
  // seller_id em orders referencia seller_profiles.id (não user_id)
  const getSellerIdFromCart = useCallback(async (cartItems: CartItem[]): Promise<string | null> => {
    if (!cartItems || cartItems.length === 0) return null;

    try {
      const firstItem = cartItems[0];
      const { data: product, error } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', firstItem.productId)
        .maybeSingle();

      if (error || !product || !product.seller_id) {
        console.error('❌ Produto não encontrado para buscar seller_id:', firstItem.productId);
        throw new Error('Produto não encontrado');
      }

      // Verificar se o seller_profile existe e está aprovado
      const { data: sellerProfile, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('id, approval_status')
        .eq('id', product.seller_id)
        .maybeSingle();

      if (sellerError || !sellerProfile) {
        console.error('❌ Seller profile não encontrado:', product.seller_id);
        throw new Error('Vendedor não encontrado');
      }

      if (sellerProfile.approval_status !== 'approved') {
        throw new Error('Esta loja não está disponível para pedidos no momento.');
      }

      // Retornar seller_profiles.id diretamente (não user_id)
      return product.seller_id;
    } catch (error) {
      console.error('❌ Erro ao buscar seller_id do carrinho:', error);
      throw error;
    }
  }, []);


  const createOrder = useCallback(async (data: CreateOrderData): Promise<CreatedOrder> => {
    if (!user) {
      throw new Error('Usuário não autenticado');
    }

    setIsLoading(true);
    setError(null);

    try {
      // 1. Buscar seller_id
      const sellerId = await getSellerIdFromCart(data.cartItems);
      if (!sellerId) {
        throw new Error('Não foi possível identificar o vendedor');
      }

      // 2. Calcular totais
      const totalAmount = data.subtotal + data.shippingCost - data.discountAmount;

      // 3. Criar pedido
      const now = new Date().toISOString();
      const isSellerCoupon = data.couponSubsidyType === 'seller';
      console.log('📦 Criando pedido no banco de dados...');

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          user_id: user.id,
          seller_id: sellerId,
          status: 'PENDING_PAYMENT',
          order_type: 'READY_TO_WEAR', // TODO: Determinar tipo baseado no produto
          payment_method: 'MERCADO_PAGO',
          payment_status: 'PENDING',
          subtotal: data.subtotal,
          shipping_cost: data.shippingCost,
          tax_amount: 0, // TODO: Calcular impostos se necessário
          discount_amount: data.discountAmount,
          total_amount: totalAmount,
          billing_address_id: data.shippingAddressId,
          coupon_code: data.couponCode || null,
          referral_code: null,
          coupon_discount_amount: data.couponCode ? (data.discountAmount || 0) : 0,
          seller_subsidy: isSellerCoupon ? data.discountAmount : 0,
          platform_subsidy: isSellerCoupon ? 0 : (data.discountAmount || 0),
          customer_notes: data.customerNotes || null,
          order_date: now,
          created_at: now,
          updated_at: now,
        })
        .select('id, order_number, total_amount')
        .maybeSingle();

      if (orderError) {
        console.error('❌ Erro ao criar pedido:', orderError);
        throw new Error(`Erro ao criar pedido: ${orderError.message}`);
      }

      if (!order) {
        throw new Error('Pedido não foi criado');
      }

      console.log('✅ Pedido criado:', order.id);

      // 4. Criar order_items
      console.log('📦 Criando itens do pedido...');
      const orderItems = data.cartItems.map((item) => ({
        order_id: order.id,
        product_id: item.productId,
        quantity: item.quantity,
        unit_price: item.price,
        total_price: item.price * item.quantity,
        selected_size: item.size,
        selected_color: item.color.name,
        sku: item.sku ?? null,
        created_at: now,
        updated_at: now,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) {
        console.error('❌ Erro ao criar itens do pedido:', itemsError);
        // Tentar deletar o pedido criado
        await supabase.from('orders').delete().eq('id', order.id);
        throw new Error(`Erro ao criar itens do pedido: ${itemsError.message}`);
      }

      console.log('✅ Itens do pedido criados');

      // 5. Criar order_shipments com o serviço de frete selecionado
      if (data.shippingOptionId) {
        console.log('🚚 Criando registro de envio...');
        try {
          // Buscar CEP de origem do vendedor
          let originPostalCode = '';
          const { data: sellerAddr } = await supabase
            .from('seller_addresses')
            .select('postal_code')
            .eq('seller_id', sellerId)
            .eq('is_default', true)
            .eq('is_active', true)
            .maybeSingle();

          if (sellerAddr?.postal_code) {
            originPostalCode = sellerAddr.postal_code.replace(/\D/g, '');
          } else {
            // Fallback: endereço padrão do usuário do vendedor
            const { data: sellerUser } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', sellerId)
              .maybeSingle();

            if (sellerUser?.user_id) {
              const { data: userAddr } = await supabase
                .from('addresses')
                .select('postal_code')
                .eq('user_id', sellerUser.user_id)
                .eq('is_default', true)
                .eq('is_active', true)
                .maybeSingle();

              if (userAddr?.postal_code) {
                originPostalCode = userAddr.postal_code.replace(/\D/g, '');
              }
            }
          }

          if (!originPostalCode) {
            console.warn('⚠️ CEP de origem do vendedor não encontrado. order_shipments será criado sem CEP de origem.');
          }

          // Buscar dimensões e peso dos produtos
          const productIds = [...new Set(data.cartItems.map((i) => i.productId))];
          const { data: products } = await supabase
            .from('products')
            .select('id, weight, package_width, package_height, package_length')
            .in('id', productIds);

          let totalWeight = 0;
          let maxWidth = 10;
          let maxHeight = 10;
          let maxLength = 10;

          if (products && products.length > 0) {
            for (const item of data.cartItems) {
              const product = products.find((p) => p.id === item.productId);
              if (product) {
                // Peso no banco está sempre em gramas — converter para kg (consistente com me-shipping-quote)
                const rawWeight = Number(product.weight) || 100;
                const weightKg = (rawWeight / 1000) * item.quantity;
                totalWeight += weightKg;
                maxWidth = Math.max(maxWidth, Number(product.package_width) || 10);
                maxHeight = Math.max(maxHeight, Number(product.package_height) || 10);
                maxLength = Math.max(maxLength, Number(product.package_length) || 10);
              }
            }
          }

          const weightKg = Math.max(0.01, Math.min(1000, Math.round(totalWeight * 100) / 100)) || 0.5;

          const { error: shipmentError } = await supabase
            .from('order_shipments')
            .insert({
              order_id: order.id,
              me_service_id: data.shippingOptionId,
              me_service_name: data.shippingOptionName ?? null,
              destination_address_id: data.shippingAddressId,
              origin_postal_code: originPostalCode || null,
              weight_kg: weightKg,
              height_cm: maxHeight,
              width_cm: maxWidth,
              length_cm: maxLength,
              shipping_cost: data.shippingCost,
              delivery_days: data.shippingEstimatedDays ?? null,
              status: 'QUOTED',
            });

          if (shipmentError) {
            console.warn('⚠️ Erro ao criar order_shipments:', shipmentError);
          } else {
            console.log('✅ Registro de envio criado com me_service_id:', data.shippingOptionId);
          }
        } catch (shipmentErr) {
          console.warn('⚠️ Erro inesperado ao criar order_shipments:', shipmentErr);
        }
      }

      // 6. Aplicar cupom (se houver)
      if (data.couponCode) {
        console.log('🎟️ Aplicando cupom...');

        if (data.couponSource === 'campaign' && data.couponCodeId && data.campaignId) {
          // Campaign code path
          const { data: updatedCode, error: codeUpdateError } = await supabase
            .from('coupon_codes')
            .update({
              status: 'used',
              used_at: new Date().toISOString(),
              order_id: order.id,
              discount_amount: data.discountAmount,
            })
            .eq('id', data.couponCodeId)
            .eq('status', 'sent')
            .select('id')
            .maybeSingle();

          if (codeUpdateError) {
            console.warn('⚠️ Erro ao marcar coupon_code como usado:', codeUpdateError);
          } else if (!updatedCode) {
            console.warn('⚠️ Código de campanha já utilizado por outra transação');
          }

          const { error: campaignUsageError } = await supabase
            .from('campaign_usage')
            .insert({
              coupon_code_id: data.couponCodeId,
              campaign_id: data.campaignId,
              order_id: order.id,
              user_id: user.id,
              original_amount: data.subtotal,
              discount_amount: data.discountAmount,
              final_amount: data.subtotal - data.discountAmount,
              used_at: new Date().toISOString(),
            });

          if (campaignUsageError) {
            console.warn('⚠️ Erro ao registrar uso da campanha:', campaignUsageError);
          } else {
            console.log('✅ Cupom de campanha aplicado com sucesso');
          }
        } else {
          // Manual coupon path
          const { data: coupon, error: couponFetchError } = await supabase
            .from('coupons')
            .select('id')
            .eq('code', data.couponCode)
            .eq('is_active', true)
            .maybeSingle();

          if (couponFetchError) {
            console.warn('⚠️ Erro ao buscar cupom:', couponFetchError);
            // Não falhar o pedido por causa do cupom, apenas logar
          } else if (coupon) {
            const { error: couponUsageError } = await supabase
              .from('coupon_usage')
              .insert({
                coupon_id: coupon.id,
                order_id: order.id,
                user_id: user.id,
                // original_amount e final_amount referem-se apenas ao subtotal de produtos
                original_amount: data.subtotal,
                discount_amount: data.discountAmount,
                final_amount: data.subtotal - data.discountAmount,
                status: 'pending',
                used_at: new Date().toISOString(),
              });

            if (couponUsageError) {
              console.warn('⚠️ Erro ao registrar uso do cupom:', couponUsageError);
              // Não falhar o pedido por causa do cupom, apenas logar
            } else {
              console.log('✅ Cupom aplicado com sucesso');
            }
          }
        }
      }

      console.log('✅ Pedido criado com sucesso:', order.id);

      return {
        id: order.id,
        order_number: order.order_number,
        total_amount: order.total_amount,
      };
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Erro desconhecido ao criar pedido');
      setError(error);
      console.error('❌ Erro ao criar pedido:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [user, getSellerIdFromCart]);

  return {
    createOrder,
    isLoading,
    error,
  };
};
