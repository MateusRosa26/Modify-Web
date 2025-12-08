import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuthSupabase } from '../auth/use-auth-supabase';

export interface UserSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: 'active' | 'cancelled' | 'expired' | 'pending';
  start_date: string;
  end_date?: string;
  auto_renew: boolean;
  payment_method?: string;
  created_at: string;
  updated_at: string;
  plan: {
    id: string;
    name: string;
    slug: string;
    description: string;
    price_monthly: number;
    price_yearly: number;
    features: string[];
    fee_percent: number;
  };
}

export interface SubscriptionChangeRequest {
  new_plan_slug: string;
  reason?: string;
  effective_date?: string;
}

export interface NotificationState {
  show: boolean;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

export const useSubscriptionManagement = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar assinatura atual do usuário
  const {
    data: currentSubscription,
    isLoading: isLoadingSubscription,
    error: subscriptionError,
    refetch: refetchSubscription,
  } = useQuery({
    queryKey: ['user-subscription', user?.id],
    queryFn: async (): Promise<UserSubscription | null> => {
      if (!user) return null;

      const { data, error } = await supabase
        .from('user_subscriptions')
        .select(`
          *,
          plan:subscription_plans(*)
        `)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Nenhuma assinatura ativa encontrada
          return null;
        }
        throw error;
      }

      return data as UserSubscription;
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Buscar histórico de assinaturas
  const {
    data: subscriptionHistory,
    isLoading: isLoadingHistory,
  } = useQuery({
    queryKey: ['user-subscription-history', user?.id],
    queryFn: async (): Promise<UserSubscription[]> => {
      if (!user) return [];

      const { data, error } = await supabase
        .from('user_subscriptions')
        .select(`
          *,
          plan:subscription_plans(*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as UserSubscription[] || [];
    },
    enabled: !!user,
  });

  // Cancelar assinatura
  const cancelSubscription = useMutation({
    mutationFn: async (_reason?: string) => {
      if (!user || !currentSubscription) {
        throw new Error('Usuário não autenticado ou sem assinatura ativa');
      }

      const { error } = await supabase
        .from('user_subscriptions')
        .update({
          status: 'cancelled',
          auto_renew: false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentSubscription.id);

      if (error) throw error;

      // ✅ NÃO atualizar users.subscription_plan diretamente
      // ✅ Trigger fará isso automaticamente

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-subscription'] });
      queryClient.invalidateQueries({ queryKey: ['user-subscription-history'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (_error) => {
      // Erro será tratado pelo componente que usa o hook
    },
  });

  // Fazer downgrade da assinatura
  const downgradeSubscription = useMutation({
    mutationFn: async ({ new_plan_slug, reason: _reason }: SubscriptionChangeRequest) => {
      if (!user || !currentSubscription) {
        throw new Error('Usuário não autenticado ou sem assinatura ativa');
      }

      // Buscar o novo plano
      const { data: newPlan, error: planError } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('slug', new_plan_slug)
        .single();

      if (planError || !newPlan) {
        throw new Error('Plano não encontrado');
      }

      // Verificar se é realmente um downgrade
      const currentPlanOrder = getPlanOrder(currentSubscription.plan.slug);
      const newPlanOrder = getPlanOrder(new_plan_slug);
      
      if (newPlanOrder >= currentPlanOrder) {
        throw new Error('Esta operação não é um downgrade válido');
      }

      // Atualizar a assinatura atual para cancelada
      const { error: cancelError } = await supabase
        .from('user_subscriptions')
        .update({
          status: 'cancelled',
          auto_renew: false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentSubscription.id);

      if (cancelError) throw cancelError;

      // Criar nova assinatura com o plano de downgrade
      const { error: newSubscriptionError } = await supabase
        .from('user_subscriptions')
        .insert({
          user_id: user.id,
          plan_id: newPlan.id,
          status: 'active',
          start_date: new Date().toISOString(),
          auto_renew: true,
        });

      if (newSubscriptionError) throw newSubscriptionError;

      // ✅ NÃO atualizar users.subscription_plan diretamente
      // ✅ Trigger fará isso automaticamente

      return { success: true, newPlan };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-subscription'] });
      queryClient.invalidateQueries({ queryKey: ['user-subscription-history'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (_error) => {
      // Erro será tratado pelo componente que usa o hook
    },
  });

  // Fazer upgrade da assinatura
  const upgradeSubscription = useMutation({
    mutationFn: async ({ new_plan_slug, reason: _reason }: SubscriptionChangeRequest) => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar o novo plano
      const { data: newPlan, error: planError } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('slug', new_plan_slug)
        .single();

      if (planError || !newPlan) {
        throw new Error('Plano não encontrado');
      }

      // Cancelar assinatura atual se existir
      if (currentSubscription) {
        const { error: cancelError } = await supabase
          .from('user_subscriptions')
          .update({
            status: 'cancelled',
            auto_renew: false,
            updated_at: new Date().toISOString(),
          })
          .eq('id', currentSubscription.id);

        if (cancelError) throw cancelError;
      }

      // Criar nova assinatura com o plano de upgrade
      const { error: newSubscriptionError } = await supabase
        .from('user_subscriptions')
        .insert({
          user_id: user.id,
          plan_id: newPlan.id,
          status: 'active',
          start_date: new Date().toISOString(),
          end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          auto_renew: true,
        });

      if (newSubscriptionError) throw newSubscriptionError;

      // ✅ NÃO atualizar users.subscription_plan diretamente
      // ✅ Trigger fará isso automaticamente

      return { success: true, newPlan };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-subscription'] });
      queryClient.invalidateQueries({ queryKey: ['user-subscription-history'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (_error) => {
      // Erro será tratado pelo componente que usa o hook
    },
  });

  // Reativar assinatura cancelada
  const reactivateSubscription = useMutation({
    mutationFn: async () => {
      if (!user || !currentSubscription) {
        throw new Error('Usuário não autenticado ou sem assinatura');
      }

      const { error } = await supabase
        .from('user_subscriptions')
        .update({
          status: 'active',
          auto_renew: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentSubscription.id);

      if (error) throw error;

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-subscription'] });
      queryClient.invalidateQueries({ queryKey: ['user-subscription-history'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (_error) => {
      // Erro será tratado pelo componente que usa o hook
    },
  });

  return {
    currentSubscription,
    subscriptionHistory,
    isLoadingSubscription,
    isLoadingHistory,
    subscriptionError,
    cancelSubscription,
    downgradeSubscription,
    upgradeSubscription,
    reactivateSubscription,
    refetchSubscription,
  };
};

// Função auxiliar para determinar a ordem dos planos
function getPlanOrder(planSlug: string): number {
  const planOrder = {
    'free': 1,
    'plus': 2,
    'premium': 3,
    'pro': 3, // PRO e Premium são o mesmo nível
  };
  return planOrder[planSlug as keyof typeof planOrder] || 0;
}

