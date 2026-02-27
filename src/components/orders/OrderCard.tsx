import React, { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency, formatRelativeDate } from '@utils/formatters';
import { InvoiceUploadModal } from './InvoiceUploadModal';
import { useOrderInvoice } from '@hooks/seller/use-order-invoice';
import { FiFileText } from 'react-icons/fi';
import useMelhorEnvio from '@/hooks/shipment/use-melhor-envio';
import './OrderCard.css';
import { EmailService } from '@/utils/email';
import { AlertModal } from '@components/common/AlertModal';

interface OrderCardProps {
  order: SellerOrder;
  onViewDetails: (order: SellerOrder) => void;
  statusLabels: Record<string, string>;
}

// Mapear status para classes CSS equivalentes
const getStatusClass = (status: string): string => {
  const statusMap: Record<string, string> = {
    'DELIVERED': 'completed'
  };
  return statusMap[status] || status.toLowerCase();
};

export const OrderCard: React.FC<OrderCardProps> = ({ order, onViewDetails, statusLabels }) => {
  // DEBUG: Verificar se order.id existe
  console.log('🔍 OrderCard renderizado:', {
    order_id: order.id,
    order_number: order.order_number,
    has_id: !!order.id,
    id_type: typeof order.id
  });

  const queryClient = useQueryClient();
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [isLoadingLabel, setIsLoadingLabel] = useState(false);
  const [labelUrl, setLabelUrl] = useState<string | null>(null);
  const [labelIsEmbeddable, setLabelIsEmbeddable] = useState(false);
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [labelErrorMessage, setLabelErrorMessage] = useState<string | null>(null);
  const hasLabelPurchased = order.has_label_purchased === true;
  const [isPurchasingLabel, setIsPurchasingLabel] = useState(false);
  const [labelGenError, setLabelGenError] = useState<string | null>(null);
  const shippableStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED'];
  const canRequestLabel = !hasLabelPurchased && shippableStatuses.includes(order.status || '');
  const { purchaseShippingLabel, downloadShippingLabelPDF, downloadContentDeclarationPDF } = useMelhorEnvio();
  // Estado para Declaração de Conteúdo (DACE)
  const [isLoadingDace, setIsLoadingDace] = useState(false);
  const [daceUrl, setDaceUrl] = useState<string | null>(null);
  const [daceIsEmbeddable, setDaceIsEmbeddable] = useState(false);
  const [daceModalOpen, setDaceModalOpen] = useState(false);
  const [daceGenError, setDaceGenError] = useState<string | null>(null);
  const { invoices } = useOrderInvoice(order.id);
  const hasInvoiceAttached = invoices && invoices.length >= 1;
  const [purchaseAlert, setPurchaseAlert] = useState<{ isOpen: boolean; type: 'success' | 'error'; title: string; message: string }>({
    isOpen: false, type: 'success', title: '', message: ''
  });

  const handleUploadSuccess = async (
    orderId: string,
    invoice?: { file_url: string; file_name: string; file_path: string }
  ) => {
    console.log('📦 handleUploadSuccess chamado:', {
      orderId_param: orderId,
      order_id_component: order.id,
      order_number: order.order_number,
      order_status: order.status
    });

    const customerEmail = order.customer?.email;
    const customerName = order.customer
      ? [order.customer.first_name, order.customer.last_name].filter(Boolean).join(' ') || undefined
      : undefined;

    if (customerEmail && invoice?.file_url) {
      try {
        const emailService = EmailService.getInstance();
        const emailSent = await emailService.sendOrderInvoiceEmail({
          to: customerEmail,
          orderNumber: order.order_number,
          customerName: customerName || undefined,
          invoiceUrl: invoice.file_url,
          invoiceFileName: invoice.file_name,
          filePath: invoice.file_path
        });
        if (!emailSent) {
          console.warn('NF-e enviada ao comprador por email falhou (NF-e foi anexada).');
        } else {
          console.log('✅ Email com NF-e enviado com sucesso para:', customerEmail);
        }
      } catch (error) {
        console.error('Erro ao enviar NF-e por email ao comprador:', error);
      }
    }

  };

  const handleCloseLabelModal = useCallback(() => {
    setLabelModalOpen(false);
    setLabelUrl(null);
    setLabelIsEmbeddable(false);
    setLabelErrorMessage(null);
  }, []);

  const handleCloseDaceModal = useCallback(() => {
    setDaceModalOpen(false);
    setDaceUrl(null);
    setDaceIsEmbeddable(false);
  }, []);

  const handleGenerateDace = async () => {
    setIsLoadingDace(true);
    setDaceUrl(null);
    setDaceIsEmbeddable(false);
    setDaceGenError(null);
    try {
      const result = await downloadContentDeclarationPDF(order.id);
      if (result.url) {
        setDaceUrl(result.url);
        if (result.isEmbeddable) {
          setDaceIsEmbeddable(true);
        } else if (result.isBlobUrl) {
          window.open(result.url, '_blank', 'noopener,noreferrer');
          setTimeout(() => URL.revokeObjectURL(result.url!), 60_000);
        } else {
          window.open(result.url, '_blank', 'noopener,noreferrer');
        }
        setDaceModalOpen(true);
      } else {
        setDaceGenError(result.message || 'Não foi possível obter a declaração de conteúdo. Acesse o painel do Melhor Envio.');
      }
    } catch (error) {
      console.error('Erro ao gerar declaração de conteúdo:', error);
      setDaceGenError(error instanceof Error ? error.message : 'Erro ao gerar declaração de conteúdo. Tente novamente.');
    } finally {
      setIsLoadingDace(false);
    }
  };

  const handlePurchaseLabel = async () => {
    setIsPurchasingLabel(true);
    try {
      await purchaseShippingLabel(order.id);
      queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
      setPurchaseAlert({
        isOpen: true,
        type: 'success',
        title: 'Etiqueta solicitada com sucesso!',
        message: 'Use o botão "Baixar Etiqueta" para baixar o PDF da etiqueta de envio.'
      });
    } catch (error) {
      console.error('❌ Erro ao solicitar etiqueta:', error);
      setPurchaseAlert({
        isOpen: true,
        type: 'error',
        title: 'Erro ao solicitar etiqueta',
        message: 'Não foi possível solicitar a etiqueta: ' + (error instanceof Error ? error.message : String(error))
      });
    } finally {
      setIsPurchasingLabel(false);
    }
  };

  const handleGenerateLabel = async () => {
    setIsLoadingLabel(true);
    setLabelUrl(null);
    setLabelIsEmbeddable(false);
    setLabelErrorMessage(null);
    setLabelGenError(null);
    try {
      const result = await downloadShippingLabelPDF(order.id, `etiqueta-pedido-${order.order_number}.pdf`);
      if (result.url) {
        setLabelUrl(result.url);
        if (result.isEmbeddable) {
          setLabelIsEmbeddable(true);
        } else if (result.isBlobUrl) {
          window.open(result.url, '_blank', 'noopener,noreferrer');
          setTimeout(() => URL.revokeObjectURL(result.url!), 60_000);
        } else {
          window.open(result.url, '_blank', 'noopener,noreferrer');
        }
        setLabelModalOpen(true);
      } else {
        // Sem URL: exibir AlertModal de erro
        setLabelGenError(result.message || 'Não foi possível obter a etiqueta. Acesse o painel do Melhor Envio para baixar manualmente.');
      }
    } catch (error) {
      console.error('Erro ao gerar etiqueta:', error);
      setLabelGenError(error instanceof Error ? error.message : 'Erro ao gerar etiqueta de envio. Tente novamente ou acesse o painel do Melhor Envio.');
    } finally {
      setIsLoadingLabel(false);
    }
  };

  const handleAttachInvoice = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevenir que abra o modal de detalhes
    setShowInvoiceModal(true);
  };

  return (
    <div className="order-card">
      {/* Header: Número do Pedido e Data */}
      <div className="order-card-header">
        <span className="order-number">Pedido #{order.order_number}</span>
        <span className="order-date" title={order.created_at ? new Date(order.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : undefined}>
          {order.created_at ? (() => {
            const relative = formatRelativeDate(order.created_at);
            const date = new Date(order.created_at);
            const timeStr = date.toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const isRecent = /^(Agora|Ontem|há )/.test(relative);
            if (isRecent) return <>{relative} · {timeStr}</>;
            const full = date.toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            return full.replace(/\./g, '').replace(/,\s*/, ' - ');
          })() : '—'}
        </span>
      </div>

      {/* Body: Informações do Pedido */}
      <div className="order-card-body">
        <div className="order-info-group">
          <div className="order-info-item">
            <span className="order-info-label">Produtos</span>
            <div className="order-products-list">
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => (
                  <div key={item.id} className="order-product-item">
                    <span className="product-quantity">{item.quantity}x</span>
                    <span className="product-name">{item.product?.name || 'Produto não encontrado'}</span>
                  </div>
                ))
              ) : (
                <span className="order-info-value">Nenhum item</span>
              )}
            </div>
          </div>
        </div>
        <div className="order-status-wrapper">
          <span className={`order-status status-${getStatusClass(order.status || '')}`}>
            {statusLabels[order.status] || order.status}
          </span>
        </div>
      </div>

      {/* Footer: Valor total (esquerda) + Ações (direita) */}
      <div className="order-card-footer">
        <div className="order-footer-total">
          <span className="order-info-label">Valor Total</span>
          <span className="order-info-value order-value">{formatCurrency(order.total_amount)}</span>
        </div>
        <div className="order-footer-actions">
        <button
          onClick={handleAttachInvoice}
          className={`btn-attach-invoice${hasInvoiceAttached ? ' btn-attach-invoice-attached' : ''}`}
          title={hasInvoiceAttached ? 'NF-e Anexada' : 'Anexar NF-e'}
        >
          <FiFileText />
          {hasInvoiceAttached ? 'NF-e Anexada' : 'Anexar NF-e'}
        </button>
        {hasLabelPurchased && (
          <button
            className="btn-contextual btn-placeholder"
            onClick={handleGenerateLabel}
            disabled={isLoadingLabel}
          >
            {isLoadingLabel ? 'Carregando...' : 'Baixar Etiqueta'}
          </button>
        )}
        {hasLabelPurchased && (
          <button
            className="btn-contextual btn-placeholder"
            onClick={handleGenerateDace}
            disabled={isLoadingDace}
            title="Declaração de Conteúdo (DACE)"
          >
            {isLoadingDace ? 'Carregando...' : 'Declaração de Conteúdo'}
          </button>
        )}
        {canRequestLabel && (
          <button
            className="btn-contextual btn-placeholder"
            onClick={handlePurchaseLabel}
            disabled={isPurchasingLabel}
          >
            {isPurchasingLabel ? 'Solicitando...' : 'Solicitar Etiqueta'}
          </button>
        )}
        <button
          onClick={() => onViewDetails(order)}
          className="btn-view"
        >
          Ver Detalhes
        </button>
        </div>
      </div>

      {/* Modal de erro ao gerar etiqueta */}
      <AlertModal
        isOpen={!!labelGenError}
        type="error"
        title="Erro ao gerar etiqueta"
        message={labelGenError ?? ''}
        onClose={() => setLabelGenError(null)}
        buttonText="Abrir Melhor Envio"
        onAction={() => {
          setLabelGenError(null);
          window.open('https://melhorenvio.com.br/remessas', '_blank', 'noopener,noreferrer');
        }}
        secondaryButtonText="Fechar"
        onSecondaryAction={() => setLabelGenError(null)}
      />

      {/* Modal de erro ao gerar declaração de conteúdo */}
      <AlertModal
        isOpen={!!daceGenError}
        type="error"
        title="Erro ao gerar declaração de conteúdo"
        message={daceGenError ?? ''}
        onClose={() => setDaceGenError(null)}
        buttonText="Abrir Melhor Envio"
        onAction={() => {
          setDaceGenError(null);
          window.open('https://melhorenvio.com.br/remessas', '_blank', 'noopener,noreferrer');
        }}
        secondaryButtonText="Fechar"
        onSecondaryAction={() => setDaceGenError(null)}
      />

      {/* Modal de resultado da compra de etiqueta */}
      <AlertModal
        isOpen={purchaseAlert.isOpen}
        type={purchaseAlert.type}
        title={purchaseAlert.title}
        message={purchaseAlert.message}
        onClose={() => setPurchaseAlert(prev => ({ ...prev, isOpen: false }))}
        buttonText={purchaseAlert.type === 'success' ? 'Ok' : 'Fechar'}
        onAction={() => setPurchaseAlert(prev => ({ ...prev, isOpen: false }))}
        autoClose={purchaseAlert.type === 'success'}
        autoCloseDelay={4000}
      />

      {/* Modal de Upload de NF-e */}
      <InvoiceUploadModal
        orderId={order.id}
        orderNumber={order.order_number}
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      {/* Modal de Declaração de Conteúdo (DACE) — portal para evitar problemas de stacking context */}
      {daceModalOpen && createPortal(
        <div
          className="label-modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) handleCloseDaceModal(); }}
        >
          <div
            className={`label-modal-content${daceIsEmbeddable ? ' label-modal-has-pdf' : ''}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="label-modal-header">
              <h3>Declaração de Conteúdo — Pedido #{order.order_number}</h3>
              <button className="label-modal-close" onClick={handleCloseDaceModal}>×</button>
            </div>
            <div className="label-modal-body">
              {daceUrl && daceIsEmbeddable ? (
                <div className="label-modal-embed-container">
                  <iframe
                    src={daceUrl}
                    title={`Declaração de Conteúdo — Pedido #${order.order_number}`}
                    className="label-modal-iframe"
                  />
                  <div className="label-modal-embed-actions">
                    <a href={daceUrl} target="_blank" rel="noopener noreferrer" className="btn-label-open">
                      Abrir em nova aba
                    </a>
                    <a href={daceUrl} download className="btn-label-download">
                      Baixar PDF
                    </a>
                  </div>
                </div>
              ) : daceUrl ? (
                <div className="label-modal-external">
                  <p className="label-modal-hint">A declaração foi aberta em uma nova aba. Se o popup foi bloqueado, clique no botão abaixo.</p>
                  <a href={daceUrl} target="_blank" rel="noopener noreferrer" className="btn-label-open">
                    Abrir Declaração de Conteúdo
                  </a>
                </div>
              ) : (
                <div className="label-modal-external">
                  <p className="label-modal-hint">Declaração de conteúdo aberta em nova aba para impressão.</p>
                  <a href="https://melhorenvio.com.br/remessas" target="_blank" rel="noopener noreferrer" className="btn-label-open">
                    Acessar Melhor Envio
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Etiqueta de Envio — renderizado via portal para evitar problemas de stacking context */}
      {labelModalOpen && createPortal(
        <div
          className="label-modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) handleCloseLabelModal(); }}
        >
          <div
            className={`label-modal-content${labelIsEmbeddable ? ' label-modal-has-pdf' : ''}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="label-modal-header">
              <h3>Etiqueta de Envio — Pedido #{order.order_number}</h3>
              <button className="label-modal-close" onClick={handleCloseLabelModal}>×</button>
            </div>
            <div className="label-modal-body">
              {labelUrl && labelIsEmbeddable ? (
                <div className="label-modal-embed-container">
                  <iframe
                    src={labelUrl}
                    title={`Etiqueta de Envio — Pedido #${order.order_number}`}
                    className="label-modal-iframe"
                  />
                  <div className="label-modal-embed-actions">
                    <a href={labelUrl} target="_blank" rel="noopener noreferrer" className="btn-label-open">
                      Abrir em nova aba
                    </a>
                    <a href={labelUrl} download className="btn-label-download">
                      Baixar PDF
                    </a>
                  </div>
                </div>
              ) : labelUrl ? (
                <div className="label-modal-external">
                  <p className="label-modal-hint">A etiqueta foi aberta em uma nova aba. Se o popup foi bloqueado, clique no botão abaixo.</p>
                  <a href={labelUrl} target="_blank" rel="noopener noreferrer" className="btn-label-open">
                    Abrir Etiqueta de Envio
                  </a>
                </div>
              ) : labelErrorMessage ? (
                <div className="label-modal-external">
                  <p className="label-modal-error-msg">{labelErrorMessage}</p>
                  <p className="label-modal-hint">Acesse o painel do Melhor Envio para baixar a etiqueta manualmente.</p>
                  <a href="https://melhorenvio.com.br/remessas" target="_blank" rel="noopener noreferrer" className="btn-label-open">
                    Abrir Melhor Envio
                  </a>
                </div>
              ) : (
                <div className="label-modal-external">
                  <p className="label-modal-hint">Etiqueta de envio aberta em nova aba para impressão.</p>
                  <a href="https://melhorenvio.com.br/remessas" target="_blank" rel="noopener noreferrer" className="btn-label-open">
                    Acessar Melhor Envio
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
