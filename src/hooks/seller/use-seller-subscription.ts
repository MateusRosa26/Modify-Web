import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerProfile } from './use-seller-profile';

export interface SellerSubscription {
  seller_id: string;
  subscription_plan: 'FREE' | 'PLUS' | 'PRO' | 'PREMIUM' | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useSellerSubscription = () => {
  const { sellerProfile } = useSellerProfile();

  const {
    data: subscription,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['seller-subscription', sellerProfile?.id],
    queryFn: async (): Promise<SellerSubscription | null> => {
      if (!sellerProfile?.id) {
        return null;
      }

      const { data, error } = await supabase
        .from('public_seller_subscriptions')
        .select('*')
        .eq('seller_id', sellerProfile.id)
        .single();

      if (error) {
        // Se não encontrou subscription, retorna null (plano padrão é FREE)
        if (error.code === 'PGRST116') {
          return {
            seller_id: sellerProfile.id,
            subscription_plan: 'FREE',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        }
        throw error;
      }

      return data as SellerSubscription;
    },
    enabled: !!sellerProfile?.id,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Normalizar PREMIUM para PRO (são tratados como a mesma coisa no frontend)
  const normalizedPlan = subscription?.subscription_plan === 'PREMIUM' 
    ? 'PRO' 
    : (subscription?.subscription_plan || 'FREE');

  return {
    subscription,
    subscriptionPlan: normalizedPlan,
    isLoading,
    error,
  };
};

