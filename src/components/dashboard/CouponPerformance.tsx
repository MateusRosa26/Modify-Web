import { formatCurrency } from '@utils/formatters';
import type { CouponData } from '@hooks/dashboard/use-dashboard-coupons';
import styles from './CouponPerformance.module.css';

interface CouponPerformanceProps {
  coupons: CouponData[];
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
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function formatUsage(current: number, limit: number | null): string {
  if (limit === null) return `${current} usos`;
  return `${current}/${limit}`;
}

export function CouponPerformance({ coupons }: CouponPerformanceProps) {
  if (coupons.length === 0) return null;

  return (
    <div className={styles.list}>
      {coupons.map((coupon) => (
        <div key={coupon.id} className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.code}>{coupon.code}</span>
            <span className={styles.discount}>
              {formatDiscountLabel(coupon.discountType, coupon.discountValue)}
            </span>
          </div>
          <div className={styles.metrics}>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatCurrency(coupon.revenue)}</span>
              <span className={styles.metricLabel}>Receita gerada</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{coupon.roi.toFixed(1)}x</span>
              <span className={styles.metricLabel}>ROI</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatCurrency(coupon.avgTicket)}</span>
              <span className={styles.metricLabel}>Ticket médio</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatUsage(coupon.currentUses, coupon.usageLimit)}</span>
              <span className={styles.metricLabel}>Usos</span>
            </div>
          </div>
          <div className={styles.cardFooter}>
            <span className={styles.footerItem}>
              Desconto dado: {formatCurrency(coupon.totalDiscount)}
            </span>
            <span className={styles.footerItem}>
              Validade: {formatDate(coupon.validUntil)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
