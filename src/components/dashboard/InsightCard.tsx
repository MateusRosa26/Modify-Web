import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiAlertCircle, FiCheckCircle, FiChevronRight } from 'react-icons/fi';
import type { DashboardInsight } from '@hooks/dashboard/use-dashboard-insights';
import styles from './InsightCard.module.css';

interface InsightCardProps {
  insight: DashboardInsight;
  onResolve?: (id: string) => void;
}

const TYPE_CONFIG = {
  critical: { icon: FiAlertTriangle, label: 'CRÍTICO' },
  alert: { icon: FiAlertCircle, label: 'ALERTA' },
  positive: { icon: FiCheckCircle, label: 'POSITIVO' },
} as const;

export function InsightCard({ insight, onResolve }: InsightCardProps) {
  const config = TYPE_CONFIG[insight.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.alert;
  const Icon = config.icon;

  return (
    <div className={`${styles.card} ${styles[insight.type] || styles.alert}`} role="article">
      <div className={styles.badge}>
        <Icon size={14} aria-hidden="true" />
        <span>{config.label}</span>
      </div>

      <h3 className={styles.title}>{insight.title}</h3>
      <p className={styles.desc}>{insight.description}</p>

      <div className={styles.actions}>
        {insight.actionUrl && (
          <Link to={insight.actionUrl} className={styles.action}>
            {getActionLabel(insight.category)}
            <FiChevronRight size={12} aria-hidden="true" />
          </Link>
        )}
        {onResolve && (
          <button
            className={styles.resolveBtn}
            onClick={() => onResolve(insight.id)}
            type="button"
          >
            Resolver
          </button>
        )}
      </div>
    </div>
  );
}

function getActionLabel(category: string): string {
  switch (category) {
    case 'funnel': return 'Ver funil';
    case 'catalog': return 'Ver catálogo';
    case 'product': return 'Ver produto';
    case 'coupon': return 'Ver cupons';
    case 'rating': return 'Ver avaliações';
    case 'segmentation': return 'Ver clientes';
    default: return 'Ver detalhes';
  }
}
