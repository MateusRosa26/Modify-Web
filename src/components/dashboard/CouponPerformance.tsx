import { FiSend, FiClock, FiAlertCircle } from 'react-icons/fi';
import { formatCurrency } from '@utils/formatters';
import type { CouponData, CampaignData } from '@hooks/dashboard/use-dashboard-coupons';
import styles from './CouponPerformance.module.css';

interface CouponPerformanceProps {
  coupons: CouponData[];
  campaigns: CampaignData[];
}

function formatDiscountLabel(type: string, value: number): string {
  if (type === 'percentage') return `${value}% de desconto`;
  if (type === 'fixed') return `${formatCurrency(value)} de desconto`;
  if (type === 'free_shipping') return 'Frete grátis';
  return `${value} desconto`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'Sem validade';
  const d = new Date(dateStr);
  return `Até ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}

const STATUS_MAP: Record<string, { label: string; icon: typeof FiSend }> = {
  completed: { label: 'Enviada', icon: FiSend },
  pending: { label: 'Pendente', icon: FiClock },
  dispatching: { label: 'Enviando...', icon: FiSend },
  failed: { label: 'Falhou', icon: FiAlertCircle },
};

export function CouponPerformance({ coupons, campaigns }: CouponPerformanceProps) {
  if (coupons.length === 0 && campaigns.length === 0) {
    return null;
  }

  return (
    <div>
      {/* Campaigns */}
      {campaigns.length > 0 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Campanhas</h4>
          {campaigns.map((campaign) => {
            const status = STATUS_MAP[campaign.dispatchStatus] || STATUS_MAP.pending;
            const StatusIcon = status.icon;
            return (
              <div key={campaign.id} className={styles.card}>
                <span className={`${styles.badge} ${styles[`badge_${campaign.dispatchStatus}`]}`}>
                  <StatusIcon size={10} />
                  {status.label}
                </span>
                <div className={styles.cardBody}>
                  <div className={styles.codeWrapper}>
                    <span className={styles.code}>{campaign.codePrefix}</span>
                  </div>
                  <div className={styles.info}>
                    <div className={styles.infoMain}>
                      {formatDiscountLabel(campaign.discountType, campaign.discountValue)}
                    </div>
                    <div className={styles.stats}>
                      {formatDate(campaign.validUntil)} | {campaign.usedCodes}/{campaign.totalCodes} cupons usados
                    </div>
                    {(campaign.revenue > 0 || campaign.totalDiscount > 0) && (
                      <div className={styles.roi}>
                        Desconto dado: {formatCurrency(campaign.totalDiscount)} | ROI: {campaign.roi.toFixed(1)}x
                      </div>
                    )}
                  </div>
                </div>
                <div className={styles.perf}>
                  <span className={styles.perfValue}>{formatCurrency(campaign.revenue)}</span>
                  <span className={styles.perfLabel}>receita</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Regular Coupons */}
      {coupons.length > 0 && (
        <div className={styles.section}>
          {campaigns.length > 0 && <h4 className={styles.sectionTitle}>Cupons</h4>}
          {coupons.map((coupon) => (
            <div key={coupon.id} className={styles.card}>
              <div className={styles.cardBody}>
                <div className={styles.codeWrapper}>
                  <span className={styles.code}>{coupon.code}</span>
                </div>
                <div className={styles.info}>
                  <div className={styles.infoMain}>
                    {formatDiscountLabel(coupon.discountType, coupon.discountValue)}
                  </div>
                  <div className={styles.stats}>
                    {formatDate(coupon.validUntil)} | {coupon.currentUses}/{coupon.usageLimit ?? '∞'} usos
                  </div>
                  <div className={styles.roi}>
                    Desconto dado: {formatCurrency(coupon.totalDiscount)} | ROI: {coupon.roi.toFixed(1)}x | Ticket médio: {formatCurrency(coupon.avgTicket)}
                  </div>
                </div>
              </div>
              <div className={styles.perf}>
                <span className={styles.perfValue}>{formatCurrency(coupon.revenue)}</span>
                <span className={styles.perfLabel}>receita</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
