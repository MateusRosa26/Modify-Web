// Componente de seção de Insights para Analytics PRO

import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import type { Period } from '../../types/insights';
import { generateInsights } from '@utils/insights/generate-insights';
import { shouldGenerateNewInsights } from '@utils/insights/cycle';
import { shouldCleanupHistory, cleanupInsightsHistory, saveLastGeneration, getLastGeneration, getCachedInsights, saveCachedInsights, clearCachedInsights } from '@utils/insights/localStorage';
import s from './InsightsSection.module.css';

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
          <div>
            <h2>Insights</h2>
            <span>Recomendações Estratégicas</span>
          </div>
        </div>
        <div className={s['insights-loading']}>
          <div className={s['loading-spinner-small']}></div>
          <p>Analisando seus dados...</p>
        </div>
      </div>
    );
  }

  if (!hasInsights) {
    return (
      <div className="analytics-section">
        <div className="section-header">
          <div>
            <h2>Insights</h2>
            <span>Recomendações Estratégicas</span>
          </div>
        </div>
        <div className={s['insights-empty']}>
          <p>Não há insights disponíveis no momento.</p>
          {analytics.store_views < 50 && (
            <p className={s['insights-empty-hint']}>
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
        <div>
          <h2>Insights</h2>
          <span>Recomendações Estratégicas</span>
        </div>
      </div>
      <div className={s['insights-grid']}>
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
    <div className={`${s['insight-card']} ${s[`insight-${insight.type}`] || ''}`}>
      <div className={s['insight-header']}>
        <span className={s['insight-type']}>{typeLabels[insight.type]}</span>
      </div>
      <div className={s['insight-content']}>
        <h3 className={s['insight-title']}>{insight.title}</h3>
        <p className={s['insight-description']}>{insight.description}</p>
        {insight.trigger && (
          <div className={s['insight-trigger']}>
            <span className={s['trigger-label']}>Gatilho:</span>
            <span className={s['trigger-value']}>{insight.trigger}</span>
          </div>
        )}
      </div>
    </div>
  );
};
