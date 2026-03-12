/**
 * Controle de acesso às funcionalidades de analytics.
 * Todos os sellers têm acesso completo (plano único gratuito).
 * @deprecated Este hook será removido na Fase 2. Consumidores: SellerSidebar, SellerAnalyticsPro.
 */
export const useAnalyticsAccess = () => ({
  hasFreeAccess: false,
  hasPlusAccess: false,
  hasProAccess: true,
  canAccessAnalyticsPro: true,
  userType: null,
  subscriptionPlan: null,
});
