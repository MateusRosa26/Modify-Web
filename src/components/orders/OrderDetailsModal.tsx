import React, { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency } from '@utils/formatters';
import { getColorDisplayName } from '@lib/colors';
import { formatCPF } from '@utils/validation';
import useMelhorEnvio from '@/hooks/shipment/use-melhor-envio';
import { forceDownloadPdf } from '@/utils/shipping/download-pdf';
import { AlertModal } from '@components/common/AlertModal';
import s from './OrderDetailsModal.module.css';

interface OrderDetailsModalProps {
  order: SellerOrder;
  isOpen: boolean;
  onClose: () => void;
  statusLabels: Record<string, string>;
  onCancelOrder?: (orderId: string) => void;
  /** Chamado ao clicar em "Anexar NF-e" (ex.: fechar e abrir modal de NF-e no card). */
  onAttachInvoice?: () => void;
}

type OrderAction = 'generateLabel' | 'attachInvoice' | 'cancel' | 'support';

interface PickupAgency {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

const formatPickupCep = (cep: string) =>
  cep.replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2');

const getAvailableActions = (order: SellerOrder): OrderAction[] => {
  const actions: OrderAction[] = ['attachInvoice', 'support'];
  if (order.has_label_purchased) {
    actions.push('generateLabel');
  }
  if (['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'].includes(order.status)) {
    actions.push('cancel');
  }
  return actions;
};

const getPaymentMethodLabel = (method: string): string => {
  const map: Record<string, string> = {
    'CREDIT_CARD': 'Cartão de Crédito',
    'DEBIT_CARD': 'Cartão de Débito',
    'PIX': 'PIX',
    'BANK_TRANSFER': 'Transferência Bancária',
    'ESCROW': 'Escrow',
    'MERCADO_PAGO': 'Mercado Pago',
  };
  return map[method] || method;
};

const getPaymentStatusLabel = (status: string): string => {
  const map: Record<string, string> = {
    'PENDING': 'Pendente',
    'PAID': 'Pago',
    'FAILED': 'Falhou',
    'REFUNDED': 'Reembolsado',
    'PARTIALLY_REFUNDED': 'Parcialmente Reembolsado',
  };
  return map[status] || status;
};

// Mapear status para classes CSS equivalentes
const getStatusClass = (status: string): string => {
  return status.toLowerCase();
};

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  order,
  isOpen,
  onClose,
  statusLabels,
  onCancelOrder,
  onAttachInvoice,
}) => {
  const navigate = useNavigate();
  const [labelState, setLabelState] = useState({
    isLoading: false,
    url: null as string | null,
    isEmbeddable: false,
    modalOpen: false,
    errorMessage: null as string | null,
    genError: null as string | null,
    generatedLocally: false,
  });
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const hasLabelGenerated = order.has_label_generated === true || labelState.generatedLocally;
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupData, setPickupData] = useState<{
    carrier_name: string;
    service_name: string | null;
    origin_cep: string;
    agencies: PickupAgency[];
    fallback_url: string;
    fallback_label: string;
    maps_search_url: string;
  } | null>(null);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [pickupRequested, setPickupRequested] = useState(false);

  const { downloadShippingLabelPDF, getPickupPoints } = useMelhorEnvio();

  const hasShipment = (order.order_shipments ?? []).length > 0;

  const handleSupport = () => {
    navigate('/vendedor/suporte', { state: { orderId: order.id, orderNumber: order.order_number } });
    onClose();
  };

  const handleCancelOrder = () => {
    setCancelConfirm(true);
  };

  const confirmCancelOrder = () => {
    if (onCancelOrder) onCancelOrder(order.id);
    setCancelConfirm(false);
    onClose();
  };

  const handleCloseLabelModal = useCallback(() => {
    setLabelState(prev => ({ ...prev, modalOpen: false, url: null, isEmbeddable: false, errorMessage: null }));
  }, []);

  const handleGenerateLabel = async () => {
    setLabelState({ isLoading: true, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: null, generatedLocally: labelState.generatedLocally });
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
        setLabelState({ isLoading: false, url: result.url, isEmbeddable: !!result.isEmbeddable, modalOpen: true, errorMessage: null, genError: null, generatedLocally: true });
      } else {
        setLabelState({ isLoading: false, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: result.message || 'Não foi possível obter a etiqueta. Acesse o painel do Melhor Envio para baixar manualmente.', generatedLocally: labelState.generatedLocally });
      }
    } catch (error) {
      console.error('Erro ao gerar etiqueta:', error);
      setLabelState({ isLoading: false, url: null, isEmbeddable: false, modalOpen: false, errorMessage: null, genError: error instanceof Error ? error.message : 'Erro ao gerar etiqueta de envio. Tente novamente ou acesse o painel do Melhor Envio.', generatedLocally: labelState.generatedLocally });
    }
  };

  const handleLoadPickupPoints = async () => {
    setPickupLoading(true);
    setPickupError(null);
    setPickupRequested(true);
    try {
      const result = await getPickupPoints(order.id);
      const data = result.data;
      setPickupData(
        data
          ? { ...data, agencies: (data.agencies ?? []) as PickupAgency[] }
          : null
      );
      if (!result.data) {
        setPickupError(result.message ?? 'Informação de envio não disponível para este pedido.');
      }
    } catch (err) {
      setPickupError(err instanceof Error ? err.message : 'Erro ao buscar ponto de coleta.');
    } finally {
      setPickupLoading(false);
    }
  };

  const availableActions = getAvailableActions(order);

  if (!isOpen) return null;

  const mainContent = (
    <div className={`modal-overlay ${s['order-details-modal-overlay']}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={s['order-details-modal-content']} onMouseDown={(e) => e.stopPropagation()}>
        <div className={`modal-header ${s['order-details-modal-header']}`}>
          <h2>Detalhes do Pedido #{order.order_number}</h2>
          <button
            className="modal-close"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className={`modal-body ${s['order-details-modal-body']}`}>
          {/* Bloco: Informações do Pedido */}
          <div className={`${s['order-details-bloco-duplo']} ${s['order-details-bloco-single']}`}>
            <div className={`${s['order-detail-section']} ${s['order-detail-card']}`}>
              <h3>Informações do Pedido</h3>
              <div className={`${s['detail-grid']} ${s['order-details-info-grid']}`}>
                <div className={s['detail-item']}>
                  <label>Status</label>
                  <span className={`status-badge ${s[`status-${getStatusClass(order.status || '')}`] || ''}`}>
                    {statusLabels[order.status] || order.status}
                  </span>
                </div>
                <div className={s['detail-item']}>
                  <label>Valor total</label>
                  <span>{formatCurrency(order.total_amount)}</span>
                </div>
                <div className={s['detail-item']}>
                  <label>Data do pedido</label>
                  <span>
                    {new Date(order.order_date || order.created_at).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                <div className={s['detail-item']}>
                  <label>Última atualização</label>
                  <span>
                    {new Date(order.updated_at).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                <div className={s['detail-item']}>
                  <label>Pagamento</label>
                  <span>{getPaymentMethodLabel(order.payment_method)}</span>
                </div>
                <div className={s['detail-item']}>
                  <label>Status do pagamento</label>
                  <span>{getPaymentStatusLabel(order.payment_status)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cliente e Endereço de Entrega: 3 colunas (Nome/CPF | CEP/Endereço | País/Cidade) */}
          <div className={`${s['order-detail-section']} ${s['order-detail-card']} ${s['order-details-cliente-endereco']}`}>
            <h3>Informações do Cliente</h3>
            <div className={s['order-details-cliente-endereco-grid']}>
              <div className={`${s['order-details-col']} order-details-col-cliente`}>
                <div className={s['detail-item']}>
                  <label>Nome</label>
                  <span>{order.customer ? `${order.customer.first_name} ${order.customer.last_name}` : 'Não informado'}</span>
                </div>
                <div className={s['detail-item']}>
                  <label>CPF</label>
                  <span>{order.customer?.cpf ? formatCPF(order.customer.cpf) : 'Não informado'}</span>
                </div>
              </div>
              <div className={`${s['order-details-col']} order-details-col-endereco`}>
                {order.shipping_address ? (
                  <>
                    <div className={s['detail-item']}>
                      <label>CEP</label>
                      <span>{order.shipping_address.postal_code}</span>
                    </div>
                    <div className={s['detail-item']}>
                      <label>Endereço</label>
                      <span>
                        {order.shipping_address.street_address}
                        {order.shipping_address.number && `, ${order.shipping_address.number}`}
                        {order.shipping_address.address_line_2 && ` - ${order.shipping_address.address_line_2}`}
                        {order.shipping_address.neighborhood && ` - ${order.shipping_address.neighborhood}`}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className={s['empty-message']}>Endereço não informado.</p>
                )}
              </div>
              <div className={`${s['order-details-col']} order-details-col-localidade`}>
                {order.shipping_address ? (
                  <>
                    <div className={s['detail-item']}>
                      <label>País</label>
                      <span>{order.shipping_address.country || 'Não informado'}</span>
                    </div>
                    <div className={s['detail-item']}>
                      <label>Cidade/Estado</label>
                      <span>{order.shipping_address.city} - {order.shipping_address.state}</span>
                    </div>
                  </>
                ) : (
                  <p className={s['empty-message']}>—</p>
                )}
              </div>
            </div>
          </div>

          <div className={`${s['order-detail-section']} ${s['order-detail-card']}`}>
            <h3>Itens do Pedido</h3>
            <div className={s['order-items-list']}>
              {order.items && order.items.length > 0 ? (
                order.items.map(item => {
                  const lineTotalWithoutDiscount = item.unit_price * item.quantity;
                  const hasItemDiscount = lineTotalWithoutDiscount > item.total_price + 0.001;
                  const itemImage = item.product?.images?.find((img: any) => img.is_primary)?.image
                    || item.product?.images?.[0]?.image;
                  return (
                    <div key={item.id} className={s['order-item-row']}>
                      {itemImage ? (
                        <img src={itemImage} alt="" className={s['item-thumb']} />
                      ) : (
                        <div className={s['item-thumb-placeholder']} />
                      )}
                      <div className={s['item-info']}>
                        <span className={s['item-name']}>{item.product?.name || 'Produto não encontrado'}</span>
                        {(item.selected_size || item.selected_color || item.selected_material) && (
                          <span className={s['item-variations']}>
                            {[item.selected_size, item.selected_color ? getColorDisplayName(item.selected_color) : null, item.selected_material]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                        {item.sku && (
                          <span className={s['item-sku']}>SKU: {item.sku}</span>
                        )}
                      </div>
                      <div className={s['item-quantity']}>{item.quantity}x</div>
                      {hasItemDiscount ? (
                        <>
                          <div className={s['item-price']}>{formatCurrency(item.unit_price)}</div>
                          <div className={s['item-subtotal']}>{formatCurrency(item.total_price)}</div>
                        </>
                      ) : (
                        <div className={s['item-price-single']}>{formatCurrency(item.total_price)}</div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className={s['empty-message']}>Nenhum item encontrado neste pedido.</p>
              )}
            </div>
          </div>

          {order.customer_notes && (
            <div className={`${s['order-detail-section']} ${s['order-detail-card']}`}>
              <h3>Observações do Cliente</h3>
              <p className={s['order-detail-notes']}>{order.customer_notes}</p>
            </div>
          )}

          <div className={`${s['order-detail-section']} ${s['order-detail-card']}`}>
            <h3>Resumo Financeiro</h3>
            <div className={s['financial-summary']}>
              <div className={s['summary-row']}>
                <span>Subtotal dos Produtos</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className={s['summary-row']}>
                <span>Frete</span>
                <span>{formatCurrency(order.shipping_cost)}</span>
              </div>
              <div className={s['summary-row']}>
                <span>Desconto</span>
                <span>{order.discount_amount > 0 ? `-${formatCurrency(order.discount_amount)}` : formatCurrency(0)}</span>
              </div>
              <div className={`${s['summary-row']} ${s['summary-total']}`}>
                <span>Valor Total do Pedido</span>
                <span>{formatCurrency(order.total_amount)}</span>
              </div>
            </div>
          </div>

          {/* Ponto de Coleta Mais Próximo */}
          {hasShipment && (
            <div className={`${s['order-detail-section']} ${s['order-detail-card']}`}>
              <h3>Ponto de Coleta Mais Próximo</h3>
              {!pickupRequested ? (
                <button
                  className={`${s['btn-action']} ${s['btn-placeholder']}`}
                  onClick={handleLoadPickupPoints}
                  disabled={pickupLoading}
                >
                  Buscar ponto de coleta
                </button>
              ) : pickupLoading ? (
                <p className={s['pickup-loading']}>Buscando ponto de coleta...</p>
              ) : pickupError ? (
                <p className={s['pickup-error']}>{pickupError}</p>
              ) : pickupData ? (
                <div className={s['pickup-result']}>
                  <p className={s['pickup-carrier']}>
                    <strong>Transportadora:</strong> {pickupData.carrier_name}
                    {pickupData.service_name && ` — ${pickupData.service_name}`}
                  </p>
                  <p className={s['pickup-cep']}>
                    <strong>CEP de origem:</strong> {pickupData.origin_cep}
                  </p>

                  {pickupData.agencies.length > 0 ? (
                    <div className={s['pickup-agencies']}>
                      {pickupData.agencies.slice(0, 3).map((agency, idx) => (
                        <div key={idx} className={s['pickup-agency-card']}>
                          <p className={s['pickup-agency-name']}>
                            <strong>{agency.name || `Agência ${idx + 1}`}</strong>
                          </p>
                          {agency.address ? (
                            <p className={s['pickup-agency-address']}>
                              {agency.address}
                              {agency.city && ` — ${agency.city}`}
                              {agency.state && `/${agency.state}`}
                              {agency.postal_code && ` · CEP ${formatPickupCep(agency.postal_code)}`}
                            </p>
                          ) : null}
                          {agency.phone && (
                            <p className={s['pickup-agency-hours']}>
                              Telefone: {agency.phone}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={s['pickup-no-agencies']}>
                      Nenhuma agência retornada pela API. Use os links abaixo.
                    </p>
                  )}

                  <div className={s['pickup-links']}>
                    {pickupData.fallback_url && (
                      <a
                        href={pickupData.fallback_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${s['btn-action']} ${s['btn-placeholder']}`}
                      >
                        {pickupData.fallback_label}
                      </a>
                    )}
                    <a
                      href={pickupData.maps_search_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${s['btn-action']} ${s['btn-placeholder']}`}
                    >
                      Ver no Google Maps
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          <div className="modal-actions">
            <h3>Ações Disponíveis</h3>
            <div className={s['actions-buttons']}>
              {availableActions.includes('generateLabel') && (
                <button
                  className={`${s['btn-action']} ${s['btn-placeholder']}`}
                  onClick={handleGenerateLabel}
                  disabled={labelState.isLoading}
                >
                  {labelState.isLoading ? 'Carregando...' : hasLabelGenerated ? 'Mostrar Etiqueta' : 'Gerar Etiqueta'}
                </button>
              )}
              {availableActions.includes('attachInvoice') && (
                <button
                  className={`${s['btn-action']} ${s['btn-placeholder']}`}
                  onClick={() => {
                    onAttachInvoice?.();
                    onClose();
                  }}
                >
                  Anexar NF-e
                </button>
              )}
              {availableActions.includes('cancel') && (
                <button
                  className={`${s['btn-action']} ${s['btn-danger-outline']}`}
                  onClick={handleCancelOrder}
                >
                  Cancelar Pedido
                </button>
              )}
              {availableActions.includes('support') && (
                <button className={`${s['btn-action']} ${s['btn-support']}`} onClick={handleSupport}>
                  Suporte
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );

  // Modal de etiqueta renderizado via portal direto no document.body — fora do DOM do modal pai
  // Isso evita conflito de stacking context com o modal pai (position: fixed aninhado)
  const labelModal = labelState.modalOpen && createPortal(
    <div
      className={s['label-modal-overlay']}
      onMouseDown={(e) => { if (e.target === e.currentTarget) handleCloseLabelModal(); }}
    >
      <div
        className={`${s['label-modal-content']}${labelState.isEmbeddable ? ` ${s['label-modal-has-pdf']}` : ''}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={s['label-modal-header']}>
          <h3>Etiqueta de Envio — Pedido #{order.order_number}</h3>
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
  );

  const cancelConfirmAlert = cancelConfirm ? createPortal(
    <AlertModal
      isOpen={cancelConfirm}
      type="warning"
      title="Cancelar pedido?"
      message={`Tem certeza que deseja cancelar o pedido #${order.order_number || order.id.substring(0, 8).toUpperCase()}? Esta ação não pode ser desfeita.`}
      onClose={() => setCancelConfirm(false)}
      buttonText="Cancelar Pedido"
      onAction={confirmCancelOrder}
      secondaryButtonText="Voltar"
      onSecondaryAction={() => setCancelConfirm(false)}
    />,
    document.body
  ) : null;

  const labelErrorAlert = labelState.genError ? createPortal(
    <AlertModal
      isOpen={!!labelState.genError}
      type="error"
      title="Erro ao gerar etiqueta"
      message={labelState.genError}
      onClose={() => setLabelState(prev => ({ ...prev, genError: null }))}
      buttonText="Abrir Melhor Envio"
      onAction={() => {
        setLabelState(prev => ({ ...prev, genError: null }));
        window.open('https://melhorenvio.com.br/remessas', '_blank', 'noopener,noreferrer');
      }}
      secondaryButtonText="Fechar"
      onSecondaryAction={() => setLabelState(prev => ({ ...prev, genError: null }))}
    />,
    document.body
  ) : null;

  return (
    <>
      {mainContent}
      {labelModal}
      {labelErrorAlert}
      {cancelConfirmAlert}
    </>
  );
};
