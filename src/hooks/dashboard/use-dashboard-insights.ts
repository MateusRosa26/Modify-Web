import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import type { DashboardPeriod } from './constants';

export interface DashboardInsight {
  id: string;
  type: string;       // maps from priority: 'critical' | 'alert' | 'positive'
  title: string;
  description: string;
  category: string;
  actionUrl: string | null;
  triggerText: string | null;
  createdAt: string;
}

export function useDashboardInsights(_period: DashboardPeriod, enabled = true) {
  const { sellerProfileId } = useSellerId();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['dashboard-insights', sellerProfileId],
    queryFn: async (): Promise<DashboardInsight[]> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('analytics_insights')
        .select('id, insight_type, title, description, priority, category, action_url, trigger_text, created_at')
        .eq('seller_id', sellerProfileId)
        .eq('is_read', false)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        type: row.priority || 'alert',
        title: row.title,
        description: row.description || '',
        category: row.category || 'compound',
        actionUrl: row.action_url,
        triggerText: row.trigger_text,
        createdAt: row.created_at,
      }));
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });

  const resolveMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from('analytics_insights')
        .update({ is_read: true })
        .eq('id', insightId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] });
    },
  });

  return {
    ...query,
    resolveInsight: resolveMutation.mutate,
  };
}
