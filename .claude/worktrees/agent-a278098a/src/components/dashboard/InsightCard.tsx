import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiAlertCircle, FiCheckCircle, FiChevronRight } from 'react-icons/fi';
import type { DashboardInsight } from '@hooks/dashboard/use-dashboard-insights';
import styles from './InsightCard.module.css';

interface InsightCardProps {
  insight: DashboardInsight;
  onResolve?: (id: string) => void;
  onCampaignAction?: (insightKey: string) => void;
}

const INSIGHT_PRESET_MAP: Record<string, string> = {
  segmentation: 'at_risk_growing',
  funnel: 'high_cart_abandonment',
  product: 'product_low_conversion',
};

const TYPE_CONFIG = {
  critical: { icon: FiAlertTriangle, label: 'CRÍTICO' },
  alert: { icon: FiAlertCircle, label: 'ALERTA' },
  positive: { icon: FiCheckCircle, label: 'POSITIVO' },
} as const;

export function InsightCard({ insight, onResolve, onCampaignAction }: InsightCardProps) {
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
          insight.actionUrl.includes('cupons') && onCampaignAction && INSIGHT_PRESET_MAP[insight.category] ? (
            <button
              className={styles.action}
              onClick={() => onCampaignAction(INSIGHT_PRESET_MAP[insight.category])}
              type="button"
            >
              {getActionLabel(insight.category, insight.actionUrl)}
              <FiChevronRight size={12} aria-hidden="true" />
            </button>
          ) : (
            <Link to={insight.actionUrl} className={styles.action}>
              {getActionLabel(insight.category, insight.actionUrl)}
              <FiChevronRight size={12} aria-hidden="true" />
            </Link>
          )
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

function getActionLabel(category: string, actionUrl: string): string {
  if (actionUrl.includes('cupons')) return 'Criar cupom';
  if (actionUrl.includes('estoque')) return 'Ver estoque';
  if (actionUrl.includes('produtos/novo')) return 'Cadastrar produto';
  if (actionUrl.includes('produtos')) return 'Ver produtos';
  if (actionUrl.includes('avaliacoes')) return 'Ver avaliações';
  if (actionUrl.includes('pedidos')) return 'Ver pedidos';
  if (actionUrl.includes('secoes')) return 'Editar seções';
  if (actionUrl.includes('tabelas-de-tamanho')) return 'Criar guia de medidas';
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
