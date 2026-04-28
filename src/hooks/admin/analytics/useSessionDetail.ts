import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelineEvent } from '@components/admin/analytics';

export function useSessionDetail(sessionId: string | null) {
  return useQuery({
    queryKey: ['admin-analytics', 'session-detail', sessionId],
    enabled: sessionId !== null,
    staleTime: 60_000,
    queryFn: async (): Promise<TimelineEvent[]> => {
      if (sessionId === null) return [];
      const { data, error } = await supabase
        .from('analytics_events')
        .select('id, event_type, created_at, page_path, cta_id, duration_ms, scroll_depth')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return ((data as Array<{ id: string; event_type: string; created_at: string; page_path: string | null; cta_id: string | null; duration_ms: number | null; scroll_depth: number | null }>) ?? []).map(r => ({
        id: r.id,
        eventType: r.event_type,
        createdAt: r.created_at,
        pagePath: r.page_path,
        ctaId: r.cta_id,
        durationMs: r.duration_ms,
        scrollDepth: r.scroll_depth,
      }));
    },
  });
}
