import { useState } from 'react';
import {
  FiChevronDown,
  FiChevronUp,
  FiSend,
  FiCheckCircle,
  FiClock,
  FiLoader,
  FiTrash2,
} from 'react-icons/fi';
import type { CampaignWithMetrics, CouponCode } from '../../types/campaign';
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import styles from './CampaignCard.module.css';

interface CampaignCardProps {
  campaign: CampaignWithMetrics;
  onDelete?: (campaignId: string) => void;
  isDeleting?: boolean;
}

const STATUS_CONFIG = {
  pending: { label: 'Pendente', icon: FiClock, cls: styles.statusPending },
  dispatching: { label: 'Enviando', icon: FiLoader, cls: styles.statusDispatching },
  completed: { label: 'Concluído', icon: FiCheckCircle, cls: styles.statusCompleted },
  failed: { label: 'Falhou', icon: FiSend, cls: styles.statusFailed },
} as const;

const CODE_STATUS_LABEL: Record<CouponCode['status'], string> = {
  pending: 'Pendente',
  sent: 'Enviado',
  used: 'Utilizado',
  expired: 'Expirado',
};

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

function formatSegmentKey(key: string): string {
  return key.replace(/_/g, ' ');
}

function ExpandedCodes({ campaignId }: { campaignId: string }) {
  const { useCampaignCodes } = useSellerCampaigns();
  const { data: codes = [], isLoading } = useCampaignCodes(campaignId);

  if (isLoading) {
    return <p className={styles.loadingText}>Carregando códigos...</p>;
  }

  return (
    <>
      <p className={styles.codesTitle}>Códigos ({codes.length})</p>
      <div className={styles.tableWrapper}>
        <table className={styles.codeTable}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Status</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {codes.length === 0 ? (
              <tr>
                <td colSpan={3} className={styles.emptyCell}>
                  Nenhum código gerado ainda.
                </td>
              </tr>
            ) : (
              codes.map((code) => (
                <tr key={code.id}>
                  <td className={styles.codeCell}>{code.code}</td>
                  <td>
                    <span className={`${styles.codeStatus} ${styles[`codeStatus_${code.status}`]}`}>
                      {CODE_STATUS_LABEL[code.status]}
                    </span>
                  </td>
                  <td className={styles.dateCell}>
                    {code.used_at
                      ? formatDate(code.used_at)
                      : code.email_sent_at
                      ? formatDate(code.email_sent_at)
                      : formatDate(code.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function CampaignCard({ campaign, onDelete, isDeleting }: CampaignCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const statusConfig =
    STATUS_CONFIG[campaign.dispatch_status as keyof typeof STATUS_CONFIG] ??
    STATUS_CONFIG.pending;
  const StatusIcon = statusConfig.icon;

  const isExpired = !campaign.is_active;

  const discountLabel =
    campaign.discount_type === 'free_shipping'
      ? 'Frete grátis'
      : campaign.discount_type === 'percentage'
      ? `${campaign.discount_value}%`
      : formatCurrency(campaign.discount_value);

  return (
    <div className={`${styles.card} ${isExpired ? styles.expired : ''}`} role="article">
      {/* Header row */}
      <div className={styles.header}>
        <span className={styles.prefix}>{campaign.code_prefix}</span>
        <span className={styles.discount}>{discountLabel}</span>
        <span className={`${styles.statusPill} ${statusConfig.cls}`}>
          <StatusIcon size={12} aria-hidden="true" />
          {statusConfig.label}
        </span>
        {campaign.dispatch_status === 'pending' && onDelete && (
          confirmDelete ? (
            <span className={styles.confirmGroup}>
              <button
                type="button"
                className={styles.confirmDeleteBtn}
                onClick={() => { onDelete(campaign.id); setConfirmDelete(false); }}
                disabled={isDeleting}
              >
                {isDeleting ? 'Excluindo...' : 'Confirmar'}
              </button>
              <button
                type="button"
                className={styles.cancelDeleteBtn}
                onClick={() => setConfirmDelete(false)}
              >
                Cancelar
              </button>
            </span>
          ) : (
            <button
              type="button"
              className={styles.deleteBtn}
              onClick={() => setConfirmDelete(true)}
              aria-label="Excluir campanha"
            >
              <FiTrash2 size={14} />
            </button>
          )
        )}
        <button
          type="button"
          className={styles.expandBtn}
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? 'Recolher códigos' : 'Expandir códigos'}
          aria-expanded={expanded}
        >
          {expanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
        </button>
      </div>

      {/* Segment badges row */}
      {campaign.target_segment_keys.length > 0 && (
        <div className={styles.segRow}>
          {campaign.target_segment_keys.map((key) => (
            <span key={key} className={styles.segBadge}>
              {formatSegmentKey(key)}
            </span>
          ))}
        </div>
      )}

      {/* Metrics row */}
      <div className={styles.metrics}>
        <div className={styles.metricItem}>
          <span className={styles.metricLabel}>Usados</span>
          <span className={styles.metricValue}>
            {campaign.used_codes}/{campaign.total_codes}
          </span>
        </div>
        <div className={styles.metricItem}>
          <span className={styles.metricLabel}>Receita</span>
          <span className={styles.metricValue}>{formatCurrency(campaign.revenue)}</span>
        </div>
        <div className={styles.metricItem}>
          <span className={styles.metricLabel}>ROI</span>
          <span className={styles.metricValue}>
            {campaign.roi > 0 ? `${campaign.roi.toFixed(1)}x` : '—'}
          </span>
        </div>
      </div>

      {/* Expanded codes section */}
      {expanded && (
        <div className={styles.expandedSection}>
          <ExpandedCodes campaignId={campaign.id} />
        </div>
      )}
    </div>
  );
}
