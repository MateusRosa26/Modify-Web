import type { Insight } from '../../types/insights';

interface SegmentationInsightData {
  atRiskCount: number;
  atRiskPrevCount: number;
  loyalAndRecurringCount: number;
  totalCustomers: number;
}

export function generateSegmentationInsights(data: SegmentationInsightData): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  // At-risk segment growing
  if (data.atRiskPrevCount > 0 && data.atRiskCount > 0) {
    const growth = ((data.atRiskCount - data.atRiskPrevCount) / data.atRiskPrevCount) * 100;
    if (growth > 20) {
      insights.push({
        id: 'at_risk_growing',
        type: 'critical',
        title: 'Clientes Fiéis Estão Sumindo',
        description: `Clientes que compravam frequentemente não voltam há mais de 3 meses. Crie um cupom especial de "sentimos sua falta" com 15-20% de desconto para recuperá-los.`,
        trigger: `Clientes em risco: ${data.atRiskCount} (+${growth.toFixed(0)}%)`,
        category: 'segmentation',
        action_url: '/vendedor/cupons',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }

  // Strong loyal base
  if (data.totalCustomers >= 5) {
    const loyalPct = (data.loyalAndRecurringCount / data.totalCustomers) * 100;
    if (loyalPct > 30) {
      insights.push({
        id: 'loyal_base_strong',
        type: 'positive',
        title: 'Você Tem uma Base Fiel',
        description: `${loyalPct.toFixed(0)}% dos seus clientes voltam para comprar de novo! Crie cupons exclusivos para clientes recorrentes e dê a eles acesso antecipado a lançamentos.`,
        trigger: `${data.loyalAndRecurringCount} clientes recorrentes/fiéis de ${data.totalCustomers} total`,
        category: 'segmentation',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }

  return insights;
}
