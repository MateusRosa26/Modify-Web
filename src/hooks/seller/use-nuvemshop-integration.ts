/**
 * Hook for managing Nuvemshop integration state.
 * Handles: connection status, OAuth initiation, disconnect.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';

export interface NuvemshopIntegration {
  id: string;
  platform_store_id: string;
  platform_store_name: string;
  is_active: boolean;
  import_status: string;
  last_import_at: string | null;
}

export function useNuvemshopIntegration() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch integration status
  const { data: integration, isLoading, error } = useQuery({
    queryKey: ['nuvemshop-integration', user?.id],
    queryFn: async () => {
      // Get seller_id first
      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!seller) return null;

      const { data } = await supabase
        .from('seller_integrations')
        .select('id, platform_store_id, platform_store_name, is_active, import_status, last_import_at')
        .eq('seller_id', seller.id)
        .eq('platform', 'nuvemshop')
        .maybeSingle();

      return data as NuvemshopIntegration | null;
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  // Start OAuth flow
  const startOAuth = async () => {
    const { data, error } = await supabase.functions.invoke('nuvemshop-oauth-start', {
      body: {},
    });

    if (error || !data?.auth_url) {
      throw new Error(data?.error || 'Erro ao iniciar conexão com Nuvemshop');
    }

    window.location.href = data.auth_url;
  };

  // Disconnect
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      if (!integration) throw new Error('Nenhuma integração encontrada');

      const { error } = await supabase
        .from('seller_integrations')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', integration.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nuvemshop-integration'] });
    },
  });

  return {
    integration: integration?.is_active ? integration : null,
    isLoading,
    error,
    isConnected: !!integration?.is_active,
    startOAuth,
    disconnect: disconnectMutation.mutateAsync,
    isDisconnecting: disconnectMutation.isPending,
  };
}
