import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  features: string[];
  price_monthly: number;
  price_yearly: number;
  fee_percent: number;
  max_products: number;
  is_popular?: boolean;
}

export const useSubscriptionPlans = () => {
  return useQuery({
    queryKey: ['subscription-plans'],
    queryFn: async (): Promise<SubscriptionPlan[]> => {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select('*')
        .order('price_monthly', { ascending: true });

      if (error) {
        console.error('Erro ao buscar planos:', error);
        throw error;
      }

      return data || [];
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  });
};

export const useUserCurrentPlan = (userId?: string) => {
  return useQuery({
    queryKey: ['user-current-plan', userId],
    queryFn: async (): Promise<SubscriptionPlan | null> => {
      if (!userId) return null;

      const { data, error } = await supabase
        .rpc('get_user_current_plan', { user_id: userId });

      if (error) {
        console.error('Erro ao buscar plano atual:', error);
        return null;
      }

      return data;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
};

