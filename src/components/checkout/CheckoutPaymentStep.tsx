import React, { useState } from 'react';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useCheckout } from '@hooks/checkout';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '@lib/supabase';
import { formatCurrency } from '@utils/formatters';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { ROUTES } from '@constants/routes';
import s from './CheckoutPaymentStep.module.css';

interface MPItem {
  id?: string;
  title: string;
  description?: string;
  picture_url?: string;
  category_id?: string;
  quantity: number;
  unit_price: number;
}

export const CheckoutPaymentStep: React.FC = () => {
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, removeFromCart, setCheckoutScope } = useCart();
  const { state } = useCheckoutContext();
  const { previousStep } = useCheckout();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const { createOrder, isLoading, error } = useCreateOrder();
  const [customerNotes, setCustomerNotes] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Função helper para buscar informações completas dos produtos para o MP
  const formatItemsForMP = async (items: typeof cartItems): Promise<MPItem[]> => {
    const productIds = [...new Set(items.map(item => item.productId))];
    
    // Buscar informações dos produtos
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select(`
        id,
        name,
        description,
        category_id,
        images:product_images(
          image,
          is_primary
        )
      `)
      .in('id', productIds);

    if (productsError) {
      console.error('❌ Erro ao buscar produtos:', productsError);
    }

    return items.map((item) => {
      const product = products?.find(p => p.id === item.productId);
      const primaryImage = product?.images?.find(img => img.is_primary) || product?.images?.[0];
      // As imagens já vêm como URLs completas do banco
      const imageUrl = primaryImage?.image || undefined;

      return {
        id: item.productId,
        title: item.name,
        description: product?.description || item.name,
        picture_url: imageUrl,
        category_id: product?.category_id || 'others',
        quantity: item.quantity,
        unit_price: item.price,
      };
    });
  };

  const handlePayment = async () => {
    if (!state.selectedAddressId || !state.selectedShippingId) {
      setPaymentError('Por favor, complete todas as informações no passo anterior.');
      return;
    }

    setIsProcessingPayment(true);
    setPaymentError(null);

    try {
      // 1. Criar pedido no banco
      console.log('📦 Criando pedido...');
      const order = await createOrder({
        cartItems,
        subtotal: totalPrice,
        shippingAddressId: state.selectedAddressId,
        shippingCost: state.shippingCost,
        shippingOptionId: state.selectedShippingId,
        shippingOptionName: state.selectedShippingName,
        shippingEstimatedDays: state.shippingEstimatedDays,
        couponCode: state.couponCode,
        discountAmount: state.discountAmount,
        couponSubsidyType: state.couponSubsidyType,
        couponSource: state.couponSource,
        campaignId: state.campaignId,
        couponCodeId: state.couponCodeId,
        customerNotes,
      });

      console.log('✅ Pedido criado:', order.id);

      // 2. Formatar items para Mercado Pago
      console.log('🛍️ Formatando items para Mercado Pago...');
      const mpItems = await formatItemsForMP(cartItems);

      // 2.1. Aplicar desconto proporcional nos items (se houver cupom)
      const itemsWithDiscount = mpItems.map((item) => {
        if (state.discountAmount > 0) {
          // Calcular desconto proporcional baseado no preço do item
          const itemTotal = item.unit_price * item.quantity;
          const discountRatio = Math.min(1, state.discountAmount / totalPrice);
          const itemDiscount = itemTotal * discountRatio;
          const discountedPrice = Math.max(0, item.unit_price - (itemDiscount / item.quantity));
          
          return {
            ...item,
            unit_price: Number(discountedPrice.toFixed(2))
          };
        }
        return item;
      });

      console.log('💰 Items com desconto aplicado:', {
        original_total: totalPrice,
        discount: state.discountAmount,
        items: itemsWithDiscount
      });

      // 3. Chamar edge function mp-create-preference
      console.log('💳 Criando preference no Mercado Pago...');
      const { data, error: mpError } = await supabase.functions.invoke(
        'mp-create-preference',
        {
          body: {
            order_id: order.id,
            items: itemsWithDiscount,
            // Base com barra final: edge function monta back_urls como {base}{order_id}/status
            redirect_uri: `${window.location.origin}${ROUTES.ACCOUNT_ORDER_STATUS}`,
            shipping_amount: state.shippingCost,
          },
        }
      );

      if (mpError) {
        let edgeBody: unknown = null;
        try {
          const errWithContext = mpError as { context?: Response };
          if (errWithContext?.context && typeof errWithContext.context.json === 'function') {
            edgeBody = await errWithContext.context.json();
          }
        } catch (_) {}
        console.error('❌ Erro ao criar preference:', mpError, edgeBody);
        const detail = edgeBody && typeof edgeBody === 'object' && 'error' in edgeBody
          ? String((edgeBody as { error?: unknown }).error)
          : mpError.message;
        throw new Error(`Erro ao processar pagamento: ${detail}`);
      }

      if (!data || !data.init_point) {
        throw new Error('Resposta inválida do servidor de pagamento');
      }

      console.log('✅ Preference criada, redirecionando para checkout do MP...');

      const total = totalPrice + state.shippingCost - state.discountAmount;
      trackMetaPixelEvent(canTrackMetaPixel, 'AddPaymentInfo', {
        value: total,
        currency: 'BRL',
        content_ids: cartItems.map((item) => item.productId),
      });

      // 4. Remover apenas os itens deste checkout do carrinho e limpar escopo
      cartItems.forEach((item) => removeFromCart(item.id));
      setCheckoutScope(null);

      // 5. Redirecionar para checkout do Mercado Pago
      window.location.href = data.init_point;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido ao processar pagamento';
      setPaymentError(errorMessage);
      console.error('❌ Erro ao processar pagamento:', err);
      setIsProcessingPayment(false);
    }
  };

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  return (
    <div className={s['checkout-payment-step']}>
      <div className={s['payment-step-header']}>
        <h2 className={s['step-title']}>Revisão Final e Pagamento</h2>
        <p className="step-description">
          Revise seus dados e finalize o pagamento
        </p>
      </div>

      {/* Mensagem de erro */}
      {(error || paymentError) && (
        <div className={s['payment-error']}>
          <p>❌ {error?.message || paymentError}</p>
          <p className={s['error-hint']}>
            Por favor, verifique os dados e tente novamente.
          </p>
        </div>
      )}

      {/* Resumo do pedido */}
      <div className={s['payment-order-summary']}>
        <h3 className={s['summary-section-title']}>Resumo do Pedido</h3>
        <div className={s['summary-details']}>
          <div className={s['summary-row']}>
            <span>Subtotal ({cartItems.length} {cartItems.length === 1 ? 'item' : 'itens'})</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>

          {state.shippingCost > 0 && (
            <div className={s['summary-row']}>
              <span>Frete</span>
              <span>{formatCurrency(state.shippingCost)}</span>
            </div>
          )}

          {state.discountAmount > 0 && (
            <div className={`${s['summary-row']} ${s.discount}`}>
              <span>
                {state.couponDiscountType === 'free_shipping' ? 'Frete Grátis' : 'Desconto'} {state.couponCode && `(${state.couponCode})`}
              </span>
              <span>-{formatCurrency(state.discountAmount)}</span>
            </div>
          )}

          <div className={s['summary-divider']}></div>

          <div className={s['summary-total-row']}>
            <span className={s['total-label']}>Total</span>
            <span className={s['total-value']}>{formatCurrency(total)}</span>
          </div>
        </div>
      </div>

      {/* Campo de observações */}
      <div className={s['payment-notes-section']}>
        <label htmlFor="customer-notes" className={s['notes-label']}>
          Observações (opcional)
        </label>
        <textarea
          id="customer-notes"
          className={s['notes-textarea']}
          value={customerNotes}
          onChange={(e) => setCustomerNotes(e.target.value)}
          placeholder="Alguma observação sobre seu pedido? (ex: horário de entrega, instruções especiais, etc.)"
          rows={4}
          maxLength={500}
        />
        <span className={s['notes-counter']}>
          {customerNotes.length}/500 caracteres
        </span>
      </div>

      {/* Botões de navegação */}
      <div className={s['payment-navigation']}>
        <button
          type="button"
          className="btn-secondary"
          onClick={previousStep}
          disabled={isLoading || isProcessingPayment}
        >
          Voltar
        </button>

        <button
          type="button"
          className={`btn-primary ${s['btn-payment']}`}
          onClick={handlePayment}
          disabled={isLoading || isProcessingPayment || !state.selectedAddressId || !state.selectedShippingId}
        >
          {isLoading || isProcessingPayment ? (
            <>
              <span className={s.spinner}></span>
              Processando...
            </>
          ) : (
            <>
              Finalizar Pagamento
              <span className={s['payment-total']}>{formatCurrency(total)}</span>
            </>
          )}
        </button>
      </div>

      {/* Informações de segurança */}
      <div className={s['payment-security-info']}>
        <p className={s['security-text']}>
          🔒 Seus dados estão protegidos. O pagamento será processado pelo Mercado Pago.
        </p>
      </div>
    </div>
  );
};
