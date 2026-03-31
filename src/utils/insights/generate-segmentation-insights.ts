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
        title: 'Clientes de Alto Valor Saindo',
        description: `O segmento "Em Risco" cresceu ${growth.toFixed(0)}%. Envie uma campanha de reengajamento com desconto para recuperar esses clientes.`,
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
        title: 'Base de Clientes Saudável',
        description: `${loyalPct.toFixed(0)}% dos seus clientes são recorrentes ou fiéis. Considere criar um programa de fidelidade.`,
        trigger: `${data.loyalAndRecurringCount} clientes recorrentes/fiéis de ${data.totalCustomers} total`,
        category: 'segmentation',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }

  return insights;
}
