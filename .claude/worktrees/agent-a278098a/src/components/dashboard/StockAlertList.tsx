import { Link } from 'react-router-dom';
import type { StockAlert } from '@hooks/dashboard/use-dashboard-operations';
import styles from './StockAlertList.module.css';

interface StockAlertListProps {
  alerts: StockAlert[];
}

export function StockAlertList({ alerts }: StockAlertListProps) {
  if (alerts.length === 0) return null;

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Alertas de Estoque</h3>
      {alerts.map((alert) => (
        <div key={alert.productId} className={styles.alert}>
          <span className={`${styles.dot} ${styles[alert.severity]}`} />
          <span className={styles.text}>
            <strong>{alert.productName}</strong> — {alert.quantity} unidade{alert.quantity !== 1 ? 's' : ''}
          </span>
          <Link to="/vendedor/estoque" className={styles.action}>
            Repor
          </Link>
        </div>
      ))}
    </div>
  );
}
