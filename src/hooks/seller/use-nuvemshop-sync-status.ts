import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface NuvemshopSyncStatus {
  pending: number;
  failed: number;
  unmappableCount: number;
  lastSyncAt: string | null;
}

/**
 * Live status do sync NS para uma integração. Refetch a cada 30s.
 * Usado pelo painel seller (Tasks 31-33). Conta pending/failed/unmappable
 * via select count head=true (sem trazer rows) + 1 select dedicado para
 * lastSyncAt.
 */
export function useNuvemshopSyncStatus(integrationId: string | null) {
  return useQuery<NuvemshopSyncStatus>({
    queryKey: ['nuvemshop-sync-status', integrationId],
    enabled: !!integrationId,
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!integrationId) throw new Error('no_integration');

      const [pendingRes, failedRes, unmappableRes, lastSyncRes] = await Promise.all([
        supabase
          .from('nuvemshop_sync_queue')
          .select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId)
          .eq('status', 'pending'),
        supabase
          .from('nuvemshop_sync_queue')
          .select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId)
          .eq('status', 'failed'),
        supabase
          .from('nuvemshop_product_map')
          .select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId)
          .eq('sync_status', 'unmappable'),
        supabase
          .from('nuvemshop_sync_queue')
          .select('completed_at')
          .eq('integration_id', integrationId)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      return {
        pending: pendingRes.count ?? 0,
        failed: failedRes.count ?? 0,
        unmappableCount: unmappableRes.count ?? 0,
        lastSyncAt: lastSyncRes.data?.completed_at ?? null,
      };
    },
  });
}
