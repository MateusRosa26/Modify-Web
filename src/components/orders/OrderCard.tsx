import React, { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency, formatRelativeDate, stripHtml } from '@utils/formatters';
import { InvoiceUploadModal } from './InvoiceUploadModal';
import { useOrderInvoice } from '@hooks/seller/use-order-invoice';
import { FiFileText } from 'react-icons/fi';
import useMelhorEnvio from '@/hooks/shipment/use-melhor-envio';
import { forceDownloadPdf } from '@/utils/shipping/download-pdf';
import s from './OrderCard.module.css';
import { EmailService } from '@/utils/email';
import { AlertModal } from '@components/common/AlertModal';

interface OrderCardProps {
  order: SellerOrder;
  onViewDetails: (order: SellerOrder) => void;
  statusLabels: Record<string, string>;
}

// Mapear status para classes CSS equivalentes
const getStatusClass = (status: string): string => {
  return status.toLowerCase();
};

export const OrderCard: React.FC<OrderCardProps> = ({ order, onViewDetails, statusLabels }) => {
  const queryClient = useQueryClient();
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [labelState, setLabelState] = useState({
    isLoading: false,
    url: null as string | null,
    isEmbeddable: false,
    modalOpen: false,
    errorMessage: null as string | null,
    genError: null as string | null,
  });
  const hasLabelPurchased = order.has_label_purchased === true;
  const [isPurchasingLabel, setIsPurchasingLabel] = useState(false);
  const shippableStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED'];
  const canRequestLabel = !hasLabelPurchased && shippableStatuses.includes(order.status || '');
  const { purchaseShippingLabel, downloadShippingLabelPDF, downloadContentDeclarationPDF } = useMelhorEnvio();
  // Estado para Declaração de Conteúdo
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
    setLabelState(prev => ({ ...prev, modalOpen: false, url: null, isEmbeddable: false, errorMessage: null }));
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
        setDaceGenError(result.message || 'Não foi possível gerar a declaração de conteúdo.');
      }
    } catch (error) {
      setDaceGenError(error instanceof Error ? error.message : 'Erro ao gerar declaração. Tente novamente.');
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
    setLabelState({ isLoading: true, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: null });
    try {
      const result = await downloadShippingLabelPDF(order.id, `etiqueta-pedido-${order.order_number}.pdf`);
      if (result.url) {
        if (!result.isEmbeddable) {
          if (result.isBlobUrl) {
            window.open(result.url, '_blank', 'noopener,noreferrer');
            setTimeout(() => URL.revokeObjectURL(result.url!), 60_000);
          } else {
            window.open(result.url, '_blank', 'noopener,noreferrer');
          }
        }
        setLabelState({ isLoading: false, url: result.url, isEmbeddable: !!result.isEmbeddable, modalOpen: true, errorMessage: null, genError: null });
      } else {
        setLabelState({ isLoading: false, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: result.message || 'Não foi possível obter a etiqueta. Acesse o painel do Melhor Envio para baixar manualmente.' });
      }
    } catch (error) {
      console.error('Erro ao gerar etiqueta:', error);
      setLabelState({ isLoading: false, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: error instanceof Error ? error.message : 'Erro ao gerar etiqueta de envio. Tente novamente ou acesse o painel do Melhor Envio.' });
    }
  };

  const handleAttachInvoice = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevenir que abra o modal de detalhes
    setShowInvoiceModal(true);
  };

  return (
    <div className={s['order-card']}>
      {/* Header: Número do Pedido e Data */}
      <div className={s['order-card-header']}>
        <span className={s['order-number']}>Pedido #{order.order_number}</span>
        <span className={s['order-date']} title={order.created_at ? new Date(order.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : undefined}>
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
      <div className={s['order-card-body']}>
        <div className={s['order-info-group']}>
          <div className={s['order-info-item']}>
            <span className={s['order-info-label']}>Produtos</span>
            <div className={s['order-products-list']}>
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => {
                  const itemImage = item.product?.images?.find((img: any) => img.is_primary)?.image
                    || item.product?.images?.[0]?.image;
                  return (
                    <div key={item.id} className={s['order-product-item']}>
                      {itemImage ? (
                        <img src={itemImage} alt="" className={s['product-thumb']} />
                      ) : (
                        <div className={s['product-thumb-placeholder']} />
                      )}
                      <span className={s['product-quantity']}>{item.quantity}x</span>
                      <span className={s['product-name']}>{stripHtml(item.product?.name) || 'Produto não encontrado'}</span>
                    </div>
                  );
                })

              ) : (
                <span className={s['order-info-value']}>Nenhum item</span>
              )}
            </div>
          </div>
        </div>
        <div className={s['order-status-wrapper']}>
          <span className={`${s['order-status']} ${s[`status-${getStatusClass(order.status || '')}`] || ''}`}>
            {statusLabels[order.status] || order.status}
          </span>
        </div>
      </div>

      {/* Footer: Valor total (esquerda) + Ações (direita) */}
      <div className={s['order-card-footer']}>
        <div className={s['order-footer-total']}>
          <span className={s['order-info-label']}>Valor Total</span>
          <span className={`${s['order-info-value']} ${s['order-value']}`}>{formatCurrency(order.total_amount)}</span>
        </div>
        <div className={s['order-footer-actions']}>
        <button
          onClick={handleAttachInvoice}
          className={`${s['btn-attach-invoice']}${hasInvoiceAttached ? ` ${s['btn-attach-invoice-attached']}` : ''}`}
          title={hasInvoiceAttached ? 'NF-e Anexada' : 'Anexar NF-e'}
        >
          <FiFileText />
          {hasInvoiceAttached ? 'NF-e Anexada' : 'Anexar NF-e'}
        </button>
        {hasLabelPurchased && (
          <button
            className={`${s['btn-contextual']} ${s['btn-placeholder']}`}
            onClick={handleGenerateLabel}
            disabled={labelState.isLoading}
          >
            {labelState.isLoading ? 'Carregando...' : 'Baixar Etiqueta'}
          </button>
        )}
        {hasLabelPurchased && !hasInvoiceAttached && (
          <button
            className={`${s['btn-contextual']} ${s['btn-placeholder']}`}
            onClick={handleGenerateDace}
            disabled={isLoadingDace}
            title="Declaração de Conteúdo"
          >
            {isLoadingDace ? 'Gerando...' : 'Declaração de Conteúdo'}
          </button>
        )}
        {canRequestLabel && (
          <button
            className={`${s['btn-contextual']} ${s['btn-placeholder']}`}
            onClick={handlePurchaseLabel}
            disabled={isPurchasingLabel}
          >
            {isPurchasingLabel ? 'Solicitando...' : 'Solicitar Etiqueta'}
          </button>
        )}
        <button
          onClick={() => onViewDetails(order)}
          className={s['btn-view']}
        >
          Ver Detalhes
        </button>
        </div>
      </div>

      {/* Modal de erro ao gerar etiqueta */}
      <AlertModal
        isOpen={!!labelState.genError}
        type="error"
        title="Erro ao gerar etiqueta"
        message={labelState.genError ?? ''}
        onClose={() => setLabelState(prev => ({ ...prev, genError: null }))}
        buttonText="Abrir Melhor Envio"
        onAction={() => {
          setLabelState(prev => ({ ...prev, genError: null }));
          window.open('https://melhorenvio.com.br/remessas', '_blank', 'noopener,noreferrer');
        }}
        secondaryButtonText="Fechar"
        onSecondaryAction={() => setLabelState(prev => ({ ...prev, genError: null }))}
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

      {/* Modal de erro ao gerar declaração de conteúdo */}
      <AlertModal
        isOpen={!!daceGenError}
        type="error"
        title="Erro ao gerar declaração"
        message={daceGenError ?? ''}
        onClose={() => setDaceGenError(null)}
        buttonText="Fechar"
        onAction={() => setDaceGenError(null)}
      />

      {/* Modal de Declaração de Conteúdo */}
      {daceModalOpen && createPortal(
        <div
          className={s['label-modal-overlay']}
          onMouseDown={(e) => { if (e.target === e.currentTarget) handleCloseDaceModal(); }}
        >
          <div
            className={`${s['label-modal-content']}${daceIsEmbeddable ? ` ${s['label-modal-has-pdf']}` : ''}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={s['label-modal-header']}>
              <h3>Declaração de Conteúdo — Pedido #{order.order_number}</h3>
              <button className={s['label-modal-close']} onClick={handleCloseDaceModal}>×</button>
            </div>
            <div className={s['label-modal-body']}>
              {daceUrl && daceIsEmbeddable ? (
                <div className={s['label-modal-embed-container']}>
                  <iframe
                    src={daceUrl}
                    title={`Declaração de Conteúdo — Pedido #${order.order_number}`}
                    className={s['label-modal-iframe']}
                  />
                  <div className={s['label-modal-embed-actions']}>
                    <a href={daceUrl} target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
                      Abrir em nova aba
                    </a>
                    <a
                      href={daceUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        forceDownloadPdf(daceUrl, `declaracao-pedido-${order.order_number}.pdf`);
                      }}
                      className={s['btn-label-download']}
                    >
                      Baixar PDF
                    </a>
                  </div>
                </div>
              ) : daceUrl ? (
                <div className={s['label-modal-external']}>
                  <p className={s['label-modal-hint']}>Declaração aberta em nova aba. Se o popup foi bloqueado, clique abaixo.</p>
                  <a href={daceUrl} target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
                    Abrir Declaração de Conteúdo
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Etiqueta de Envio — renderizado via portal para evitar problemas de stacking context */}
      {labelState.modalOpen && createPortal(
        <div
          className={s['label-modal-overlay']}
          onMouseDown={(e) => { if (e.target === e.currentTarget) handleCloseLabelModal(); }}
        >
          <div
            className={`${s['label-modal-content']}${labelState.isEmbeddable ? ` ${s['label-modal-has-pdf']}` : ''}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={s['label-modal-header']}>
              <h3>{!hasInvoiceAttached ? 'Etiqueta + Declaração de Conteúdo' : 'Etiqueta de Envio'} — Pedido #{order.order_number}</h3>
              <button className={s['label-modal-close']} onClick={handleCloseLabelModal}>×</button>
            </div>
            <div className={s['label-modal-body']}>
              {labelState.url && labelState.isEmbeddable ? (
                <div className={s['label-modal-embed-container']}>
                  <iframe
                    src={labelState.url}
                    title={`Etiqueta de Envio — Pedido #${order.order_number}`}
                    className={s['label-modal-iframe']}
                  />
                  <div className={s['label-modal-embed-actions']}>
                    <a href={labelState.url} target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
                      Abrir em nova aba
                    </a>
                    <a
                      href={labelState.url}
                      onClick={(e) => {
                        e.preventDefault();
                        if (labelState.url) {
                          forceDownloadPdf(labelState.url, `etiqueta-pedido-${order.order_number}.pdf`);
                        }
                      }}
                      className={s['btn-label-download']}
                    >
                      Baixar PDF
                    </a>
                  </div>
                </div>
              ) : labelState.url ? (
                <div className={s['label-modal-external']}>
                  <p className={s['label-modal-hint']}>A etiqueta foi aberta em uma nova aba. Se o popup foi bloqueado, clique no botão abaixo.</p>
                  <a href={labelState.url} target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
                    Abrir Etiqueta de Envio
                  </a>
                </div>
              ) : labelState.errorMessage ? (
                <div className={s['label-modal-external']}>
                  <p className={s['label-modal-error-msg']}>{labelState.errorMessage}</p>
                  <p className={s['label-modal-hint']}>Acesse o painel do Melhor Envio para baixar a etiqueta manualmente.</p>
                  <a href="https://melhorenvio.com.br/remessas" target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
                    Abrir Melhor Envio
                  </a>
                </div>
              ) : (
                <div className={s['label-modal-external']}>
                  <p className={s['label-modal-hint']}>Etiqueta de envio aberta em nova aba para impressão.</p>
                  <a href="https://melhorenvio.com.br/remessas" target="_blank" rel="noopener noreferrer" className={s['btn-label-open']}>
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
