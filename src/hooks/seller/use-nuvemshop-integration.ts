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

  // Start OAuth flow (popup)
  const startOAuth = async (): Promise<{ connected: boolean; error?: string }> => {
    const { data, error } = await supabase.functions.invoke('nuvemshop-oauth-start', {
      body: {},
    });

    if (error || !data?.auth_url) {
      throw new Error(data?.error || 'Erro ao iniciar conexão com Nuvemshop');
    }

    // Open OAuth in a centered popup
    const width = 600;
    const height = 700;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(
      data.auth_url,
      'nuvemshop-oauth',
      `popup,width=${width},height=${height},left=${left},top=${top}`,
    );

    if (!popup) {
      // Fallback to redirect if popup is blocked
      window.location.href = data.auth_url;
      return { connected: false };
    }

    // Poll the popup URL for the callback redirect
    return new Promise<{ connected: boolean; error?: string }>((resolve) => {
      const interval = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(interval);
            // Popup was closed — refetch integration status to check if it worked
            queryClient.invalidateQueries({ queryKey: ['nuvemshop-integration'] });
            resolve({ connected: false, error: 'Janela fechada antes de completar a conexão' });
            return;
          }
          // Check if popup navigated back to our domain
          const popupUrl = popup.location.href;
          if (popupUrl.includes('/seller/integrations')) {
            clearInterval(interval);
            const url = new URL(popupUrl);
            const connected = url.searchParams.get('connected') === 'true';
            const oauthError = url.searchParams.get('error');
            popup.close();
            queryClient.invalidateQueries({ queryKey: ['nuvemshop-integration'] });
            resolve({ connected, error: oauthError || undefined });
          }
        } catch {
          // Cross-origin — popup is still on Nuvemshop domain, keep polling
        }
      }, 500);

      // Timeout after 5 minutes
      setTimeout(() => {
        clearInterval(interval);
        if (!popup.closed) popup.close();
        resolve({ connected: false, error: 'Tempo limite excedido' });
      }, 5 * 60 * 1000);
    });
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
