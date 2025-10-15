import { useMemo } from 'react';
import { useProfile } from './use-profile';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

/**
 * Hook centralizado para controle de acesso às funcionalidades de analytics
 * 
 * SEGURANÇA:
 * - Verifica user_type e subscription_plan
 * - Trata casos de profile null/undefined
 * - Centraliza lógica de permissões
 * 
 * OTIMIZAÇÃO:
 * - Usa useMemo para evitar recálculos desnecessários
 * - Retorna valores memoizados
 */
export const useAnalyticsAccess = () => {
  const { profile, isLoading } = useProfile();

  // Usar apenas profile.subscription_plan (lógica original que funcionava)

  const access = useMemo(() => {
    // Se ainda está carregando, não tem acesso
    if (isLoading || !profile) {
      return {
        hasFreeAccess: false,
        hasPlusAccess: false,
        hasProAccess: false,
        canAccessAnalyticsPro: false,
        userType: null,
        subscriptionPlan: null
      };
    }

    const isSeller = profile.user_type === 'SELLER';
    const subscriptionPlan = profile.subscription_plan;

    return {
      hasFreeAccess: isSeller && subscriptionPlan === 'FREE',
      hasPlusAccess: isSeller && subscriptionPlan === 'PLUS',
      hasProAccess: isSeller && (subscriptionPlan === 'PRO' || subscriptionPlan === 'PREMIUM'),
      canAccessAnalyticsPro: isSeller && (subscriptionPlan === 'PRO' || subscriptionPlan === 'PREMIUM'), // PRO ou PREMIUM pode acessar
      userType: profile.user_type,
      subscriptionPlan: subscriptionPlan
    };
  }, [profile, isLoading]);

  return access;
};
