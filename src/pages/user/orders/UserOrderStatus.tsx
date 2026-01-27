import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { FaCheckCircle, FaClock, FaTimesCircle, FaExclamationCircle } from 'react-icons/fa';
import './UserOrderStatus.css';

export const UserOrderStatus: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLoading, setIsLoading] = useState(true);

  // Parâmetros retornados pelo Mercado Pago
  const paymentId = searchParams.get('payment_id');
  const status = searchParams.get('status');
  const merchantOrderId = searchParams.get('merchant_order_id');
  const collectionStatus = searchParams.get('collection_status');

  useEffect(() => {
    // Simular loading (pode ser usado para buscar status atualizado do pedido)
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  const getStatusConfig = () => {
    // Status do Mercado Pago:
    // approved - pagamento aprovado
    // pending - pagamento pendente
    // in_process - em processamento
    // rejected - pagamento rejeitado
    // cancelled - cancelado
    const statusValue = status || collectionStatus;

    switch (statusValue) {
      case 'approved':
        return {
          icon: <FaCheckCircle size={64} />,
          className: 'status-success',
          title: 'Pagamento Aprovado!',
          message: 'Seu pedido foi confirmado e será processado em breve.',
          description: 'Você receberá um e-mail com os detalhes do pedido e informações de envio.',
        };
      case 'pending':
      case 'in_process':
        return {
          icon: <FaClock size={64} />,
          className: 'status-pending',
          title: 'Pagamento Pendente',
          message: 'Seu pagamento está sendo processado.',
          description: 'Assim que for confirmado, você receberá uma notificação por e-mail.',
        };
      case 'rejected':
        return {
          icon: <FaTimesCircle size={64} />,
          className: 'status-error',
          title: 'Pagamento Recusado',
          message: 'Não foi possível processar seu pagamento.',
          description: 'Por favor, verifique seus dados e tente novamente.',
        };
      case 'cancelled':
        return {
          icon: <FaExclamationCircle size={64} />,
          className: 'status-cancelled',
          title: 'Pagamento Cancelado',
          message: 'O pagamento foi cancelado.',
          description: 'Você pode tentar realizar o pedido novamente.',
        };
      default:
        return {
          icon: <FaClock size={64} />,
          className: 'status-pending',
          title: 'Processando Pagamento',
          message: 'Aguarde enquanto confirmamos seu pagamento.',
          description: 'Este processo pode levar alguns minutos.',
        };
    }
  };

  const statusConfig = getStatusConfig();

  if (isLoading) {
    return (
      <div className="order-status-page">
        <div className="status-container status-loading">
          <div className="loading-spinner"></div>
          <p>Verificando status do pagamento...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="order-status-page">
      <div className={`status-container ${statusConfig.className}`}>
        <div className="status-icon">{statusConfig.icon}</div>
        
        <h1 className="status-title">{statusConfig.title}</h1>
        <p className="status-message">{statusConfig.message}</p>
        <p className="status-description">{statusConfig.description}</p>

        {/* Informações do pedido */}
        <div className="order-info">
          <div className="info-item">
            <span className="info-label">Número do Pedido:</span>
            <span className="info-value">{id}</span>
          </div>
          {paymentId && (
            <div className="info-item">
              <span className="info-label">ID do Pagamento:</span>
              <span className="info-value">{paymentId}</span>
            </div>
          )}
          {merchantOrderId && (
            <div className="info-item">
              <span className="info-label">ID da Ordem:</span>
              <span className="info-value">{merchantOrderId}</span>
            </div>
          )}
        </div>

        {/* Ações */}
        <div className="status-actions">
          <button
            onClick={() => navigate(`/user/orders/${id}`)}
            className="btn-primary"
          >
            Ver Detalhes do Pedido
          </button>
          <button
            onClick={() => navigate('/user/orders')}
            className="btn-secondary"
          >
            Ver Todos os Pedidos
          </button>
          <button
            onClick={() => navigate('/')}
            className="btn-text"
          >
            Voltar para Home
          </button>
        </div>
      </div>
    </div>
  );
};
