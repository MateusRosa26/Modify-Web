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

export function CouponPerformance({ coupons }: CouponPerformanceProps) {
  if (coupons.length === 0) return null;

  return (
    <div className={styles.list}>
      {coupons.map((coupon) => (
        <div key={coupon.id} className={styles.card}>
          <div className={styles.left}>
            <span className={styles.code}>{coupon.code}</span>
          </div>
          <div className={styles.center}>
            <span className={styles.discount}>
              {formatDiscountLabel(coupon.discountType, coupon.discountValue)}
            </span>
            <div className={styles.meta}>
              <span>{formatDate(coupon.validUntil)}</span>
              <span className={styles.dot} />
              <span>{coupon.currentUses}{coupon.usageLimit ? `/${coupon.usageLimit}` : ''} usos</span>
              <span className={styles.dot} />
              <span>ROI {coupon.roi.toFixed(1)}x</span>
            </div>
          </div>
          <div className={styles.right}>
            <span className={styles.revenue}>{formatCurrency(coupon.revenue)}</span>
            <span className={styles.revenueLabel}>receita</span>
          </div>
        </div>
      ))}
    </div>
  );
}
