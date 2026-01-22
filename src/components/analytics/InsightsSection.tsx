// Componente de seção de Insights para Analytics PRO

import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import type { Period } from '../../types/insights';
import { generateInsights } from '@utils/insights/generate-insights';
import { shouldCleanupHistory, cleanupInsightsHistory, clearCachedInsights } from '@utils/insights/localStorage';
import './InsightsSection.css';

interface InsightsSectionProps {
  analytics: SellerAnalyticsPro;
  period: Period;
}

export const InsightsSection: React.FC<InsightsSectionProps> = ({ 
  analytics, 
  period 
}) => {
  // Buscar usuário autenticado
  const { user } = useAuthSupabase();

  // Limpar histórico se necessário (apenas uma vez por dia)
  React.useEffect(() => {
    if (shouldCleanupHistory()) {
      cleanupInsightsHistory();
    }
  }, []);

  // OPTIMIZAÇÃO: Usar React Query para cache e evitar re-cálculos
  const { data: insights = [], isLoading } = useQuery({
    queryKey: ['insights', user?.id, period, analytics.store_views],
    queryFn: async () => {
      if (!user?.id) return [];
      
      // Verificar mínimo de visitas
      if (analytics.store_views < 50) {
        return [];
      }
      
      // SEMPRE gerar novos insights (ignorar restrição semanal e cache para desenvolvimento)
      clearCachedInsights(user.id, period);
      
      // Gerar novos insights
      const generated = await generateInsights(analytics, period, user.id);
      
      return generated;
    },
    enabled: analytics.store_views >= 50 && !!user?.id, // Só executar se tiver dados suficientes e usuário autenticado
    staleTime: 0, // Sem cache - sempre regenerar
    gcTime: 0, // Não manter no cache
    refetchOnWindowFocus: false, // Não refetch ao focar na janela
    refetchOnMount: true, // Refetch ao montar para pegar dados atualizados
  });
  
  // Memoizar para evitar re-renders desnecessários
  const hasInsights = useMemo(() => insights.length > 0, [insights]);
  
  if (isLoading) {
    return (
      <div className="analytics-section">
        <div className="section-header">
          <h2>Insights</h2>
          <span>Recomendações Estratégicas</span>
        </div>
        <div className="insights-loading">
          <div className="loading-spinner-small"></div>
          <p>Analisando seus dados...</p>
        </div>
      </div>
    );
  }
  
  if (!hasInsights) {
    return (
      <div className="analytics-section">
        <div className="section-header">
          <h2>Insights</h2>
          <span>Recomendações Estratégicas</span>
        </div>
        <div className="insights-empty">
          <p>Não há insights disponíveis no momento.</p>
          {analytics.store_views < 50 && (
            <p className="insights-empty-hint">
              Insights serão exibidos quando você tiver pelo menos 50 visitas à loja.
            </p>
          )}
        </div>
      </div>
    );
  }
  
  return (
    <div className="analytics-section">
      <div className="section-header">
        <h2>Insights</h2>
        <span>Recomendações Estratégicas</span>
      </div>
      <div className="insights-grid">
        {insights.map(insight => (
          <InsightCard key={insight.id} insight={insight} />
        ))}
      </div>
    </div>
  );
};

// Componente de Card do Insight
interface InsightCardProps {
  insight: import('../../types/insights').Insight;
}

const InsightCard: React.FC<InsightCardProps> = ({ insight }) => {
  const typeLabels = {
    critical: 'Crítico',
    alert: 'Alerta',
    positive: 'Positivo',
  };
  
  return (
    <div className={`insight-card insight-${insight.type}`}>
      <div className="insight-header">
        <span className="insight-type">{typeLabels[insight.type]}</span>
      </div>
      <div className="insight-content">
        <h3 className="insight-title">{insight.title}</h3>
        <p className="insight-description">{insight.description}</p>
        {insight.trigger && (
          <div className="insight-trigger">
            <span className="trigger-label">Gatilho:</span>
            <span className="trigger-value">{insight.trigger}</span>
          </div>
        )}
      </div>
    </div>
  );
};
