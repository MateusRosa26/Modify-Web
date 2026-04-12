import type { FunnelStage, FunnelRate } from '@hooks/dashboard/use-dashboard-funnel';
import { BENCHMARKS } from '@hooks/dashboard/constants';
import { Tooltip } from './Tooltip';
import styles from './FunnelVisualization.module.css';

const STEP_TOOLTIPS: Record<string, string> = {
  'Viram Produtos': 'Visualizações dos seus produtos em qualquer lugar do site (busca, homepage, explorar)',
  'Visitaram a Loja': 'Pessoas que visitaram a página da sua loja',
  'Viram Produtos da Loja': 'Visitantes da loja que clicaram para ver um produto em detalhe',
  'Add ao Carrinho': 'Visitantes que adicionaram um produto ao carrinho de compras',
  'Revisaram Pedido': 'Clientes que avançaram para a tela de finalização do pedido',
  'Compraram': 'Pedidos finalizados com pagamento confirmado',
};

interface FunnelVisualizationProps {
  stages: FunnelStage[];
  rates: FunnelRate[];
}

function getBenchmarkTooltip(benchmarkKey: string, level: string): string {
  const b = BENCHMARKS[benchmarkKey];
  if (!b) return '';
  const levelLabel = level === 'above' ? 'Acima' : level === 'below' ? 'Abaixo' : 'Na média';
  return `${levelLabel} da média do mercado de moda (benchmark: ${b.average}%)`;
}

export function FunnelVisualization({ stages, rates }: FunnelVisualizationProps) {
  return (
    <div className={styles.container}>
      {stages.map((stage, i) => (
        <div key={stage.label}>
          {/* Stage row */}
          <div className={styles.step}>
            <span className={styles.label}>
              {stage.label}
              {STEP_TOOLTIPS[stage.label] && (
                <Tooltip text={STEP_TOOLTIPS[stage.label]}>
                  <span className={styles.infoTip}>?</span>
                </Tooltip>
              )}
            </span>
            <div className={styles.barWrapper}>
              <div
                className={styles.bar}
                style={{
                  width: `${Math.max(stage.percentage, 3)}%`,
                  backgroundColor: stage.color,
                }}
              >
                {stage.value > 0 && (
                  <span className={styles.barValue}>
                    {stage.value.toLocaleString('pt-BR')}
                  </span>
                )}
              </div>
            </div>
            <span className={styles.percentage}>
              {stage.percentage.toFixed(1).replace('.', ',')}%
            </span>
          </div>

          {/* Rate between stages */}
          {i < rates.length && (
            <div className={styles.rate}>
              <span className={styles.rateArrow}>↓</span>
              <span>{rates[i].label}</span>
              <Tooltip text={getBenchmarkTooltip(rates[i].benchmarkKey, rates[i].benchmarkLevel)}>
                <span
                  className={`${styles.benchmarkDot} ${styles[rates[i].benchmarkLevel]}`}
                />
              </Tooltip>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
