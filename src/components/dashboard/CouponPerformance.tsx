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
  return `Até ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}

export function CouponPerformance({ coupons }: CouponPerformanceProps) {
  if (coupons.length === 0) {
    return null;
  }

  return (
    <div>
      {coupons.map((coupon) => (
        <div key={coupon.id} className={styles.card}>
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
          <div className={styles.perf}>
            <span className={styles.perfValue}>{formatCurrency(coupon.revenue)}</span>
            <span className={styles.perfLabel}>receita</span>
          </div>
        </div>
      ))}
    </div>
  );
}
