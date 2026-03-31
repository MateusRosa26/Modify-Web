import type { Insight } from '../../types/insights';

interface RatingInsightData {
  currentAvg: number;
  previousAvg: number;
}

export function generateRatingInsights(data: RatingInsightData): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  if (data.previousAvg > 0 && data.currentAvg > 0) {
    const drop = data.previousAvg - data.currentAvg;
    if (drop > 0.5) {
      insights.push({
        id: 'rating_dropping',
        type: 'alert',
        title: 'Avaliação em Queda',
        description: `Sua avaliação média caiu de ${data.previousAvg.toFixed(1)} para ${data.currentAvg.toFixed(1)}. Verifique as avaliações recentes para identificar problemas.`,
        trigger: `Queda de ${drop.toFixed(1)} pontos na avaliação`,
        category: 'rating',
        action_url: '/vendedor/avaliacoes',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }

  return insights;
}
