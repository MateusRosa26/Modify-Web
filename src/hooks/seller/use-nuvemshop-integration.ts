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
    // Open popup IMMEDIATELY on user click (before any async call)
    // to prevent browser popup blockers
    const width = 600;
    const height = 700;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(
      'about:blank',
      'nuvemshop-oauth',
      `popup,width=${width},height=${height},left=${left},top=${top}`,
    );

    const { data, error } = await supabase.functions.invoke('nuvemshop-oauth-start', {
      body: {},
    });

    if (error || !data?.auth_url) {
      if (popup) popup.close();
      throw new Error(data?.error || 'Erro ao iniciar conexão com Nuvemshop');
    }

    if (!popup || popup.closed) {
      // Fallback to redirect if popup was blocked or closed
      window.location.href = data.auth_url;
      return { connected: false };
    }

    // Navigate the already-open popup to the OAuth URL
    popup.location.href = data.auth_url;

    // Listen for result from the OAuth callback page via multiple channels
    return new Promise<{ connected: boolean; error?: string }>((resolve) => {
      let resolved = false;

      const cleanup = () => {
        resolved = true;
        bc.close();
        window.removeEventListener('message', handleMessage);
        window.removeEventListener('storage', handleStorage);
        clearInterval(closedCheck);
        clearTimeout(timeout);
      };

      const handleResult = (data: { connected: boolean; error?: string }) => {
        if (resolved) return;
        cleanup();
        if (!popup.closed) popup.close();
        queryClient.invalidateQueries({ queryKey: ['nuvemshop-integration'] });
        resolve({ connected: data.connected, error: data.error || undefined });
      };

      // Primary: BroadcastChannel (works cross-window, no window.opener needed)
      const bc = new BroadcastChannel('nuvemshop-oauth');
      bc.onmessage = (event) => {
        if (event.data?.type === 'nuvemshop-oauth-result') {
          handleResult(event.data);
        }
      };

      // Fallback 1: localStorage event
      const handleStorage = (event: StorageEvent) => {
        if (event.key !== 'nuvemshop-oauth-result' || !event.newValue) return;
        try {
          const data = JSON.parse(event.newValue);
          if (data.type === 'nuvemshop-oauth-result') handleResult(data);
        } catch { /* ignore */ }
      };
      window.addEventListener('storage', handleStorage);

      // Fallback 2: postMessage (in case window.opener survives)
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type !== 'nuvemshop-oauth-result') return;
        handleResult(event.data);
      };
      window.addEventListener('message', handleMessage);

      // Fallback 3: check if popup was closed manually
      const closedCheck = setInterval(async () => {
        if (!popup.closed || resolved) return;
        cleanup();
        await queryClient.refetchQueries({ queryKey: ['nuvemshop-integration'] });
        const fresh = queryClient.getQueryData<NuvemshopIntegration | null>(['nuvemshop-integration', user?.id]);
        resolve(fresh?.is_active
          ? { connected: true }
          : { connected: false, error: 'Janela fechada antes de completar a conexão' }
        );
      }, 500);

      // Timeout after 5 minutes
      const timeout = setTimeout(() => {
        if (resolved) return;
        cleanup();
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
