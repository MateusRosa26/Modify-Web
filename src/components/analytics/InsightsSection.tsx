// Componente de seção de Insights para Analytics PRO

import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import type { Period } from '@types/insights';
import { generateInsights } from '@utils/insights/generate-insights';
import { shouldGenerateNewInsights } from '@utils/insights/cycle';
import { shouldCleanupHistory, cleanupInsightsHistory, saveLastGeneration, getLastGeneration, getCachedInsights, saveCachedInsights, clearCachedInsights } from '@utils/insights/localStorage';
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
      
      // Verificar se há insights em cache
      const cached = getCachedInsights(user.id, period);
      
      // Verificar se deve gerar novos insights (ciclo semanal - segunda 7h)
      const shouldGenerate = shouldGenerateNewInsights();
      
      // Verificar se é primeira vez (não há cache nem última geração)
      const isFirstTime = !cached && !getLastGeneration();
      
      // Se não é segunda 7h E há cache válido, usar cache
      if (!shouldGenerate && cached && cached.length > 0) {
        return cached;
      }
      
      // Se é segunda 7h OU primeira vez OU não há cache, gerar novos insights
      // Limpar cache antigo se for nova semana (segunda 7h)
      if (shouldGenerate && cached) {
        clearCachedInsights(user.id, period);
      }
      
      // Gerar novos insights
      const generated = await generateInsights(analytics, period, user.id);
      
      // Salvar no cache para reutilização durante a semana
      if (generated.length > 0) {
        saveCachedInsights(generated, user.id, period);
        
        // Marcar como gerado se for segunda 7h OU primeira vez
        if (shouldGenerate || isFirstTime) {
          saveLastGeneration();
        }
      }
      
      return generated;
    },
    enabled: analytics.store_views >= 50 && !!user?.id, // Só executar se tiver dados suficientes e usuário autenticado
    staleTime: 5 * 60 * 1000, // Cache de 5 minutos
    gcTime: 10 * 60 * 1000, // Manter no cache por 10 minutos
    refetchOnWindowFocus: false, // Não refetch ao focar na janela
    refetchOnMount: false, // NÃO refetch ao montar - usar cache/localStorage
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
  insight: import('@types/insights').Insight;
}

const InsightCard: React.FC<InsightCardProps> = ({ insight }) => {
  const severityColors = {
    critical: { bg: '#FEE2E2', border: '#EF4444', icon: '🔴' },
    alert: { bg: '#FEF3C7', border: '#F59E0B', icon: '🟡' },
    positive: { bg: '#D1FAE5', border: '#10B981', icon: '🟢' },
  };
  
  const colors = severityColors[insight.type];
  const typeLabels = {
    critical: 'Crítico',
    alert: 'Alerta',
    positive: 'Positivo',
  };
  
  return (
    <div 
      className={`insight-card insight-${insight.type}`}
      style={{
        backgroundColor: colors.bg,
        borderLeft: `4px solid ${colors.border}`,
      }}
    >
      <div className="insight-header">
        <span className="insight-icon">{colors.icon}</span>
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
