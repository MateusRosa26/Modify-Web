import { FiAlertCircle } from 'react-icons/fi';
import { Tooltip } from './Tooltip';
import styles from './DashboardSection.module.css';

interface DashboardSectionProps {
  id: string;
  title: string;
  subtitle?: string;
  tooltip?: string;
  children: React.ReactNode;
  isLoading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyText?: string;
  headerRight?: React.ReactNode;
}

export function DashboardSection({
  id,
  title,
  subtitle,
  tooltip,
  children,
  isLoading,
  error,
  onRetry,
  isEmpty,
  emptyIcon,
  emptyTitle,
  emptyText,
  headerRight,
}: DashboardSectionProps) {
  return (
    <section id={id} className={styles.section}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            {title}
            {tooltip && (
              <Tooltip text={tooltip}>
                <span className={styles.infoTip}>?</span>
              </Tooltip>
            )}
          </h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {headerRight && <div className={styles.headerRight}>{headerRight}</div>}
      </div>

      {isLoading ? (
        <div className={styles.skeletonContainer}>
          <div className={styles.skeleton} style={{ height: 80, width: '100%' }} />
          <div className={styles.skeleton} style={{ height: 80, width: '100%', marginTop: 12 }} />
        </div>
      ) : error ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}><FiAlertCircle size={40} /></div>
          <h3 className={styles.emptyTitle}>Erro ao carregar</h3>
          <p className={styles.emptyText}>Não foi possível carregar os dados desta seção</p>
          {onRetry && (
            <button className={styles.retryBtn} onClick={onRetry} type="button">
              Tentar novamente
            </button>
          )}
        </div>
      ) : isEmpty ? (
        <div className={styles.emptyState}>
          {emptyIcon && <div className={styles.emptyIcon}>{emptyIcon}</div>}
          {emptyTitle && <h3 className={styles.emptyTitle}>{emptyTitle}</h3>}
          {emptyText && <p className={styles.emptyText}>{emptyText}</p>}
        </div>
      ) : (
        children
      )}
    </section>
  );
}
