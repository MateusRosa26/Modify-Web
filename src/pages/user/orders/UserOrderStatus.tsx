import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
import { FaCheckCircle, FaClock, FaTimesCircle, FaExclamationCircle } from 'react-icons/fa';
import { FiPackage, FiTruck, FiHome } from 'react-icons/fi';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '@lib/supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { PostPurchaseRecommendations } from '@components/recommendations/PostPurchaseRecommendations/PostPurchaseRecommendations';
import { PageHelmet } from '@components/seo';
import { usePageSEO } from '@hooks/seo';
import { ROUTES } from '@constants/routes';
import s from './UserOrderStatus.module.css';

const META_PURCHASE_SENT_KEY = 'meta_purchase_sent_';

export const UserOrderStatus: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLoading, setIsLoading] = useState(true);
  const [deliveryDays, setDeliveryDays] = useState<number | null>(null);
  const canTrackMetaPixel = useCanTrackMetaPixel();

  const paymentId = searchParams.get('payment_id');
  const status = searchParams.get('status');
  const collectionStatus = searchParams.get('collection_status');
  const statusValue = status || collectionStatus;

  const location = useLocation();
  const { clearCheckoutItems } = useCart();
  const fromCheckout = (location.state as { fromCheckout?: boolean } | null)?.fromCheckout === true;
  const hasClearedCart = useRef(false);
  const seoData = usePageSEO({
    title: 'Status do Pedido',
    description: 'Status do seu pedido na Modify.',
    noIndex: true,
  });

  useEffect(() => {
    if (!fromCheckout) return;
    if (hasClearedCart.current) return;
    if (statusValue !== 'approved' && statusValue !== 'pending' && statusValue !== 'in_process') return;
    hasClearedCart.current = true;
    clearCheckoutItems();
  }, [fromCheckout, statusValue, clearCheckoutItems]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('order_shipments')
      .select('delivery_days')
      .eq('order_id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.delivery_days) setDeliveryDays(data.delivery_days);
      });
  }, [id]);

  useEffect(() => {
    if (isLoading || statusValue !== 'approved' || !id) return;
    const sentKey = META_PURCHASE_SENT_KEY + id;
    try {
      if (sessionStorage.getItem(sentKey)) return;
    } catch {
      return;
    }
    const sendPurchase = async () => {
      let value = 0;
      let contentIds: string[] = [];
      let numItems = 0;
      try {
        const { data: order } = await supabase
          .from('orders')
          .select('total_amount, items:order_items(product_id, quantity)')
          .eq('id', id)
          .single();
        if (order?.total_amount != null) value = Number(order.total_amount);
        const items = (order as { items?: Array<{ product_id: string; quantity: number }> })?.items;
        if (Array.isArray(items)) {
          contentIds = items.map((i) => i.product_id);
          numItems = items.reduce((sum, i) => sum + (i.quantity || 0), 0);
        }
      } catch {
        // mantém value 0
      }
      trackMetaPixelEvent(canTrackMetaPixel, 'Purchase', {
        order_id: id,
        value,
        currency: 'BRL',
        content_ids: contentIds,
        num_items: numItems || contentIds.length,
      });
      try {
        sessionStorage.setItem(sentKey, '1');
      } catch {
        // ignora
      }
    };
    sendPurchase();
  }, [isLoading, statusValue, id, canTrackMetaPixel]);

  const getStatusConfig = () => {
    switch (statusValue) {
      case 'approved':
        return {
          icon: <FaCheckCircle size={64} />,
          className: 'status-success',
          title: 'Pedido Confirmado!',
          message: 'Seu pagamento foi aprovado com sucesso.',
          description: 'Em breve você receberá um e-mail com os detalhes do pedido e o código de rastreio.',
          showNextSteps: true,
        };
      case 'pending':
      case 'in_process':
        return {
          icon: <FaClock size={64} />,
          className: 'status-pending',
          title: 'Aguardando Pagamento',
          message: 'Seu pagamento está sendo processado.',
          description: 'Se você pagou com boleto ou Pix, pode levar até 1 dia útil para a confirmação. Assim que confirmado, seu pedido será separado automaticamente.',
          showNextSteps: false,
        };
      case 'rejected':
        return {
          icon: <FaTimesCircle size={64} />,
          className: 'status-error',
          title: 'Pagamento Recusado',
          message: 'Não foi possível processar seu pagamento.',
          description: 'Verifique os dados do cartão ou tente outra forma de pagamento. Seu carrinho foi preservado.',
          showNextSteps: false,
        };
      case 'cancelled':
        return {
          icon: <FaExclamationCircle size={64} />,
          className: 'status-cancelled',
          title: 'Pagamento Cancelado',
          message: 'O pagamento foi cancelado.',
          description: 'Você pode voltar à loja e tentar realizar o pedido novamente.',
          showNextSteps: false,
        };
      default:
        return {
          icon: <FaClock size={64} />,
          className: 'status-pending',
          title: 'Verificando Pagamento',
          message: 'Aguarde enquanto confirmamos seu pagamento.',
          description: 'Este processo pode levar alguns instantes.',
          showNextSteps: false,
        };
    }
  };

  const statusConfig = getStatusConfig();

  if (isLoading) {
    return (
      <div className={s['order-status-page']}>
        <div className={`${s['status-container']} ${s['status-loading']}`}>
          <div className="loading-spinner"></div>
          <p className={s['loading-text']}>Verificando status do pagamento...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s['order-status-page']}>
      <PageHelmet seoData={seoData} />
      <div className={`${s['status-container']} ${s[statusConfig.className]}`}>
        <div className={s['status-icon']}>{statusConfig.icon}</div>

        <h1 className={s['status-title']}>{statusConfig.title}</h1>
        <p className={s['status-message']}>{statusConfig.message}</p>
        <p className={s['status-description']}>{statusConfig.description}</p>

        {/* Próximos Passos — só para pagamento aprovado */}
        {statusConfig.showNextSteps && (
          <div className={s['next-steps']}>
            <h2 className={s['next-steps-title']}>Próximos Passos</h2>
            <ol className={s['next-steps-list']}>
              <li className={s['next-step-item']}>
                <span className={s['next-step-icon']} aria-hidden="true"><FiPackage /></span>
                <div className={s['next-step-text']}>
                  <strong>Vendedor prepara seu pedido</strong>
                  <span>O vendedor será notificado e iniciará a preparação.</span>
                </div>
              </li>
              <li className={s['next-step-item']}>
                <span className={s['next-step-icon']} aria-hidden="true"><FiTruck /></span>
                <div className={s['next-step-text']}>
                  <strong>Envio da encomenda</strong>
                  <span>Você receberá o código de rastreio por e-mail.</span>
                </div>
              </li>
              <li className={s['next-step-item']}>
                <span className={s['next-step-icon']} aria-hidden="true"><FiHome /></span>
                <div className={s['next-step-text']}>
                  <strong>Entrega na sua casa</strong>
                  <span>
                    {deliveryDays
                      ? `Previsão: até ${deliveryDays} dias úteis após o envio.`
                      : 'Acompanhe o status do pedido a qualquer momento.'}
                  </span>
                </div>
              </li>
            </ol>
          </div>
        )}

        {/* Informações do pedido */}
        {(id || paymentId) && (
          <div className={s['order-info']}>
            {id && (
              <div className={s['info-item']}>
                <span className={s['info-label']}>ID do Pedido</span>
                <span className={s['info-value']}>{id}</span>
              </div>
            )}
            {paymentId && (
              <div className={s['info-item']}>
                <span className={s['info-label']}>ID do Pagamento</span>
                <span className={s['info-value']}>{paymentId}</span>
              </div>
            )}
          </div>
        )}

        {/* Descubra Mais — recomendações pós-compra */}
        {statusConfig.showNextSteps && id && (
          <PostPurchaseRecommendations orderId={id} />
        )}

        {/* Ações */}
        <div className={s['status-actions']}>
          {statusValue === 'rejected' && (
            <button
              onClick={() => navigate(ROUTES.CHECKOUT)}
              className="btn-primary"
            >
              Tentar de novo
            </button>
          )}
          <button
            onClick={() => navigate(`/minha-conta/pedidos/${id}`)}
            className={statusValue === 'rejected' ? 'btn-secondary' : 'btn-primary'}
          >
            Ver Detalhes do Pedido
          </button>
          <button
            onClick={() => navigate('/minha-conta/pedidos')}
            className={statusValue === 'rejected' ? s['btn-text'] : 'btn-secondary'}
          >
            Meus Pedidos
          </button>
          {statusValue !== 'rejected' && (
            <button
              onClick={() => navigate('/')}
              className={s['btn-text']}
            >
              Voltar para a loja
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
